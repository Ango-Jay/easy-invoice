import type { InvoiceDocument } from '@easyfast-invoice/invoice-core';
import type { InvoiceTemplateId } from '@easyfast-invoice/shared-types';

export type AnchorStatus = 'pending' | 'anchored' | 'failed';

/** Off-chain record of an invoice this server issued. Chain state is read live. */
export interface InvoiceRecord {
  id: string;
  chainInvoiceId: string | null;
  anchorStatus: AnchorStatus;
  issuerAddress: string;
  payerAddress: string | null;
  invoiceNumber: string;
  customerName: string;
  document: InvoiceDocument;
  documentHash: string;
  amount: string;
  dueDate: Date;
  lateFeeBps: number;
  createdBlock: string | null;
  createTxHash: string | null;
  /** Unguessable token used in the public pay link. */
  publicToken: string;
  /** Layout for the rendered document; outside the hashed document so it can change. */
  templateId: InvoiceTemplateId;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export type NewInvoiceRecord = Omit<
  InvoiceRecord,
  'id' | 'chainInvoiceId' | 'anchorStatus' | 'createdBlock' | 'createTxHash' | 'createdAt' | 'updatedAt'
>;

export type InvoiceCursor = { createdAt: Date; id: string };

/** Input shared by the REST controller and the MCP tool. */
export interface CreateInvoiceInput {
  customerName: string;
  customerEmail?: string;
  issuerName: string;
  items: { description: string; quantity: string; unitPrice: string }[];
  dueInDays: number;
  lateFeePercent: number;
  payerAddress?: string;
  notes?: string;
  templateId?: InvoiceTemplateId;
}
