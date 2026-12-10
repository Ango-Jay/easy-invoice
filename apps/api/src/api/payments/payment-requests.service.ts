import { InvalidAmountError, isSettled, maxOwed, parseAmount } from '@easyfast-invoice/invoice-core';
import type {
  PaymentRequestDto,
  PaymentRequestStatus,
  SpendSummary,
} from '@easyfast-invoice/shared-types';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { LedgerInvoice } from '../../common/blockchain/blockchain.types';
import { INVOICE_LEDGER, type InvoiceLedger } from '../../common/blockchain/contracts/invoice-ledger';
import {
  ChainError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../common/errors/domain-errors';
import {
  PAYMENT_REQUEST_REPOSITORY,
  type PaymentRequestRepository,
} from './contracts/payment-request.repository';
import { SPEND_POLICY, type SpendPolicy } from './contracts/spend-policy';
import type { PaymentRequestRecord, RequestPaymentInput } from './payments.types';

const DAY_MS = 24 * 3600 * 1000;

export function toPaymentRequestDto(r: PaymentRequestRecord): PaymentRequestDto {
  return {
    id: r.id,
    chainInvoiceId: r.chainInvoiceId,
    amount: r.amount,
    maxAmount: r.maxAmount,
    reason: r.reason,
    requestedBy: r.requestedBy,
    status: r.status,
    txHash: r.txHash,
    error: r.error,
    decidedBy: r.decidedBy,
    createdAt: r.createdAt.toISOString(),
    decidedAt: r.decidedAt?.toISOString() ?? null,
    expiresAt: r.expiresAt.toISOString(),
  };
}

/**
 * Agent-initiated payments. An agent can only *request* a payment; money moves
 * when a signed-in operator approves it, within the spend policy's limits.
 */
@Injectable()
export class PaymentRequestsService {
  private readonly logger = new Logger(PaymentRequestsService.name);
  private readonly decimals: number;
  private readonly ttlMs: number;

  constructor(
    configService: ConfigService,
    @Inject(PAYMENT_REQUEST_REPOSITORY) private readonly requests: PaymentRequestRepository,
    @Inject(SPEND_POLICY) private readonly policy: SpendPolicy,
    @Inject(INVOICE_LEDGER) private readonly ledger: InvoiceLedger,
  ) {
    this.decimals = configService.getOrThrow<number>('chain.tokenDecimals');
    this.ttlMs = configService.getOrThrow<number>('payments.requestTtlHours') * 3600 * 1000;
  }

  async request(input: RequestPaymentInput, requestedBy: string): Promise<PaymentRequestDto> {
    const chainInvoiceId = this.parseInvoiceId(input.chainInvoiceId);
    const invoice = await this.payableInvoice(chainInvoiceId);

    let amount: bigint | null = null;
    if (input.amount !== undefined && input.amount.trim() !== '') {
      try {
        amount = parseAmount(input.amount, this.decimals);
      } catch (error) {
        if (error instanceof InvalidAmountError) throw new ValidationError(error.message);
        throw error;
      }
      if (amount <= 0n) throw new ValidationError('amount must be greater than zero');
      if (amount > invoice.remaining) throw new ValidationError('amount is more than the remaining balance');
    }
    // A full settlement is approved up to the worst case (late fee applied), so the
    // operator signs off on the real upper bound and the late-fee race cannot strand it.
    const maxAmount = amount ?? maxOwed(invoice.amount, invoice.lateFeeBps) - invoice.amountPaid;
    this.policy.assertRequestAllowed(maxAmount);

    if (await this.requests.findPendingForInvoice(chainInvoiceId.toString())) {
      throw new ConflictError('There is already a pending payment request for this invoice.');
    }

    const record = await this.requests.create({
      chainInvoiceId: chainInvoiceId.toString(),
      amount: amount?.toString() ?? null,
      maxAmount: maxAmount.toString(),
      reason: input.reason?.trim().slice(0, 500) || null,
      requestedBy,
      expiresAt: new Date(Date.now() + this.ttlMs),
    });
    this.logger.log(`Payment request ${record.id} for invoice #${record.chainInvoiceId} created by ${requestedBy}`);
    return toPaymentRequestDto(record);
  }

  async list(status?: PaymentRequestStatus, limit = 50): Promise<PaymentRequestDto[]> {
    await this.requests.expireStale(new Date());
    return (await this.requests.list({ status, limit })).map(toPaymentRequestDto);
  }

  async get(id: string): Promise<PaymentRequestDto> {
    await this.requests.expireStale(new Date());
    return toPaymentRequestDto(await this.find(id));
  }

  async approve(id: string, operator: string): Promise<PaymentRequestDto> {
    const now = new Date();
    await this.requests.expireStale(now);
    const existing = await this.find(id);
    if (existing.status !== 'pending') {
      throw new ConflictError(`This request is already ${existing.status}.`);
    }

    // Claim it atomically so two operators cannot both execute it.
    const claimed = await this.requests.transition(id, 'pending', {
      status: 'executing',
      decidedBy: operator,
      decidedAt: now,
    });
    if (!claimed) throw new ConflictError('This request was just decided by someone else.');

    const committed = await this.requests.sumCommittedSince(new Date(now.getTime() - DAY_MS));
    try {
      this.policy.assertApprovalAllowed(committed);
    } catch (error) {
      // Not the request's fault: put it back so it can be approved once budget frees up.
      await this.requests.transition(id, 'executing', { status: 'pending', decidedBy: null, decidedAt: null });
      throw error;
    }

    try {
      const chainId = BigInt(claimed.chainInvoiceId);
      const invoice = await this.payableInvoice(chainId);
      const maxAmount = BigInt(claimed.maxAmount);
      if (claimed.amount !== null && BigInt(claimed.amount) > invoice.remaining) {
        throw new ValidationError('The remaining balance is now lower than the requested amount.');
      }
      if (claimed.amount === null && invoice.remaining > maxAmount) {
        throw new ValidationError('The balance is now higher than the approved maximum.');
      }
      const tx = await this.ledger.pay(
        chainId,
        claimed.amount !== null ? { kind: 'exact', amount: BigInt(claimed.amount) } : { kind: 'full', maxAmount },
      );
      const done = await this.requests.transition(id, 'executing', {
        status: 'executed',
        txHash: tx.txHash,
        paidAmount: tx.paid.toString(),
      });
      this.logger.log(`Payment request ${id} executed by ${operator}: ${tx.txHash}`);
      return toPaymentRequestDto(done ?? (await this.find(id)));
    } catch (error) {
      const message =
        error instanceof ChainError || error instanceof ValidationError || error instanceof ConflictError
          ? error.message
          : 'The payment failed unexpectedly.';
      this.logger.warn(`Payment request ${id} failed: ${error instanceof Error ? error.message : String(error)}`);
      const failed = await this.requests.transition(id, 'executing', { status: 'failed', error: message });
      return toPaymentRequestDto(failed ?? (await this.find(id)));
    }
  }

  async reject(id: string, operator: string): Promise<PaymentRequestDto> {
    await this.requests.expireStale(new Date());
    const rejected = await this.requests.transition(id, 'pending', {
      status: 'rejected',
      decidedBy: operator,
      decidedAt: new Date(),
    });
    if (!rejected) {
      const existing = await this.find(id);
      throw new ConflictError(`This request is already ${existing.status}.`);
    }
    return toPaymentRequestDto(rejected);
  }

  async spendSummary(): Promise<SpendSummary> {
    const limits = this.policy.limits();
    return {
      perPaymentLimit: limits.perPayment.toString(),
      dailyLimit: limits.daily.toString(),
      spentLast24h: (await this.requests.sumCommittedSince(new Date(Date.now() - DAY_MS))).toString(),
    };
  }

  private async find(id: string): Promise<PaymentRequestRecord> {
    const record = /^[0-9a-f-]{36}$/i.test(id) ? await this.requests.findById(id) : null;
    if (!record) throw new NotFoundError('payment request');
    return record;
  }

  private parseInvoiceId(value: string): bigint {
    if (!/^[1-9]\d{0,30}$/.test(value.trim())) {
      throw new ValidationError('chainInvoiceId must be a positive whole number');
    }
    return BigInt(value.trim());
  }

  /** The invoice must exist, be open, be issued by someone else, and be payable by our wallet. */
  private async payableInvoice(chainInvoiceId: bigint): Promise<LedgerInvoice> {
    const invoice = await this.ledger.getInvoice(chainInvoiceId);
    if (!invoice) throw new NotFoundError('invoice');
    if (isSettled(invoice.status)) throw new ConflictError(`Invoice #${chainInvoiceId} is ${invoice.status}.`);
    const wallet = this.ledger.issuerAddress.toLowerCase();
    if (invoice.issuer.toLowerCase() === wallet) {
      throw new ValidationError('This wallet issued the invoice, so it cannot pay it.');
    }
    if (invoice.payer && invoice.payer.toLowerCase() !== wallet) {
      throw new ValidationError('This invoice can only be paid by a different wallet.');
    }
    return invoice;
  }
}

