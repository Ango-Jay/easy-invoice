import type { InvoiceTemplateId } from './invoice-template.js';

/** Mirrors the on-chain `InvoiceManager.Status` enum. */
export const INVOICE_STATUSES = [
  'Issued',
  'PartiallyPaid',
  'Overdue',
  'Paid',
  'Cancelled',
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export interface InvoiceLineItem {
  description: string;
  /** Decimal string, up to 4 places. */
  quantity: string;
  /** Decimal string in token units, up to 6 places. */
  unitPrice: string;
}

export interface InvoiceDocumentDto {
  version: 1;
  invoiceNumber: string;
  issuerName: string;
  customerName: string;
  customerEmail?: string;
  notes?: string;
  currency: string;
  items: InvoiceLineItem[];
  issuedAt: string;
}

/**
 * Amounts are serialised as base-unit integer strings (6 decimals) so no
 * precision is lost crossing JSON. Format them with invoice-core `formatAmount`.
 */
export interface InvoiceAmounts {
  principal: string;
  paid: string;
  /** Principal plus the late fee if the invoice is overdue now. */
  owedNow: string;
  remaining: string;
  /** What would be owed if the invoice became overdue (principal + max late fee). */
  maxOwed: string;
}

export interface InvoiceSummary {
  id: string;
  chainInvoiceId: string;
  invoiceNumber: string;
  customerName: string;
  status: InvoiceStatus;
  amounts: InvoiceAmounts;
  dueDate: string;
  createdAt: string;
  payLink: string;
}

export interface InvoiceDetail extends InvoiceSummary {
  issuer: string;
  /** null = anyone except the issuer may pay. */
  payer: string | null;
  lateFeeBps: number;
  paidAt: string | null;
  documentHash: string;
  createTxHash: string;
  document: InvoiceDocumentDto;
  /** Layout used for the rendered document. Not part of the hashed document. */
  templateId: InvoiceTemplateId;
}

export interface CreateInvoiceRequest {
  customerName: string;
  customerEmail?: string;
  issuerName: string;
  items: InvoiceLineItem[];
  dueInDays: number;
  lateFeePercent: number;
  payerAddress?: string;
  notes?: string;
  /** Defaults to the minimal template. */
  templateId?: InvoiceTemplateId;
}

export interface InvoiceListQuery {
  status?: InvoiceStatus;
  limit?: number;
  cursor?: string;
}

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
}

export interface ReconciliationPayment {
  payer: string;
  amount: string;
  txHash: string;
  blockNumber: string;
}

export interface ReconciliationReport {
  invoiceId: string;
  status: InvoiceStatus;
  payments: ReconciliationPayment[];
  eventsTotal: string;
  contractTotal: string;
  totalsMatch: boolean;
  documentIntact: boolean;
  /** Payments whose payer is the issuer; the contract forbids these, so any is a red flag. */
  selfPayments: number;
  scannedFromBlock: string;
  scannedToBlock: string;
}
