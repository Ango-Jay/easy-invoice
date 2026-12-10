import type { PaymentRequestStatus } from '@easyfast-invoice/shared-types';

export interface PaymentRequestRecord {
  id: string;
  chainInvoiceId: string;
  /** Exact amount in base units, or null to settle the full balance. */
  amount: string | null;
  /** Upper bound the operator approves (equals amount, or covers a late fee). */
  maxAmount: string;
  /** What actually moved, once executed. */
  paidAmount: string | null;
  reason: string | null;
  requestedBy: string;
  status: PaymentRequestStatus;
  txHash: string | null;
  error: string | null;
  decidedBy: string | null;
  createdAt: Date;
  decidedAt: Date | null;
  expiresAt: Date;
}

export type NewPaymentRequest = Pick<
  PaymentRequestRecord,
  'chainInvoiceId' | 'amount' | 'maxAmount' | 'reason' | 'requestedBy' | 'expiresAt'
>;

export type PaymentRequestPatch = Partial<
  Pick<PaymentRequestRecord, 'status' | 'paidAmount' | 'txHash' | 'error' | 'decidedBy' | 'decidedAt'>
>;

export interface RequestPaymentInput {
  chainInvoiceId: string;
  /** Decimal token amount; omit to settle the full balance. */
  amount?: string;
  reason?: string;
}
