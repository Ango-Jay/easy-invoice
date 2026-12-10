import type { OnChainStatus } from '@easyfast-invoice/invoice-core';
import type { Address, Hex } from 'viem';

export type LedgerInvoice = {
  chainInvoiceId: bigint;
  issuer: Address;
  /** null = anyone except the issuer may pay. */
  payer: Address | null;
  amount: bigint;
  amountPaid: bigint;
  dueDate: Date;
  paidAt: Date | null;
  lateFeeBps: number;
  metadataHash: Hex;
  status: OnChainStatus;
  owedNow: bigint;
  remaining: bigint;
};

export type CreateLedgerInvoiceInput = {
  payer: Address | null;
  amount: bigint;
  dueDate: Date;
  lateFeeBps: number;
  metadataHash: Hex;
  /** Free-form reference emitted in the event (we use the invoice number). */
  uri: string;
};

export type LedgerTx = {
  txHash: Hex;
  blockNumber: bigint;
};

export type LedgerPayment = {
  chainInvoiceId: bigint;
  payer: Address;
  amount: bigint;
  txHash: Hex;
  blockNumber: bigint;
};

export type LedgerPaymentScan = {
  payments: LedgerPayment[];
  fromBlock: bigint;
  toBlock: bigint;
};

/** Either an exact amount, or "whatever is owed at execution time, up to maxAmount". */
export type LedgerPayInput =
  | { kind: 'exact'; amount: bigint }
  | { kind: 'full'; maxAmount: bigint };
