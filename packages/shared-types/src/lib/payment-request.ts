export const PAYMENT_REQUEST_STATUSES = [
  'pending',
  'rejected',
  'executing',
  'executed',
  'failed',
  'expired',
] as const;
export type PaymentRequestStatus = (typeof PAYMENT_REQUEST_STATUSES)[number];

export interface PaymentRequestDto {
  id: string;
  chainInvoiceId: string;
  /** Base units. null = settle the full remaining balance at execution time. */
  amount: string | null;
  /** Upper bound approved for a full settlement (covers a late fee). */
  maxAmount: string;
  reason: string | null;
  requestedBy: string;
  status: PaymentRequestStatus;
  txHash: string | null;
  error: string | null;
  decidedBy: string | null;
  createdAt: string;
  decidedAt: string | null;
  expiresAt: string;
}

export interface SpendSummary {
  perPaymentLimit: string;
  dailyLimit: string;
  spentLast24h: string;
}
