import { formatAmount, lineTotal, parseAmount, type InvoiceDocument } from '@easyfast-invoice/invoice-core';
import type { InvoiceRenderState } from '../contracts/invoice-renderer';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);
}

export type InvoiceTone = 'draft' | 'open' | 'overdue' | 'paid' | 'cancelled';

export type InvoiceLineView = { description: string; quantity: string; unitPrice: string; total: string };

/**
 * Everything a template may print. Every string is already HTML-escaped and every amount
 * already formatted, so templates interpolate freely and can never inject markup or do
 * money maths of their own.
 */
export interface InvoiceView {
  invoiceNumber: string;
  issuerName: string;
  /** Up to two letters, used as a monogram in place of a logo. */
  issuerInitials: string;
  customerName: string;
  customerEmail: string | null;
  /** Escaped, with line breaks as <br>. */
  notesHtml: string | null;
  issuedDate: string;
  dueDate: string;
  statusLabel: string;
  tone: InvoiceTone;
  chainInvoiceId: string | null;
  token: string;
  items: InvoiceLineView[];
  subtotal: string;
  /** Present once a late fee applies. */
  lateFee: string | null;
  /** Present once something has been paid. */
  paid: string | null;
  amountDue: string;
  amountDueLabel: string;
  payLink: string | null;
  documentHash: string;
}

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const STATUS_LABELS: Record<string, string> = { PartiallyPaid: 'Partially paid' };

function toneOf(state: InvoiceRenderState): InvoiceTone {
  if (state.preview) return 'draft';
  switch (state.status) {
    case 'Paid':
      return 'paid';
    case 'Cancelled':
      return 'cancelled';
    case 'Overdue':
      return 'overdue';
    default:
      return 'open';
  }
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? `${words[0][0]}${words[1][0]}` : (words[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}

export function buildInvoiceView(doc: InvoiceDocument, state: InvoiceRenderState): InvoiceView {
  const decimals = state.tokenDecimals;
  const money = (value: bigint) => formatAmount(value, { decimals });
  const subtotal = doc.items.reduce((sum, item) => sum + lineTotal(item, decimals), 0n);
  const lateFee = state.owedNow > subtotal ? state.owedNow - subtotal : 0n;
  const tone = toneOf(state);

  const amountDue = tone === 'paid' ? state.paid : tone === 'cancelled' ? 0n : tone === 'draft' ? subtotal : state.remaining;
  const amountDueLabel =
    tone === 'paid' ? 'Paid in full' : tone === 'cancelled' ? 'Cancelled · nothing due' : tone === 'draft' ? 'Total' : 'Amount due';
  const settled = tone === 'paid' || tone === 'cancelled';

  return {
    invoiceNumber: escapeHtml(tone === 'draft' ? 'DRAFT' : doc.invoiceNumber),
    issuerName: escapeHtml(doc.issuerName),
    issuerInitials: escapeHtml(initialsOf(doc.issuerName)),
    customerName: escapeHtml(doc.customerName),
    customerEmail: doc.customerEmail ? escapeHtml(doc.customerEmail) : null,
    notesHtml: doc.notes ? escapeHtml(doc.notes).replace(/\r?\n/g, '<br>') : null,
    issuedDate: DATE.format(new Date(doc.issuedAt)),
    dueDate: DATE.format(state.dueDate),
    statusLabel: tone === 'draft' ? 'Draft' : escapeHtml(STATUS_LABELS[state.status] ?? state.status),
    tone,
    chainInvoiceId: state.chainInvoiceId ? escapeHtml(state.chainInvoiceId) : null,
    token: escapeHtml(state.tokenSymbol),
    items: doc.items.map((item) => ({
      description: escapeHtml(item.description),
      quantity: escapeHtml(item.quantity),
      unitPrice: money(parseAmount(item.unitPrice, decimals)),
      total: money(lineTotal(item, decimals)),
    })),
    subtotal: money(subtotal),
    lateFee: lateFee > 0n && tone !== 'draft' ? money(lateFee) : null,
    paid: state.paid > 0n && tone !== 'paid' ? money(state.paid) : null,
    amountDue: money(amountDue),
    amountDueLabel,
    payLink: settled || tone === 'draft' || !state.payLink ? null : escapeHtml(state.payLink),
    documentHash: escapeHtml(state.documentHash),
  };
}
