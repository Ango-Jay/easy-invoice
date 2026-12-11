import { customerLines, itemsTable, monogram, notesBlock, page, payButton, provenance, statusPill, summaryRows } from './layout';
import type { InvoiceView } from './view-model';

const pill = (text: string) =>
  `<span style="display:inline-block;background:#bfdbfe;color:#1d4ed8;font-size:12px;font-weight:700;border-radius:999px;padding:6px 12px;white-space:nowrap;">${text}</span>`;

/** Light blue header; invoice number and dates in a grey side column. */
export function sidebarTemplate(v: InvoiceView): string {
  const meta = (label: string, value: string) =>
    `<p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#1f2937;">${label}</p><p style="margin:0 0 20px 0;font-size:14px;color:#6b7280;">${value}</p>`;
  return page({
    view: v,
    background: '#f3f4f6',
    body: `<table class="container" role="presentation" width="720" cellpadding="0" cellspacing="0" style="max-width:720px;background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td class="pad" style="background:#dbeafe;padding:32px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td class="stack gap" width="60%" valign="top">
      <h1 style="margin:0 0 24px 0;font-size:44px;line-height:1;color:#1f2937;">INVOICE</h1>
      <p style="margin:0 0 10px 0;font-size:14px;font-weight:700;color:#1f2937;">Billed to</p>
      ${customerLines(v, { name: 'color:#4b5563;', muted: 'color:#4b5563;' })}
    </td>
    <td class="stack center" width="40%" valign="top" align="right">
      ${monogram(v, { size: 34, background: '#2563eb', color: '#ffffff', radius: 8 })}
      <p style="margin:10px 0 0 0;font-size:20px;font-weight:700;color:#111827;">${v.issuerName}</p>
    </td>
  </tr></table>
</td></tr>
<tr><td style="padding:0;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td class="stack pad" width="200" valign="top" style="background:#f9fafb;border-right:1px solid #e5e7eb;padding:28px;">
      <p style="margin:0 0 6px 0;font-size:12px;color:#6b7280;">Invoice #</p>
      <p style="margin:0 0 20px 0;font-size:16px;color:#374151;" class="break">${v.invoiceNumber}</p>
      ${meta('Invoice date', v.issuedDate)}
      ${meta('Due date', v.dueDate)}
      <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#1f2937;">Status</p>
      ${statusPill(v)}
    </td>
    <td class="stack pad" valign="top" style="padding:28px;">
      ${itemsTable(v, {
        cell: 'padding:16px 0;font-size:14px;color:#1f2937;',
        head: 'padding:0 0 14px 0;',
        border: '#e5e7eb',
        descriptionWeight: 700,
        headLabels: [pill('Services'), pill('Qty'), pill('Rate'), pill('Line total')],
      })}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;border-top:1px solid #e5e7eb;">
        ${summaryRows(v, { label: 'padding-top:12px;font-size:14px;color:#374151;', value: 'padding-top:12px;font-size:14px;color:#1f2937;' })}
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;background:#dbeafe;border-radius:8px;">
        <tr><td style="padding:14px 16px;font-size:15px;font-weight:700;color:#2563eb;">${v.amountDueLabel}</td>
        <td align="right" class="num" style="padding:14px 16px;font-size:22px;font-weight:800;color:#2563eb;">${v.amountDue} ${v.token}</td></tr>
      </table>
      <div style="margin-top:20px;">${notesBlock(v, 'color:#4b5563;')}</div>
      ${payButton(v, { background: '#2563eb' })}
    </td>
  </tr></table>
</td></tr>
<tr><td class="pad" style="background:#dbeafe;padding:20px 32px;">
  <p style="margin:0 0 6px 0;font-size:16px;font-weight:700;color:#111827;">${v.issuerName}</p>
  ${provenance(v, '#4b5563')}
</td></tr>
</table>`,
  });
}
