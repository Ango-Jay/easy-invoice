import { hashInvoiceDocument } from '@easyfast-invoice/invoice-core';
import { STRANGER, ISSUER_ADDRESS, testConfigService } from '../../testing/test-config';
import { InMemoryInvoiceLedgerProvider } from '../../common/blockchain/providers/in-memory-invoice-ledger.provider';
import { ChainError, NotFoundError, ValidationError } from '../../common/errors/domain-errors';
import { InvoicesService } from './invoices.service';
import type { CreateInvoiceInput } from './invoices.types';
import { TemplatedInvoiceRenderer } from './providers/templated-invoice.renderer';
import { InMemoryInvoiceRepository } from './providers/in-memory-invoice.repository';

const baseInput: CreateInvoiceInput = {
  customerName: 'Acme Ltd',
  issuerName: 'EasyFast Studio',
  items: [
    { description: 'Design', quantity: '10', unitPrice: '50' },
    { description: 'Review call', quantity: '1.5', unitPrice: '40' },
  ],
  dueInDays: 7,
  lateFeePercent: 5,
};

function setup() {
  const repo = new InMemoryInvoiceRepository();
  const ledger = new InMemoryInvoiceLedgerProvider(ISSUER_ADDRESS);
  const service = new InvoicesService(testConfigService(), repo, ledger, new TemplatedInvoiceRenderer());
  return { repo, ledger, service };
}

describe('InvoicesService', () => {
  describe('create', () => {
    it('anchors the canonical document hash and total on-chain', async () => {
      const { service, ledger } = setup();
      const invoice = await service.create(baseInput, 'operator:test');

      expect(invoice.amounts.principal).toBe('560000000'); // 500 + 60
      expect(invoice.status).toBe('Issued');
      expect(invoice.documentHash).toBe(hashInvoiceDocument(invoice.document));
      expect(invoice.payLink).toMatch(/^http:\/\/localhost:3000\/pay\/[\w-]{32}$/);

      const onChain = await ledger.getInvoice(BigInt(invoice.chainInvoiceId));
      expect(onChain?.metadataHash).toBe(invoice.documentHash);
      expect(onChain?.lateFeeBps).toBe(500);
    });

    it('validates input before touching the chain', async () => {
      const { service, ledger } = setup();
      const spy = jest.spyOn(ledger, 'createInvoice');
      await expect(service.create({ ...baseInput, items: [] }, 'x')).rejects.toThrow(ValidationError);
      await expect(
        service.create({ ...baseInput, items: [{ description: 'x', quantity: '1', unitPrice: '1.0000001' }] }, 'x'),
      ).rejects.toThrow(/decimal places/);
      await expect(service.create({ ...baseInput, lateFeePercent: 25 }, 'x')).rejects.toThrow(/lateFeePercent/);
      await expect(service.create({ ...baseInput, payerAddress: 'nope' }, 'x')).rejects.toThrow(/payerAddress/);
      await expect(service.create({ ...baseInput, payerAddress: ISSUER_ADDRESS }, 'x')).rejects.toThrow(
        /issuing wallet/,
      );
      expect(spy).not.toHaveBeenCalled();
    });

    it('marks the record failed when the chain rejects it, and never lists it', async () => {
      const { service, ledger, repo } = setup();
      jest.spyOn(ledger, 'createInvoice').mockRejectedValueOnce(new ChainError('rpc down'));
      await expect(service.create(baseInput, 'x')).rejects.toThrow('rpc down');
      expect((await service.list({})).items).toHaveLength(0);
      const all = await repo.listAnchored({ issuerAddress: ISSUER_ADDRESS, limit: 10 });
      expect(all).toHaveLength(0);
    });
  });

  describe('list', () => {
    it('pages newest first and filters by live on-chain status', async () => {
      const { service, ledger } = setup();
      const created = [];
      for (let i = 0; i < 5; i++) created.push(await service.create(baseInput, 'x'));
      ledger.payAs(STRANGER.address, BigInt(created[1].chainInvoiceId), { kind: 'exact', amount: 1_000_000n });

      const first = await service.list({ limit: 2 });
      expect(first.items.map((i) => i.id)).toEqual([created[4].id, created[3].id]);
      expect(first.nextCursor).toBeTruthy();
      const second = await service.list({ limit: 2, cursor: first.nextCursor! });
      expect(second.items.map((i) => i.id)).toEqual([created[2].id, created[1].id]);

      const partial = await service.list({ status: 'PartiallyPaid' });
      expect(partial.items.map((i) => i.id)).toEqual([created[1].id]);
      expect(partial.nextCursor).toBeNull();
    });

    it('rejects a malformed cursor', async () => {
      const { service } = setup();
      await expect(service.list({ cursor: 'garbage' })).rejects.toThrow(ValidationError);
    });
  });

  describe('reconcile', () => {
    it('sums payment events and verifies the document hash', async () => {
      const { service, ledger } = setup();
      const invoice = await service.create(baseInput, 'x');
      const id = BigInt(invoice.chainInvoiceId);
      ledger.payAs(STRANGER.address, id, { kind: 'exact', amount: 60_000_000n });
      ledger.payAs(STRANGER.address, id, { kind: 'full', maxAmount: 600_000_000n });

      const report = await service.reconcile(invoice.invoiceNumber);
      expect(report.status).toBe('Paid');
      expect(report.payments).toHaveLength(2);
      expect(report.eventsTotal).toBe('560000000');
      expect(report.totalsMatch).toBe(true);
      expect(report.documentIntact).toBe(true);
      expect(report.selfPayments).toBe(0);
    });

    it('flags a document that no longer matches the anchored hash', async () => {
      const { service, ledger } = setup();
      const invoice = await service.create(baseInput, 'x');
      ledger.setMetadataHash(BigInt(invoice.chainInvoiceId), `0x${'ab'.repeat(32)}`);
      expect((await service.reconcile(invoice.id)).documentIntact).toBe(false);
    });
  });

  describe('late fee', () => {
    it('reports the fee once overdue', async () => {
      const { service, ledger } = setup();
      const invoice = await service.create(baseInput, 'x');
      ledger.now = () => new Date(Date.now() + 8 * 86_400_000);
      const detail = await service.get(invoice.id);
      expect(detail.status).toBe('Overdue');
      expect(detail.amounts.owedNow).toBe('588000000');
      expect(detail.amounts.maxOwed).toBe('588000000');
    });
  });

  describe('cancel and documents', () => {
    it('cancels and renders a cancelled invoice with nothing due', async () => {
      const { service } = setup();
      const invoice = await service.create({ ...baseInput, notes: '<script>alert(1)</script>' }, 'x');
      const cancelled = await service.cancel(invoice.id, 'x');
      expect(cancelled.status).toBe('Cancelled');

      const html = String((await service.renderDocument(invoice.id)).body);
      expect(html).toMatch(/nothing due/i);
      expect(html).not.toContain('class="no-print"');
      expect(html).not.toContain('<script>');
      expect(html).toContain('&lt;script&gt;');
    });
  });

  describe('templates', () => {
    it('stores the chosen template and defaults to minimal', async () => {
      const { service } = setup();
      expect((await service.create(baseInput, 'x')).templateId).toBe('minimal');
      expect((await service.create({ ...baseInput, templateId: 'noir' }, 'x')).templateId).toBe('noir');
    });

    it('rejects an unknown template', async () => {
      const { service } = setup();
      await expect(service.create({ ...baseInput, templateId: 'fancy' as never }, 'x')).rejects.toThrow(/Unknown template/);
    });

    it('switches template after issuing without touching the anchored hash', async () => {
      const { service } = setup();
      const invoice = await service.create(baseInput, 'x');
      const updated = await service.setTemplate(invoice.id, 'pastel', 'x');
      expect(updated.templateId).toBe('pastel');
      expect(updated.documentHash).toBe(invoice.documentHash);
      expect(String((await service.renderDocument(invoice.id)).body)).toContain('#fce7f3');
    });

    it('renders a one-off template override without saving it', async () => {
      const { service } = setup();
      const invoice = await service.create(baseInput, 'x');
      const html = String((await service.renderDocument(invoice.id, 'noir')).body);
      expect(html).toContain('#111111');
      expect((await service.get(invoice.id)).templateId).toBe('minimal');
    });

    it('previews an unissued invoice without storing or anchoring it', async () => {
      const { service } = setup();
      const html = String((await service.previewDocument({ ...baseInput, templateId: 'banner' })).body);
      expect(html).toContain('DRAFT');
      expect(html).toContain('not been issued');
      expect(html).not.toContain('class="no-print"');
      expect((await service.list({})).items).toHaveLength(0);
    });
  });

  describe('public access', () => {
    it('only resolves the unguessable token, never ids or numbers', async () => {
      const { service } = setup();
      const invoice = await service.create(baseInput, 'x');
      const token = invoice.payLink.split('/').pop()!;

      const pub = await service.getPublic(token);
      expect(pub.documentHash).toBe(invoice.documentHash);
      expect(pub.chain.chainId).toBe(31337);

      await expect(service.getPublic(invoice.chainInvoiceId)).rejects.toThrow(NotFoundError);
      await expect(service.getPublic(invoice.invoiceNumber)).rejects.toThrow(NotFoundError);
      await expect(service.getPublic(invoice.id)).rejects.toThrow(NotFoundError);
    });
  });
});
