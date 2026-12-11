import { customerLines, itemsTable, monogram, notesBlock, page, payButton, provenance, statusPill, summaryRows } from './layout';
import type { InvoiceView } from './view-model';

/** Full-width blue banner up top, a dark footer at the bottom. */
export function bannerTemplate(v: InvoiceView): string {
  const label = (text: string) => `<p style="margin:0 0 8px 0;font-size:13px;color:#2563eb;font-weight:700;">${text}</p>`;
  return page({
    view: v,
    background: '#ffffff',
    body: `<table class="container" role="presentation" width="720" cellpadding="0" cellspacing="0" style="max-width:720px;background:#ffffff;border:1px solid #e5e7eb;">
<tr><td class="pad" style="background:#2563eb;padding:28px 32px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td class="stack gap" valign="middle">
      ${monogram(v, { size: 36, background: '#ffffff', color: '#2563eb', radius: 18 })}
      <span style="display:inline-block;vertical-align:middle;margin-left:10px;font-size:22px;font-weight:800;color:#ffffff;">${v.issuerName}</span>
    </td>
    <td class="stack center" align="right" valign="middle">
      <p style="margin:0 0 4px 0;font-size:13px;color:#bfdbfe;">Invoice number</p>
      <p style="margin:0;font-size:18px;font-weight:700;color:#ffffff;" class="break">${v.invoiceNumber}</p>
    </td>
  </tr></table>
</td></tr>
<tr><td class="pad" style="padding:28px 32px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td class="stack gap" width="40%" valign="top">${label('Invoice to:')}${customerLines(v, { name: 'font-weight:700;color:#111827;', muted: 'color:#4b5563;' })}</td>
    <td class="stack gap" width="30%" valign="top">${label('Issued by:')}<p style="margin:0;font-size:14px;font-weight:700;color:#111827;">${v.issuerName}</p></td>
    <td class="stack" width="30%" valign="top">${label('Dates:')}
      <p style="margin:0 0 4px 0;font-size:13px;color:#374151;">Issued ${v.issuedDate}</p>
      <p style="margin:0 0 8px 0;font-size:13px;color:#374151;">Due ${v.dueDate}</p>${statusPill(v)}</td>
  </tr></table>
</td></tr>
<tr><td class="pad" style="padding:0 32px;">
  ${itemsTable(v, {
    cell: 'padding:14px 10px;font-size:14px;color:#1f2937;',
    head: 'padding:12px 10px;background:#374151;color:#ffffff;font-size:12px;font-weight:700;',
    border: '#e5e7eb',
    headLabels: ['Item', 'Qty', 'Price', 'Total'],
  })}
</td></tr>
<tr><td class="pad" style="padding:24px 32px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td class="stack gap" width="50%" valign="top" style="padding-right:16px;">${notesBlock(v, 'color:#4b5563;')}</td>
    <td class="stack" width="50%" valign="top">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${summaryRows(v, { label: 'padding:6px 0;font-size:14px;color:#374151;', value: 'padding:6px 0;font-size:14px;color:#111827;' })}
        <tr><td style="padding-top:12px;border-top:2px solid #2563eb;font-size:15px;font-weight:700;color:#111827;">${v.amountDueLabel}</td>
        <td align="right" class="num" style="padding-top:12px;border-top:2px solid #2563eb;font-size:22px;font-weight:800;color:#2563eb;">${v.amountDue} ${v.token}</td></tr>
      </table>
      ${payButton(v, { background: '#2563eb', radius: 6 })}
    </td>
  </tr></table>
</td></tr>
<tr><td class="pad" style="background:#374151;padding:18px 32px;">
  <p style="margin:0 0 6px 0;font-size:14px;font-weight:700;color:#ffffff;">${v.issuerName}</p>
  ${provenance(v, '#d1d5db')}
</td></tr>
</table>`,
  });
}
