/**
 * Built-in invoice document templates. The template only changes how an invoice looks;
 * it is not part of the hashed document, so it can be changed after issuing.
 */
export const INVOICE_TEMPLATES = [
  { id: 'minimal', name: 'Minimal', description: 'Clean single column with a status badge.', accent: '#006aff' },
  { id: 'sidebar', name: 'Sidebar', description: 'Light blue header, invoice details in a side column.', accent: '#2563eb' },
  { id: 'centered', name: 'Centered', description: 'Indigo header with a centred title and both parties side by side.', accent: '#4f46e5' },
  { id: 'banner', name: 'Banner', description: 'Bold blue banner and a dark footer.', accent: '#1d4ed8' },
  { id: 'noir', name: 'Noir', description: 'High-contrast black and grey.', accent: '#111111' },
  { id: 'pastel', name: 'Pastel', description: 'Soft pink cards with the business name as the headline.', accent: '#db2777' },
] as const;

export type InvoiceTemplateId = (typeof INVOICE_TEMPLATES)[number]['id'];
export type InvoiceTemplateInfo = (typeof INVOICE_TEMPLATES)[number];

export const INVOICE_TEMPLATE_IDS: readonly InvoiceTemplateId[] = INVOICE_TEMPLATES.map((t) => t.id);
export const DEFAULT_INVOICE_TEMPLATE: InvoiceTemplateId = 'minimal';

export function isInvoiceTemplateId(value: unknown): value is InvoiceTemplateId {
  return typeof value === 'string' && (INVOICE_TEMPLATE_IDS as readonly string[]).includes(value);
}

export interface UpdateInvoiceTemplateRequest {
  templateId: InvoiceTemplateId;
}
