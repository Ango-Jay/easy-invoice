import type { InvoiceDocument } from '@easyfast-invoice/invoice-core';

export const INVOICE_RENDERER = Symbol('INVOICE_RENDERER');

export type InvoiceRenderState = {
  chainInvoiceId: string;
  status: string;
  owedNow: bigint;
  paid: bigint;
  remaining: bigint;
  dueDate: Date;
  payLink: string;
  documentHash: string;
  tokenSymbol: string;
  tokenDecimals: number;
};

export type RenderedInvoice = { contentType: string; body: string | Uint8Array };

/** Port for invoice document output (HTML today; PDF can be added as another provider). */
export interface InvoiceRenderer {
  render(doc: InvoiceDocument, state: InvoiceRenderState): Promise<RenderedInvoice>;
}
