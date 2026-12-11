import { randomBytes } from 'node:crypto';
import {
  hashInvoiceDocument,
  INVOICE_DOCUMENT_VERSION,
  invoiceTotal,
  InvalidAmountError,
  MAX_LATE_FEE_BPS,
  type InvoiceDocument,
} from '@easyfast-invoice/invoice-core';
import {
  DEFAULT_INVOICE_TEMPLATE,
  isInvoiceTemplateId,
  type InvoiceDetail,
  type InvoiceListQuery,
  type InvoiceSummary,
  type InvoiceTemplateId,
  type Paginated,
  type PublicInvoiceResponse,
  type ReconciliationReport,
} from '@easyfast-invoice/shared-types';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getAddress, isAddress, type Address } from 'viem';
import type { LedgerInvoice } from '../../common/blockchain/blockchain.types';
import { buildChainConfig } from '../../common/blockchain/chain-config';
import { INVOICE_LEDGER, type InvoiceLedger } from '../../common/blockchain/contracts/invoice-ledger';
import { ChainError, NotFoundError, ValidationError } from '../../common/errors/domain-errors';
import { INVOICE_RENDERER, type InvoiceRenderer, type RenderedInvoice } from './contracts/invoice-renderer';
import { INVOICE_REPOSITORY, type InvoiceRepository } from './contracts/invoice.repository';
import { decodeCursor, encodeCursor, toDetail, toSummary } from './invoices.mapper';
import type { CreateInvoiceInput, InvoiceRecord } from './invoices.types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LIST_BATCH = 50;
const LIST_MAX_SCAN = 500;
export const MAX_LINE_ITEMS = 100;

/** Anchored records always have a chain id; this narrows the type without `!`. */
function chainIdOf(record: InvoiceRecord): string {
  if (record.chainInvoiceId === null) throw new ChainError(`Invoice ${record.invoiceNumber} is not anchored on-chain`);
  return record.chainInvoiceId;
}

@Injectable()
export class InvoicesService {
  private readonly logger = new Logger(InvoicesService.name);
  private readonly clientBaseUrl: string;
  private readonly tokenDecimals: number;
  private readonly tokenSymbol: string;

  constructor(
    private readonly configService: ConfigService,
    @Inject(INVOICE_REPOSITORY) private readonly invoices: InvoiceRepository,
    @Inject(INVOICE_LEDGER) private readonly ledger: InvoiceLedger,
    @Inject(INVOICE_RENDERER) private readonly renderer: InvoiceRenderer,
  ) {
    this.clientBaseUrl = configService.getOrThrow<string>('clientBaseUrl');
    this.tokenDecimals = configService.getOrThrow<number>('chain.tokenDecimals');
    this.tokenSymbol = configService.getOrThrow<string>('chain.tokenSymbol');
  }

  get issuerAddress(): Address {
    return this.ledger.issuerAddress;
  }

  async create(input: CreateInvoiceInput, createdBy: string): Promise<InvoiceDetail> {
    const { document, amount, lateFeeBps, payer, dueDate, templateId } = this.buildInvoice(input);
    const documentHash = hashInvoiceDocument(document);

    // Record first, then anchor: a crash between the two leaves a visible 'pending'
    // row instead of an on-chain invoice the app knows nothing about.
    const record = await this.invoices.create({
      issuerAddress: getAddress(this.issuerAddress),
      payerAddress: payer,
      invoiceNumber: document.invoiceNumber,
      customerName: document.customerName,
      document,
      documentHash,
      amount: amount.toString(),
      dueDate,
      lateFeeBps,
      publicToken: randomBytes(24).toString('base64url'),
      templateId,
      createdBy,
    });

    let anchored: InvoiceRecord;
    try {
      const tx = await this.ledger.createInvoice({
        payer,
        amount,
        dueDate,
        lateFeeBps,
        metadataHash: documentHash,
        uri: document.invoiceNumber,
      });
      anchored = await this.invoices.markAnchored(record.id, {
        chainInvoiceId: tx.chainInvoiceId.toString(),
        createdBlock: tx.blockNumber.toString(),
        createTxHash: tx.txHash,
      });
    } catch (error) {
      await this.invoices.markFailed(record.id);
      throw error;
    }

    this.logger.log(`Invoice ${document.invoiceNumber} anchored as #${anchored.chainInvoiceId} by ${createdBy}`);
    return this.detail(anchored);
  }

  async list(query: InvoiceListQuery): Promise<Paginated<InvoiceSummary>> {
    const limit = Math.min(Math.max(query.limit ?? 20, 1), 50);
    let cursor = query.cursor ? decodeCursor(query.cursor) : undefined;
    if (query.cursor && !cursor) throw new ValidationError('Invalid cursor');

    const items: InvoiceSummary[] = [];
    let scanned = 0;
    let hasMore = true;

    // Status is derived on-chain (Overdue depends on the clock), so filter after
    // enriching each page of DB rows with one batched chain read.
    while (items.length < limit && scanned < LIST_MAX_SCAN) {
      const batchSize = query.status ? LIST_BATCH : limit - items.length;
      const batch = await this.invoices.listAnchored({
        issuerAddress: getAddress(this.issuerAddress),
        limit: batchSize,
        cursor: cursor ?? undefined,
      });
      scanned += batch.length;
      const chain = batch.length
        ? await this.ledger.getInvoices(batch.map((r) => BigInt(chainIdOf(r))))
        : new Map<string, LedgerInvoice>();

      let consumed = 0;
      for (const record of batch) {
        if (items.length === limit) break;
        consumed++;
        cursor = { createdAt: record.createdAt, id: record.id };
        const onChain = chain.get(chainIdOf(record));
        if (!onChain || (query.status && onChain.status !== query.status)) continue;
        items.push(toSummary(record, onChain, this.payLink(record)));
      }
      if (batch.length < batchSize && consumed === batch.length) {
        hasMore = false;
        break;
      }
    }

    return { items, nextCursor: hasMore && cursor ? encodeCursor(cursor) : null };
  }

  /** Look up by id (uuid) or invoice number. */
  async get(ref: string): Promise<InvoiceDetail> {
    return this.detail(await this.resolve(ref));
  }

  async reconcile(ref: string): Promise<ReconciliationReport> {
    const record = await this.resolve(ref);
    const chainId = BigInt(chainIdOf(record));
    const onChain = await this.requireOnChain(record);
    const scan = await this.ledger.getPayments(chainId, BigInt(record.createdBlock ?? '0'));
    const eventsTotal = scan.payments.reduce((sum, p) => sum + p.amount, 0n);
    const issuer = onChain.issuer.toLowerCase();

    return {
      invoiceId: record.id,
      status: onChain.status,
      payments: scan.payments.map((p) => ({
        payer: p.payer,
        amount: p.amount.toString(),
        txHash: p.txHash,
        blockNumber: p.blockNumber.toString(),
      })),
      eventsTotal: eventsTotal.toString(),
      contractTotal: onChain.amountPaid.toString(),
      totalsMatch: eventsTotal === onChain.amountPaid,
      documentIntact:
        hashInvoiceDocument(record.document) === record.documentHash &&
        record.documentHash.toLowerCase() === onChain.metadataHash.toLowerCase(),
      selfPayments: scan.payments.filter((p) => p.payer.toLowerCase() === issuer).length,
      scannedFromBlock: scan.fromBlock.toString(),
      scannedToBlock: scan.toBlock.toString(),
    };
  }

  async cancel(ref: string, actor: string): Promise<InvoiceDetail> {
    const record = await this.resolve(ref);
    await this.ledger.cancelInvoice(BigInt(chainIdOf(record)));
    this.logger.log(`Invoice ${record.invoiceNumber} cancelled by ${actor}`);
    return this.detail(record);
  }

  /** Renders with the invoice's saved template unless `templateId` overrides it (for previews). */
  async renderDocument(ref: string, templateId?: InvoiceTemplateId): Promise<RenderedInvoice> {
    const record = await this.resolve(ref);
    const onChain = await this.requireOnChain(record);
    return this.renderer.render(
      record.document,
      {
        chainInvoiceId: chainIdOf(record),
        status: onChain.status,
        owedNow: onChain.owedNow,
        paid: onChain.amountPaid,
        remaining: onChain.remaining,
        dueDate: onChain.dueDate,
        payLink: this.payLink(record),
        documentHash: record.documentHash,
        tokenSymbol: this.tokenSymbol,
        tokenDecimals: this.tokenDecimals,
      },
      templateId ?? record.templateId,
    );
  }

  /** Render an invoice that has not been issued yet, so the issuer can compare templates. Nothing is saved. */
  async previewDocument(input: CreateInvoiceInput): Promise<RenderedInvoice> {
    const { document, amount, dueDate, templateId } = this.buildInvoice(input);
    return this.renderer.render(
      document,
      {
        chainInvoiceId: null,
        status: 'Draft',
        owedNow: amount,
        paid: 0n,
        remaining: amount,
        dueDate,
        payLink: null,
        documentHash: hashInvoiceDocument(document),
        tokenSymbol: this.tokenSymbol,
        tokenDecimals: this.tokenDecimals,
        preview: true,
      },
      templateId,
    );
  }

  /** Switch the template. Safe after issuing: the template is not part of the hashed document. */
  async setTemplate(ref: string, templateId: InvoiceTemplateId, actor: string): Promise<InvoiceDetail> {
    if (!isInvoiceTemplateId(templateId)) throw new ValidationError(`Unknown template "${String(templateId)}"`);
    const record = await this.resolve(ref);
    const updated = await this.invoices.updateTemplate(record.id, templateId);
    this.logger.log(`Invoice ${record.invoiceNumber} template set to ${templateId} by ${actor}`);
    return this.detail(updated);
  }

  /** Data for the public pay page. Only reachable with the unguessable token. */
  async getPublic(token: string): Promise<PublicInvoiceResponse> {
    const record = token.length >= 16 ? await this.invoices.findByPublicToken(token) : null;
    if (!record) throw new NotFoundError('invoice');
    return {
      chainInvoiceId: chainIdOf(record),
      document: record.document,
      documentHash: record.documentHash,
      chain: buildChainConfig(this.configService),
    };
  }

  private async resolve(ref: string): Promise<InvoiceRecord> {
    const trimmed = ref.trim();
    const record = UUID.test(trimmed)
      ? await this.invoices.findById(trimmed)
      : await this.invoices.findByInvoiceNumber(trimmed);
    if (
      !record ||
      record.anchorStatus !== 'anchored' ||
      record.issuerAddress.toLowerCase() !== this.issuerAddress.toLowerCase()
    ) {
      throw new NotFoundError('invoice');
    }
    return record;
  }

  private async detail(record: InvoiceRecord): Promise<InvoiceDetail> {
    return toDetail(record, await this.requireOnChain(record), this.payLink(record));
  }

  private async requireOnChain(record: InvoiceRecord): Promise<LedgerInvoice> {
    const onChain = await this.ledger.getInvoice(BigInt(chainIdOf(record)));
    if (!onChain) {
      throw new ChainError(
        `Invoice ${record.invoiceNumber} was not found on-chain. Check INVOICE_CONTRACT points at the contract it was created on.`,
      );
    }
    return onChain;
  }

  private payLink(record: InvoiceRecord): string {
    return `${this.clientBaseUrl}/pay/${record.publicToken}`;
  }

  /** All invariants live here so REST and MCP callers get identical validation. */
  private buildInvoice(input: CreateInvoiceInput) {
    const optionalText = (value: string | undefined, field: string, max: number) => {
      const trimmed = value?.trim() ?? '';
      if (trimmed.length > max) throw new ValidationError(`${field} must be at most ${max} characters`);
      return trimmed || undefined;
    };
    const requiredText = (value: string | undefined, field: string, max: number) => {
      const trimmed = optionalText(value, field, max);
      if (!trimmed) throw new ValidationError(`${field} is required`);
      return trimmed;
    };

    const customerName = requiredText(input.customerName, 'customerName', 200);
    const issuerName = requiredText(input.issuerName, 'issuerName', 200);
    const notes = optionalText(input.notes, 'notes', 2000);
    const customerEmail = optionalText(input.customerEmail, 'customerEmail', 254);
    if (customerEmail && !EMAIL.test(customerEmail)) throw new ValidationError('customerEmail is not a valid email');

    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new ValidationError('At least one line item is required');
    }
    if (input.items.length > MAX_LINE_ITEMS) {
      throw new ValidationError(`At most ${MAX_LINE_ITEMS} line items are allowed`);
    }
    const items = input.items.map((item, i) => ({
      description: requiredText(item.description, `items[${i}].description`, 500),
      quantity: String(item.quantity).trim(),
      unitPrice: String(item.unitPrice).trim(),
    }));

    let amount: bigint;
    try {
      amount = invoiceTotal(items, this.tokenDecimals);
    } catch (error) {
      if (error instanceof InvalidAmountError) throw new ValidationError(error.message);
      throw error;
    }
    if (amount <= 0n) throw new ValidationError('The invoice total must be greater than zero');

    if (!Number.isInteger(input.dueInDays) || input.dueInDays < 1 || input.dueInDays > 365) {
      throw new ValidationError('dueInDays must be a whole number between 1 and 365');
    }
    const lateFeeBps = Math.round((input.lateFeePercent ?? 0) * 100);
    if (!Number.isFinite(lateFeeBps) || lateFeeBps < 0 || lateFeeBps > MAX_LATE_FEE_BPS) {
      throw new ValidationError(`lateFeePercent must be between 0 and ${MAX_LATE_FEE_BPS / 100}`);
    }

    let payer: Address | null = null;
    if (input.payerAddress?.trim()) {
      if (!isAddress(input.payerAddress.trim())) throw new ValidationError('payerAddress is not a valid address');
      payer = getAddress(input.payerAddress.trim());
      if (payer.toLowerCase() === this.issuerAddress.toLowerCase()) {
        throw new ValidationError('payerAddress cannot be the issuing wallet');
      }
    }

    if (input.templateId !== undefined && !isInvoiceTemplateId(input.templateId)) {
      throw new ValidationError(`Unknown template "${String(input.templateId)}"`);
    }
    const templateId = input.templateId ?? DEFAULT_INVOICE_TEMPLATE;

    const issuedAt = new Date();
    const dueDate = new Date(issuedAt.getTime() + input.dueInDays * 86_400_000);
    const document: InvoiceDocument = {
      version: INVOICE_DOCUMENT_VERSION,
      invoiceNumber: `INV-${issuedAt.toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`,
      issuerName,
      customerName,
      ...(customerEmail ? { customerEmail } : {}),
      ...(notes ? { notes } : {}),
      currency: this.tokenSymbol,
      items,
      issuedAt: issuedAt.toISOString(),
    };

    return { document, amount, lateFeeBps, payer, dueDate, templateId };
  }
}
