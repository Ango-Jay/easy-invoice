import { customerLines, itemsTable, notesBlock, page, payButton, provenance, statusPill, summaryRows } from './layout';
import type { InvoiceView } from './view-model';

/** Indigo header with a centred title and three columns: bill to, from, details. */
export function centeredTemplate(v: InvoiceView): string {
  const heading = (text: string) => `<p style="margin:0 0 10px 0;font-size:16px;font-weight:700;color:#111827;">${text}</p>`;
  const small = 'margin:0 0 4px 0;font-size:13px;color:#4b5563;';
  return page({
    view: v,
    background: '#f3f4f6',
    body: `<table class="container" role="presentation" width="720" cellpadding="0" cellspacing="0" style="max-width:720px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 10px 24px rgba(15,23,42,0.06);">
<tr><td class="pad" style="background:#e0e7ff;padding:28px;">
  <h1 style="margin:0 0 24px 0;text-align:center;font-size:44px;color:#111827;">INVOICE</h1>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td class="stack gap" width="34%" valign="top" style="padding-right:12px;">
      ${heading('Bill to:')}
      ${customerLines(v, { name: 'font-weight:700;color:#111827;', muted: 'color:#4b5563;' })}
    </td>
    <td class="stack gap" width="33%" valign="top" style="padding-right:12px;">
      ${heading('Created by:')}
      <p style="margin:0;font-size:14px;font-weight:700;color:#111827;">${v.issuerName}</p>
    </td>
    <td class="stack" width="33%" valign="top">
      ${heading('Details:')}
      <p style="${small}">No. <span class="break">${v.invoiceNumber}</span></p>
      <p style="${small}">Issued ${v.issuedDate}</p>
      <p style="${small}">Due ${v.dueDate}</p>
      <div style="margin-top:6px;">${statusPill(v)}</div>
    </td>
  </tr></table>
</td></tr>
<tr><td class="pad" style="padding:28px;">
  ${itemsTable(v, {
    cell: 'padding:14px 8px;font-size:14px;color:#1f2937;',
    head: 'padding:10px 8px;background:#c7d2fe;color:#3730a3;font-size:12px;font-weight:700;',
    border: '#e5e7eb',
  })}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;"><tr>
    <td class="stack gap" width="50%" valign="top" style="padding-right:16px;">
      <p style="margin:0 0 8px 0;font-size:16px;font-weight:700;color:#111827;">Invoice summary</p>
      ${notesBlock(v, 'color:#4b5563;', 'Notes') || '<p style="margin:0;font-size:13px;color:#6b7280;">Thank you for your business.</p>'}
    </td>
    <td class="stack" width="50%" valign="top">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${summaryRows(v, { label: 'padding:6px 0;font-size:14px;color:#374151;', value: 'padding:6px 0;font-size:14px;color:#111827;' })}
        <tr><td style="padding:12px;background:#4f46e5;color:#ffffff;font-size:14px;font-weight:700;border-radius:8px 0 0 8px;">${v.amountDueLabel}</td>
        <td align="right" class="num" style="padding:12px;background:#4f46e5;color:#ffffff;font-size:18px;font-weight:800;border-radius:0 8px 8px 0;">${v.amountDue} ${v.token}</td></tr>
      </table>
    </td>
  </tr></table>
  ${payButton(v, { background: '#4f46e5', align: 'center' })}
</td></tr>
<tr><td class="pad" style="background:#e0e7ff;padding:18px 28px;text-align:center;">${provenance(v, '#4b5563')}</td></tr>
</table>`,
  });
}
