import type { InvoiceTemplateId } from '@easyfast-invoice/shared-types';
import type { InvoiceCursor, InvoiceRecord, NewInvoiceRecord } from '../invoices.types';

export const INVOICE_REPOSITORY = Symbol('INVOICE_REPOSITORY');

export interface InvoiceRepository {
  create(record: NewInvoiceRecord): Promise<InvoiceRecord>;
  markAnchored(
    id: string,
    anchor: { chainInvoiceId: string; createdBlock: string; createTxHash: string },
  ): Promise<InvoiceRecord>;
  markFailed(id: string): Promise<void>;
  updateTemplate(id: string, templateId: InvoiceTemplateId): Promise<InvoiceRecord>;
  findById(id: string): Promise<InvoiceRecord | null>;
  findByInvoiceNumber(invoiceNumber: string): Promise<InvoiceRecord | null>;
  findByPublicToken(token: string): Promise<InvoiceRecord | null>;
  /** Anchored invoices for an issuer, newest first, strictly after `cursor`. */
  listAnchored(params: {
    issuerAddress: string;
    limit: number;
    cursor?: InvoiceCursor;
  }): Promise<InvoiceRecord[]>;
}
