import { hashInvoiceDocument, type InvoiceDocument } from '@easyfast-invoice/invoice-core';
import { INVOICE_TEMPLATE_IDS } from '@easyfast-invoice/shared-types';
import type { InvoiceRenderState } from '../contracts/invoice-renderer';
import { buildInvoiceView, INVOICE_TEMPLATE_RENDERERS } from './index';

const doc: InvoiceDocument = {
  version: 1,
  invoiceNumber: 'INV-20261210-ABC123',
  issuerName: 'Acme <Studio> & Co',
  customerName: 'Globex "Corp"',
  customerEmail: 'ap@globex.example',
  notes: 'Line one\n<img src=x onerror=alert(1)>',
  currency: 'mUSD',
  items: [
    { description: 'Design [totalAmount]', quantity: '2', unitPrice: '150' },
    { description: 'Review', quantity: '1.5', unitPrice: '40' },
  ],
  issuedAt: '2026-12-10T09:00:00.000Z',
};

function state(overrides: Partial<InvoiceRenderState> = {}): InvoiceRenderState {
  return {
    chainInvoiceId: '7',
    status: 'Issued',
    owedNow: 360_000_000n,
    paid: 0n,
    remaining: 360_000_000n,
    dueDate: new Date('2026-12-24T09:00:00.000Z'),
    payLink: 'https://app.example/pay/tok123',
    documentHash: hashInvoiceDocument(doc),
    tokenSymbol: 'mUSD',
    tokenDecimals: 6,
    ...overrides,
  };
}

const render = (id: (typeof INVOICE_TEMPLATE_IDS)[number], s = state()) =>
  INVOICE_TEMPLATE_RENDERERS[id](buildInvoiceView(doc, s));

describe('invoice templates', () => {
  it('has a renderer for every template in the shared catalogue', () => {
    expect(Object.keys(INVOICE_TEMPLATE_RENDERERS).sort()).toEqual([...INVOICE_TEMPLATE_IDS].sort());
  });

  describe.each(INVOICE_TEMPLATE_IDS)('%s', (id) => {
    it('prints the parties, items, totals and pay link', () => {
      const html = render(id);
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('Acme &lt;Studio&gt; &amp; Co');
      expect(html).toContain('Globex &quot;Corp&quot;');
      expect(html).toContain('ap@globex.example');
      expect(html).toContain('300.00'); // 2 × 150
      expect(html).toContain('60.00'); // 1.5 × 40
      expect(html).toContain('360.00 mUSD');
      expect(html).toContain('24 Dec 2026');
      expect(html).toContain('href="https://app.example/pay/tok123"');
      expect(html).toContain(hashInvoiceDocument(doc));
    });

    it('escapes user text and never substitutes placeholders inside it', () => {
      const html = render(id);
      expect(html).not.toMatch(/<img|<script|onerror=alert\(1\)>/);
      expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
      expect(html).toContain('Line one<br>');
      expect(html).toContain('Design [totalAmount]');
    });

    it('shows the late fee and payments so far', () => {
      const html = render(id, state({ status: 'Overdue', owedNow: 378_000_000n, paid: 100_000_000n, remaining: 278_000_000n }));
      expect(html).toContain('Late fee');
      expect(html).toContain('18.00 mUSD');
      expect(html).toContain('Paid so far');
      expect(html).toContain('278.00 mUSD');
    });

    it('drops the pay button once settled', () => {
      const paid = render(id, state({ status: 'Paid', paid: 360_000_000n, remaining: 0n }));
      expect(paid).toContain('Paid in full');
      expect(paid).not.toContain('/pay/tok123');
      const cancelled = render(id, state({ status: 'Cancelled' }));
      expect(cancelled).toMatch(/nothing due/i);
      expect(cancelled).not.toContain('/pay/tok123');
    });

    it('marks previews as drafts', () => {
      const html = render(id, state({ preview: true, chainInvoiceId: null, payLink: null }));
      expect(html).toContain('DRAFT');
      expect(html).toContain('not been issued');
      expect(html).not.toContain('class="no-print"');
    });
  });
});
