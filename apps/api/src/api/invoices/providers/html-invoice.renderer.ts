import { formatAmount, lineTotal, type InvoiceDocument } from '@easyfast-invoice/invoice-core';
import { Injectable } from '@nestjs/common';
import type { InvoiceRenderer, InvoiceRenderState, RenderedInvoice } from '../contracts/invoice-renderer';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value: string) => value.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);

/** Self-contained printable HTML invoice (no external assets, no scripts). */
@Injectable()
export class HtmlInvoiceRenderer implements InvoiceRenderer {
  async render(doc: InvoiceDocument, s: InvoiceRenderState): Promise<RenderedInvoice> {
    const fmt = (v: bigint) => formatAmount(v, { decimals: s.tokenDecimals });
    const rows = doc.items
      .map(
        (it) =>
          `<tr><td>${esc(it.description)}</td><td class="n">${esc(it.quantity)}</td><td class="n">${esc(it.unitPrice)}</td><td class="n">${fmt(lineTotal(it, s.tokenDecimals))}</td></tr>`,
      )
      .join('');

    const settled = s.status === 'Paid' || s.status === 'Cancelled';
    const footer =
      s.status === 'Cancelled'
        ? `<tr class="tot"><td colspan="3" class="n">Cancelled by the issuer</td><td class="n">Nothing due</td></tr>`
        : s.status === 'Paid'
          ? `<tr class="tot"><td colspan="3" class="n">Paid in full</td><td class="n">${fmt(s.paid)} ${esc(s.tokenSymbol)}</td></tr>`
          : `<tr><td colspan="3" class="n">Paid so far</td><td class="n">${fmt(s.paid)}</td></tr>
             <tr class="tot"><td colspan="3" class="n">Amount due now</td><td class="n">${fmt(s.remaining)} ${esc(s.tokenSymbol)}</td></tr>`;

    const body = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Invoice ${esc(doc.invoiceNumber)}</title>
<style>
:root{--ink:#091525;--muted:#616161;--rule:rgb(8 91 167 / .14);--accent:#006aff}
body{font:15px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;color:var(--ink);max-width:760px;margin:40px auto;padding:0 20px}
h1{font-size:28px;margin:0;letter-spacing:-.01em}.muted{color:var(--muted)}
table{width:100%;border-collapse:collapse;margin:24px 0}th,td{padding:8px 6px;border-bottom:1px solid var(--rule);text-align:left}
th{font-size:13px;color:var(--muted);font-weight:600}
.n{text-align:right;font-variant-numeric:tabular-nums}.tot td{border:0;font-weight:700}
.badge{display:inline-block;padding:2px 10px;border-radius:999px;border:1px solid currentColor;font-size:13px;font-weight:600;color:var(--accent)}
.pay{display:inline-block;margin-top:16px;padding:10px 18px;background:var(--accent);color:#fff;border-radius:10px;text-decoration:none;font-weight:600}
small{word-break:break-all}
@media print{.pay{display:none}}
</style></head><body>
<h1>Invoice ${esc(doc.invoiceNumber)}</h1>
<p class="muted">On-chain ID ${esc(s.chainInvoiceId)} · issued ${esc(doc.issuedAt.slice(0, 10))} · due ${s.dueDate.toISOString().slice(0, 10)}</p>
<p><span class="badge">${esc(s.status.replace('PartiallyPaid', 'Partially paid'))}</span></p>
<p><strong>From</strong> ${esc(doc.issuerName)}<br><strong>To</strong> ${esc(doc.customerName)}${doc.customerEmail ? ` &lt;${esc(doc.customerEmail)}&gt;` : ''}</p>
<table><thead><tr><th>Description</th><th class="n">Qty</th><th class="n">Unit (${esc(s.tokenSymbol)})</th><th class="n">Amount</th></tr></thead>
<tbody>${rows}</tbody><tfoot>${footer}</tfoot></table>
${doc.notes ? `<p class="muted">${esc(doc.notes)}</p>` : ''}
${settled ? '' : `<a class="pay" href="${esc(s.payLink)}">Pay this invoice</a>`}
<p class="muted"><small>Document hash (anchored on-chain): ${esc(s.documentHash)}</small></p>
</body></html>`;

    return { contentType: 'text/html; charset=utf-8', body };
  }
}
