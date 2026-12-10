import { MAX_LATE_FEE_BPS, type OnChainStatus } from '@easyfast-invoice/invoice-core';
import { Injectable } from '@nestjs/common';
import { keccak256, toHex, type Address, type Hex } from 'viem';
import { ChainError } from '../../errors/domain-errors';
import type {
  CreateLedgerInvoiceInput,
  LedgerInvoice,
  LedgerPayInput,
  LedgerPayment,
  LedgerPaymentScan,
  LedgerTx,
} from '../blockchain.types';
import type { InvoiceLedger } from '../contracts/invoice-ledger';

type StoredInvoice = {
  issuer: Address;
  payer: Address | null;
  amount: bigint;
  amountPaid: bigint;
  dueDate: Date;
  paidAt: Date | null;
  lateFeeBps: number;
  stored: 'Open' | 'Paid' | 'Cancelled';
  metadataHash: Hex;
};

/**
 * Faithful in-process model of InvoiceManager for tests and offline development.
 * Mirrors the contract's rules (self-pay, payer lock, late fee, overpay, payInFull cap).
 */
@Injectable()
export class InMemoryInvoiceLedgerProvider implements InvoiceLedger {
  private readonly invoices = new Map<bigint, StoredInvoice>();
  private readonly payments: LedgerPayment[] = [];
  private nextId = 1n;
  private block = 1n;
  now: () => Date = () => new Date();

  constructor(readonly issuerAddress: Address = '0x00000000000000000000000000000000000000a1') {}

  async createInvoice(input: CreateLedgerInvoiceInput) {
    if (
      input.amount <= 0n ||
      input.dueDate <= this.now() ||
      input.lateFeeBps > MAX_LATE_FEE_BPS ||
      input.payer?.toLowerCase() === this.issuerAddress.toLowerCase()
    ) {
      throw new ChainError('The invoice details were rejected by the contract.', 'BadInput');
    }
    const id = this.nextId++;
    this.invoices.set(id, {
      issuer: this.issuerAddress,
      payer: input.payer,
      amount: input.amount,
      amountPaid: 0n,
      dueDate: input.dueDate,
      paidAt: null,
      lateFeeBps: input.lateFeeBps,
      stored: 'Open',
      metadataHash: input.metadataHash,
    });
    return { ...this.tx(), chainInvoiceId: id };
  }

  async cancelInvoice(chainInvoiceId: bigint): Promise<LedgerTx> {
    const inv = this.get(chainInvoiceId);
    if (inv.issuer !== this.issuerAddress) throw new ChainError('Only the issuer can cancel.', 'NotIssuer');
    if (inv.stored !== 'Open') throw new ChainError('This invoice is already paid or cancelled.', 'NotOpen');
    inv.stored = 'Cancelled';
    return this.tx();
  }

  async pay(chainInvoiceId: bigint, input: LedgerPayInput) {
    const tx = this.payAs(this.issuerAddress, chainInvoiceId, input);
    return tx;
  }

  /** Test helper: a payment made by some other wallet (e.g. through the pay page). */
  payAs(payer: Address, chainInvoiceId: bigint, input: LedgerPayInput) {
    const inv = this.get(chainInvoiceId);
    if (inv.stored !== 'Open') throw new ChainError('This invoice is already paid or cancelled.', 'NotOpen');
    if (payer.toLowerCase() === inv.issuer.toLowerCase()) throw new ChainError('The issuer cannot pay their own invoice.', 'SelfPay');
    if (inv.payer && inv.payer.toLowerCase() !== payer.toLowerCase()) throw new ChainError('Wrong payer.', 'NotPayer');
    const { remaining } = this.due(inv);
    let amount: bigint;
    if (input.kind === 'full') {
      if (remaining > input.maxAmount) throw new ChainError('The amount due increased.', 'MaxExceeded');
      amount = remaining;
    } else {
      amount = input.amount;
    }
    if (amount === 0n) throw new ChainError('Enter an amount greater than zero.', 'ZeroAmount');
    if (amount > remaining) throw new ChainError('That is more than the remaining balance.', 'Overpay');
    inv.amountPaid += amount;
    if (amount === remaining) {
      inv.stored = 'Paid';
      inv.paidAt = this.now();
    }
    const tx = this.tx();
    this.payments.push({ chainInvoiceId, payer, amount, ...tx });
    return { ...tx, paid: amount };
  }

  async getInvoice(chainInvoiceId: bigint): Promise<LedgerInvoice | null> {
    const inv = this.invoices.get(chainInvoiceId);
    return inv ? this.view(chainInvoiceId, inv) : null;
  }

  async getInvoices(ids: bigint[]): Promise<Map<string, LedgerInvoice>> {
    const map = new Map<string, LedgerInvoice>();
    for (const id of ids) {
      const inv = this.invoices.get(id);
      if (inv) map.set(id.toString(), this.view(id, inv));
    }
    return map;
  }

  async getPayments(chainInvoiceId: bigint, fromBlock: bigint): Promise<LedgerPaymentScan> {
    return {
      payments: this.payments.filter((p) => p.chainInvoiceId === chainInvoiceId && p.blockNumber >= fromBlock),
      fromBlock,
      toBlock: this.block,
    };
  }

  /** Test helper: tamper with the anchored hash (simulates a document/hash mismatch). */
  setMetadataHash(chainInvoiceId: bigint, hash: Hex) {
    this.get(chainInvoiceId).metadataHash = hash;
  }

  /** Test helper: create an invoice issued by another wallet. */
  seedForeignInvoice(issuer: Address, input: Omit<CreateLedgerInvoiceInput, 'uri'>): bigint {
    const id = this.nextId++;
    this.invoices.set(id, {
      issuer,
      payer: input.payer,
      amount: input.amount,
      amountPaid: 0n,
      dueDate: input.dueDate,
      paidAt: null,
      lateFeeBps: input.lateFeeBps,
      stored: 'Open',
      metadataHash: input.metadataHash,
    });
    return id;
  }

  private get(id: bigint): StoredInvoice {
    const inv = this.invoices.get(id);
    if (!inv) throw new ChainError('This invoice does not exist on-chain.', 'NotFound');
    return inv;
  }

  private due(inv: StoredInvoice) {
    let owed = inv.amount;
    if (this.now() > inv.dueDate) owed += (inv.amount * BigInt(inv.lateFeeBps)) / 10_000n;
    return { owed, remaining: owed > inv.amountPaid ? owed - inv.amountPaid : 0n };
  }

  private status(inv: StoredInvoice): OnChainStatus {
    if (inv.stored === 'Cancelled') return 'Cancelled';
    if (inv.stored === 'Paid') return 'Paid';
    if (this.now() > inv.dueDate) return 'Overdue';
    return inv.amountPaid > 0n ? 'PartiallyPaid' : 'Issued';
  }

  private view(id: bigint, inv: StoredInvoice): LedgerInvoice {
    const { owed, remaining } = this.due(inv);
    return {
      chainInvoiceId: id,
      issuer: inv.issuer,
      payer: inv.payer,
      amount: inv.amount,
      amountPaid: inv.amountPaid,
      dueDate: inv.dueDate,
      paidAt: inv.paidAt,
      lateFeeBps: inv.lateFeeBps,
      metadataHash: inv.metadataHash,
      status: this.status(inv),
      owedNow: owed,
      remaining,
    };
  }

  private tx(): LedgerTx {
    this.block += 1n;
    return { txHash: keccak256(toHex(`tx-${this.block}`)), blockNumber: this.block };
  }
}
