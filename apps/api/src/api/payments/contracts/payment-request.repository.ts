import type { PaymentRequestStatus } from '@easyfast-invoice/shared-types';
import type { NewPaymentRequest, PaymentRequestPatch, PaymentRequestRecord } from '../payments.types';

export const PAYMENT_REQUEST_REPOSITORY = Symbol('PAYMENT_REQUEST_REPOSITORY');

export interface PaymentRequestRepository {
  create(input: NewPaymentRequest): Promise<PaymentRequestRecord>;
  findById(id: string): Promise<PaymentRequestRecord | null>;
  findPendingForInvoice(chainInvoiceId: string): Promise<PaymentRequestRecord | null>;
  list(params: { status?: PaymentRequestStatus; limit: number }): Promise<PaymentRequestRecord[]>;
  /**
   * Compare-and-set: applies `patch` only if the row is currently in `from`.
   * Returns the updated row, or null if another caller got there first.
   */
  transition(id: string, from: PaymentRequestStatus, patch: PaymentRequestPatch): Promise<PaymentRequestRecord | null>;
  /** Money committed since `since`: executed (paidAmount) plus in-flight executing (maxAmount). */
  sumCommittedSince(since: Date): Promise<bigint>;
  /** Marks pending requests past their expiry as expired. */
  expireStale(now: Date): Promise<void>;
}
