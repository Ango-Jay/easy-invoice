import type { InvoiceDocument } from '@easyfast-invoice/invoice-core';
import type { InvoiceTemplateId } from '@easyfast-invoice/shared-types';

export const INVOICE_RENDERER = Symbol('INVOICE_RENDERER');

export type InvoiceRenderState = {
  /** null while previewing an invoice that has not been issued. */
  chainInvoiceId: string | null;
  status: string;
  owedNow: bigint;
  paid: bigint;
  remaining: bigint;
  dueDate: Date;
  /** null hides the pay button (previews, settled invoices). */
  payLink: string | null;
  documentHash: string;
  tokenSymbol: string;
  tokenDecimals: number;
  preview?: boolean;
};

export type RenderedInvoice = { contentType: string; body: string | Uint8Array };

/** Port for invoice document output (HTML templates today; PDF can be added as another provider). */
export interface InvoiceRenderer {
  render(doc: InvoiceDocument, state: InvoiceRenderState, templateId: InvoiceTemplateId): Promise<RenderedInvoice>;
}
