import { customerLines, itemsTable, monogram, notesBlock, page, payButton, provenance, summaryRows } from './layout';
import type { InvoiceView } from './view-model';

/** Black header, grey labels, monochrome throughout. */
export function noirTemplate(v: InvoiceView): string {
  const tag = (text: string) =>
    `<span style="display:inline-block;background:#e0e0e0;color:#111111;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;padding:4px 8px;margin-bottom:10px;">${text}</span>`;
  return page({
    view: v,
    background: '#f3f4f6',
    body: `<table class="container" role="presentation" width="720" cellpadding="0" cellspacing="0" style="max-width:720px;background:#ffffff;">
<tr><td class="pad" style="background:#111111;padding:28px 32px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td valign="middle">${monogram(v, { size: 32, background: '#ffffff', color: '#111111', radius: 0 })}</td>
    <td align="right" valign="middle"><span style="font-size:32px;font-weight:800;letter-spacing:0.2em;color:#ffffff;">INVOICE</span></td>
  </tr></table>
</td></tr>
<tr><td class="pad" style="padding:28px 32px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td class="stack gap" width="34%" valign="top">${tag('Invoice to')}<br>${customerLines(v, { name: 'font-weight:700;color:#111111;', muted: 'color:#555555;' })}</td>
    <td class="stack gap" width="33%" valign="top">${tag('Issued by')}<br><p style="margin:0;font-size:14px;font-weight:700;color:#111111;">${v.issuerName}</p></td>
    <td class="stack" width="33%" valign="top">${tag('Details')}<br>
      <p style="margin:0 0 4px 0;font-size:13px;color:#111111;" class="break">${v.invoiceNumber}</p>
      <p style="margin:0 0 4px 0;font-size:13px;color:#555555;">Issued ${v.issuedDate}</p>
      <p style="margin:0 0 4px 0;font-size:13px;color:#555555;">Due ${v.dueDate}</p>
      <p style="margin:0;font-size:13px;font-weight:700;color:#111111;text-transform:uppercase;letter-spacing:0.05em;">${v.statusLabel}</p></td>
  </tr></table>
</td></tr>
<tr><td class="pad" style="padding:0 32px;">
  ${itemsTable(v, {
    cell: 'padding:14px 8px;font-size:14px;color:#111111;',
    head: 'padding:10px 8px;background:#323232;color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;',
    border: '#e0e0e0',
    headLabels: ['Item', 'Qty', 'Price', 'Total'],
  })}
</td></tr>
<tr><td class="pad" style="padding:24px 32px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td class="stack gap" width="50%" valign="top" style="padding-right:16px;">${notesBlock(v, 'color:#555555;')}</td>
    <td class="stack" width="50%" valign="top">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${summaryRows(v, { label: 'padding:6px 0;font-size:14px;color:#555555;', value: 'padding:6px 0;font-size:14px;color:#111111;' })}
        <tr><td style="padding:12px;background:#111111;color:#ffffff;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;">${v.amountDueLabel}</td>
        <td align="right" class="num" style="padding:12px;background:#111111;color:#ffffff;font-size:20px;font-weight:800;">${v.amountDue} ${v.token}</td></tr>
      </table>
      ${payButton(v, { background: '#111111', radius: 0 })}
    </td>
  </tr></table>
</td></tr>
<tr><td class="pad" style="border-top:1px solid #e0e0e0;padding:18px 32px;">${provenance(v, '#777777')}</td></tr>
</table>`,
  });
}
