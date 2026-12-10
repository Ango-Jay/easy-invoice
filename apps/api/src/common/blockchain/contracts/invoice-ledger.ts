import type { Address } from 'viem';
import type {
  CreateLedgerInvoiceInput,
  LedgerInvoice,
  LedgerPayInput,
  LedgerPaymentScan,
  LedgerTx,
} from '../blockchain.types';

export const INVOICE_LEDGER = Symbol('INVOICE_LEDGER');

/**
 * Port for the on-chain invoice registry. Services depend on this, never on viem
 * directly, so the chain integration can be swapped (another EVM SDK, an indexer,
 * or the in-memory ledger used in tests).
 */
export interface InvoiceLedger {
  /** Address of the wallet that issues invoices and executes approved payments. */
  readonly issuerAddress: Address;

  createInvoice(input: CreateLedgerInvoiceInput): Promise<LedgerTx & { chainInvoiceId: bigint }>;
  cancelInvoice(chainInvoiceId: bigint): Promise<LedgerTx>;
  /** Pays from the issuer wallet, approving the token first if needed. */
  pay(chainInvoiceId: bigint, input: LedgerPayInput): Promise<LedgerTx & { paid: bigint }>;

  getInvoice(chainInvoiceId: bigint): Promise<LedgerInvoice | null>;
  /** Batched read; ids that do not exist are absent from the map (keyed by id string). */
  getInvoices(chainInvoiceIds: bigint[]): Promise<Map<string, LedgerInvoice>>;
  /** Scans PaymentReceived events from `fromBlock` to the latest block in bounded windows. */
  getPayments(chainInvoiceId: bigint, fromBlock: bigint): Promise<LedgerPaymentScan>;
}
