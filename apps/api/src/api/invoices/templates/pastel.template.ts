import { customerLines, itemsTable, monogram, notesBlock, page, payButton, provenance, statusPill, summaryRows } from './layout';
import type { InvoiceView } from './view-model';

/** Soft pink header card with the business name as the headline. */
export function pastelTemplate(v: InvoiceView): string {
  const label = (text: string) => `<p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#374151;">${text}</p>`;
  return page({
    view: v,
    background: '#f3f4f6',
    body: `<table class="container" role="presentation" width="720" cellpadding="0" cellspacing="0" style="max-width:720px;background:#ffffff;border-radius:16px;overflow:hidden;">
<tr><td class="pad" style="padding:24px 32px 0 32px;">
  ${monogram(v, { size: 42, background: '#fce7f3', color: '#be185d', radius: 21 })}
</td></tr>
<tr><td class="pad" style="padding:20px 32px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fce7f3;border-radius:14px;"><tr><td class="pad" style="padding:24px;">
    <p style="margin:0 0 6px 0;font-size:14px;color:#9d174d;">Invoice <span style="font-weight:700;" class="break">#${v.invoiceNumber}</span></p>
    <h1 style="margin:0 0 20px 0;font-size:34px;color:#111827;">${v.issuerName}</h1>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td class="stack gap" width="50%" valign="top">
        ${label('Billed to:')}${customerLines(v, { name: 'color:#111827;', muted: 'color:#4b5563;' })}
        <p style="margin:16px 0 6px 0;font-size:13px;font-weight:700;color:#374151;">Issued on:</p>
        <p style="margin:0;font-size:14px;color:#4b5563;">${v.issuedDate}</p>
      </td>
      <td class="stack" width="50%" valign="top">
        ${label('Status:')}${statusPill(v)}
        <p style="margin:16px 0 6px 0;font-size:13px;font-weight:700;color:#374151;">Due on:</p>
        <p style="margin:0;font-size:14px;color:#4b5563;">${v.dueDate}</p>
      </td>
    </tr></table>
  </td></tr></table>
</td></tr>
<tr><td class="pad" style="padding:8px 32px;">
  ${itemsTable(v, {
    cell: 'padding:14px 8px;font-size:14px;color:#1f2937;',
    head: 'padding:10px 8px;background:#f9fafb;color:#6b7280;font-size:12px;font-weight:700;',
    border: '#f3f4f6',
    headLabels: ['Description', 'Qty', 'Unit', 'Total'],
  })}
</td></tr>
<tr><td class="pad" style="padding:20px 32px 28px 32px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td class="stack gap" width="50%" valign="top" style="padding-right:16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border-radius:12px;"><tr><td style="padding:16px;">
        <p style="margin:0 0 6px 0;font-size:16px;font-weight:700;color:#111827;">Invoice summary</p>
        ${notesBlock(v, 'color:#4b5563;') || '<p style="margin:0;font-size:13px;color:#6b7280;">Thank you!</p>'}
      </td></tr></table>
    </td>
    <td class="stack" width="50%" valign="top">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${summaryRows(v, { label: 'padding:6px 0;font-size:14px;color:#374151;', value: 'padding:6px 0;font-size:14px;color:#111827;' })}
        <tr><td style="padding:12px 0;font-size:15px;font-weight:700;color:#be185d;">${v.amountDueLabel}</td>
        <td align="right" class="num" style="padding:12px 0;font-size:22px;font-weight:800;color:#be185d;">${v.amountDue} ${v.token}</td></tr>
      </table>
      ${payButton(v, { background: '#db2777', radius: 999 })}
    </td>
  </tr></table>
</td></tr>
<tr><td class="pad" style="background:#f9fafb;padding:16px 32px;">${provenance(v, '#6b7280')}</td></tr>
</table>`,
  });
}
