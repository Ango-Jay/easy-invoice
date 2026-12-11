import type { InvoiceDocument } from '@easyfast-invoice/invoice-core';
import { DEFAULT_INVOICE_TEMPLATE, type InvoiceTemplateId } from '@easyfast-invoice/shared-types';
import { Injectable } from '@nestjs/common';
import type { InvoiceRenderer, InvoiceRenderState, RenderedInvoice } from '../contracts/invoice-renderer';
import { buildInvoiceView, INVOICE_TEMPLATE_RENDERERS } from '../templates';

/** Self-contained printable HTML from one of the built-in templates (no scripts, no external assets). */
@Injectable()
export class TemplatedInvoiceRenderer implements InvoiceRenderer {
  async render(doc: InvoiceDocument, state: InvoiceRenderState, templateId: InvoiceTemplateId): Promise<RenderedInvoice> {
    const template = INVOICE_TEMPLATE_RENDERERS[templateId] ?? INVOICE_TEMPLATE_RENDERERS[DEFAULT_INVOICE_TEMPLATE];
    return { contentType: 'text/html; charset=utf-8', body: template(buildInvoiceView(doc, state)) };
  }
}
