import type { InvoiceView } from './view-model';

/**
 * Shared building blocks. Templates use table layout and inline styles (like the email
 * templates they were modelled on) so the same HTML can later be sent as an email.
 */
export const FONT = "Inter, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

export function page({ view, background, body }: { view: InvoiceView; background: string; body: string }): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>Invoice ${view.invoiceNumber} · ${view.issuerName}</title>
<style>
  body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; border-collapse: collapse; }
  body { margin: 0 !important; padding: 0 !important; width: 100% !important; }
  .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .break { word-break: break-all; }
  @media only screen and (max-width: 680px) {
    .container { width: 100% !important; max-width: 100% !important; }
    .pad { padding: 16px !important; }
    .stack { display: block !important; width: 100% !important; box-sizing: border-box; }
    .center { text-align: center !important; }
    .gap { padding-bottom: 16px !important; }
  }
  @media print {
    body { background: #ffffff !important; }
    .no-print { display: none !important; }
    .wrap { padding: 0 !important; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${background};font-family:${FONT};">
<table class="wrap" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${background};padding:24px 12px;">
<tr><td align="center">
${body}
</td></tr>
</table>
</body>
</html>`;
}

export function monogram(view: InvoiceView, s: { size: number; background: string; color: string; radius: number }): string {
  return `<span style="display:inline-block;width:${s.size}px;height:${s.size}px;line-height:${s.size}px;text-align:center;border-radius:${s.radius}px;background:${s.background};color:${s.color};font-weight:700;font-size:${Math.round(s.size * 0.42)}px;">${view.issuerInitials}</span>`;
}

export const TONE_COLOURS: Record<InvoiceView['tone'], { fg: string; bg: string }> = {
  draft: { fg: '#6b7280', bg: '#f3f4f6' },
  open: { fg: '#1d4ed8', bg: '#dbeafe' },
  overdue: { fg: '#b91c1c', bg: '#fee2e2' },
  paid: { fg: '#047857', bg: '#d1fae5' },
  cancelled: { fg: '#4b5563', bg: '#e5e7eb' },
};

export function statusPill(view: InvoiceView): string {
  const c = TONE_COLOURS[view.tone];
  return `<span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${c.bg};color:${c.fg};font-size:12px;font-weight:700;">${view.statusLabel}</span>`;
}

type Cells = { cell: string; head: string; border: string; descriptionWeight?: number };

/** Header + one row per line item: Description | Qty | Unit | Amount. */
export function itemsTable(view: InvoiceView, s: Cells & { headLabels?: [string, string, string, string] }): string {
  const [d, q, u, a] = s.headLabels ?? ['Description', 'Qty', `Unit (${view.token})`, 'Amount'];
  const rows = view.items
    .map(
      (item) => `<tr style="border-bottom:1px solid ${s.border};">
  <td style="${s.cell}font-weight:${s.descriptionWeight ?? 500};">${item.description}</td>
  <td align="center" class="num" style="${s.cell}">${item.quantity}</td>
  <td align="right" class="num" style="${s.cell}">${item.unitPrice}</td>
  <td align="right" class="num" style="${s.cell}font-weight:700;">${item.total}</td>
</tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr style="border-bottom:1px solid ${s.border};">
  <th align="left" width="52%" style="${s.head}">${d}</th>
  <th align="center" width="12%" style="${s.head}">${q}</th>
  <th align="right" width="18%" style="${s.head}">${u}</th>
  <th align="right" width="18%" style="${s.head}">${a}</th>
</tr>
${rows}
</table>`;
}

/** Subtotal, late fee and paid-so-far rows (the template draws the total itself). */
export function summaryRows(view: InvoiceView, s: { label: string; value: string }): string {
  const row = (label: string, value: string) =>
    `<tr><td style="${s.label}">${label}</td><td align="right" class="num" style="${s.value}">${value}</td></tr>`;
  return [
    row('Subtotal', `${view.subtotal} ${view.token}`),
    view.lateFee ? row('Late fee', `${view.lateFee} ${view.token}`) : '',
    view.paid ? row('Paid so far', `−${view.paid} ${view.token}`) : '',
  ].join('');
}

export function payButton(view: InvoiceView, s: { background: string; color?: string; radius?: number; align?: 'left' | 'center' | 'right' }): string {
  if (!view.payLink) return '';
  return `<table class="no-print" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;">
<tr><td align="${s.align ?? 'right'}" class="center">
  <a href="${view.payLink}" style="display:inline-block;padding:12px 28px;background:${s.background};color:${s.color ?? '#ffffff'};border-radius:${s.radius ?? 8}px;font-size:14px;font-weight:700;text-decoration:none;">Pay ${view.amountDue} ${view.token}</a>
</td></tr>
</table>`;
}

export function notesBlock(view: InvoiceView, style: string, heading = 'Notes'): string {
  if (!view.notesHtml) return '';
  return `<p style="margin:0 0 6px 0;font-size:13px;font-weight:700;${style}">${heading}</p><p style="margin:0;font-size:13px;line-height:1.6;${style}">${view.notesHtml}</p>`;
}

/** Proof line: where this invoice lives on-chain and the hash of its contents. */
export function provenance(view: InvoiceView, color: string): string {
  const text = view.chainInvoiceId
    ? `On-chain invoice #${view.chainInvoiceId} · document hash <span class="break">${view.documentHash}</span>`
    : 'Preview · this invoice has not been issued yet.';
  return `<p style="margin:0;font-size:11px;line-height:1.5;color:${color};">${text}</p>`;
}

export function customerLines(view: InvoiceView, s: { name: string; muted: string }): string {
  return `<p style="margin:0 0 4px 0;font-size:14px;${s.name}">${view.customerName}</p>${
    view.customerEmail
      ? `<p style="margin:0;font-size:13px;"><a href="mailto:${view.customerEmail}" style="${s.muted}text-decoration:underline;">${view.customerEmail}</a></p>`
      : ''
  }`;
}
