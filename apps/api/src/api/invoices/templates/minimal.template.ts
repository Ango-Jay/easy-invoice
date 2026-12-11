import { customerLines, itemsTable, notesBlock, page, payButton, provenance, statusPill, summaryRows } from './layout';
import type { InvoiceView } from './view-model';

/** The original single-column layout. */
export function minimalTemplate(v: InvoiceView): string {
  const ink = '#091525';
  const muted = 'color:#616161;';
  const rule = 'rgba(8,91,167,0.14)';
  return page({
    view: v,
    background: '#ffffff',
    body: `<table class="container" role="presentation" width="720" cellpadding="0" cellspacing="0" style="max-width:720px;color:${ink};">
<tr><td class="pad" style="padding:16px 8px;">
  <h1 style="margin:0;font-size:28px;letter-spacing:-0.01em;">Invoice ${v.invoiceNumber}</h1>
  <p style="margin:6px 0 14px 0;font-size:14px;${muted}">Issued ${v.issuedDate} · due ${v.dueDate}</p>
  ${statusPill(v)}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;">
    <tr>
      <td class="stack gap" width="50%" valign="top">
        <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;${muted}">FROM</p>
        <p style="margin:0;font-size:14px;font-weight:600;">${v.issuerName}</p>
      </td>
      <td class="stack" width="50%" valign="top">
        <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;${muted}">TO</p>
        ${customerLines(v, { name: 'font-weight:600;', muted })}
      </td>
    </tr>
  </table>
  ${itemsTable(v, { cell: 'padding:10px 6px;font-size:14px;', head: `padding:8px 6px;font-size:12px;font-weight:600;${muted}`, border: rule })}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">
    ${summaryRows(v, { label: `padding:6px;font-size:14px;${muted}`, value: 'padding:6px;font-size:14px;' })}
    <tr><td style="padding:10px 6px;font-size:15px;font-weight:700;">${v.amountDueLabel}</td><td align="right" class="num" style="padding:10px 6px;font-size:20px;font-weight:800;">${v.amountDue} ${v.token}</td></tr>
  </table>
  <div style="margin-top:16px;">${notesBlock(v, muted)}</div>
  ${payButton(v, { background: '#006aff', radius: 10, align: 'left' })}
  <div style="margin-top:28px;">${provenance(v, '#8a8f98')}</div>
</td></tr>
</table>`,
  });
}
