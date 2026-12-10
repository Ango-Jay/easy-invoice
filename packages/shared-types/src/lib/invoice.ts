export const INVOICE_STATUSES = ['draft', 'sent', 'paid', 'overdue', 'void'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  /** Unit price in minor units (e.g. cents) to avoid floating point errors. */
  unitPrice: number;
}

export interface Invoice {
  id: string;
  number: string;
  customerName: string;
  customerEmail: string;
  currency: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  lineItems: InvoiceLineItem[];
  createdAt: string;
  updatedAt: string;
}
