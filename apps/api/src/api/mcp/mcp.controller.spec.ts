import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { Address, Hex } from 'viem';
import { INVOICE_LEDGER } from '../../common/blockchain/contracts/invoice-ledger';
import { InMemoryInvoiceLedgerProvider } from '../../common/blockchain/providers/in-memory-invoice-ledger.provider';
import { GlobalExceptionsFilter } from '../../common/exceptions/global-exceptions.filter';
import { ISSUER_ADDRESS, testConfigService } from '../../testing/test-config';
import { AgentKeysService } from '../agent-keys/agent-keys.service';
import { AGENT_KEY_REPOSITORY } from '../agent-keys/contracts/agent-key.repository';
import { AgentKeyGuard } from '../agent-keys/guards/agent-key.guard';
import { InMemoryAgentKeyRepository } from '../agent-keys/providers/in-memory-agent-key.repository';
import { INVOICE_RENDERER } from '../invoices/contracts/invoice-renderer';
import { INVOICE_REPOSITORY } from '../invoices/contracts/invoice.repository';
import { InvoicesService } from '../invoices/invoices.service';
import { TemplatedInvoiceRenderer } from '../invoices/providers/templated-invoice.renderer';
import { InMemoryInvoiceRepository } from '../invoices/providers/in-memory-invoice.repository';
import { PAYMENT_REQUEST_REPOSITORY } from '../payments/contracts/payment-request.repository';
import { SPEND_POLICY } from '../payments/contracts/spend-policy';
import { PaymentRequestsService } from '../payments/payment-requests.service';
import { CapsSpendPolicyProvider } from '../payments/providers/caps-spend-policy.provider';
import { InMemoryPaymentRequestRepository } from '../payments/providers/in-memory-payment-request.repository';
import { McpController } from './mcp.controller';

const ACCEPT = 'application/json, text/event-stream';

describe('MCP endpoint (POST /mcp)', () => {
  let app: INestApplication;
  let secret: string;
  let ledger: InMemoryInvoiceLedgerProvider;
  let rpcId = 0;

  const call = (body: object, auth = `Bearer ${secret}`) =>
    request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', auth)
      .set('Accept', ACCEPT)
      .send({ jsonrpc: '2.0', id: ++rpcId, ...body });

  const tool = async (name: string, args: object) => {
    const res = await call({ method: 'tools/call', params: { name, arguments: args } });
    expect(res.status).toBe(200);
    const result = res.body.result as { isError?: boolean; content: { text: string }[] };
    return { isError: result.isError ?? false, text: result.content[0].text };
  };

  beforeAll(async () => {
    ledger = new InMemoryInvoiceLedgerProvider(ISSUER_ADDRESS);
    const moduleRef = await Test.createTestingModule({
      controllers: [McpController],
      providers: [
        { provide: ConfigService, useValue: testConfigService() },
        { provide: INVOICE_LEDGER, useValue: ledger },
        { provide: INVOICE_REPOSITORY, useClass: InMemoryInvoiceRepository },
        { provide: INVOICE_RENDERER, useClass: TemplatedInvoiceRenderer },
        { provide: AGENT_KEY_REPOSITORY, useClass: InMemoryAgentKeyRepository },
        { provide: PAYMENT_REQUEST_REPOSITORY, useClass: InMemoryPaymentRequestRepository },
        { provide: SPEND_POLICY, useClass: CapsSpendPolicyProvider },
        InvoicesService,
        PaymentRequestsService,
        AgentKeysService,
        AgentKeyGuard,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new GlobalExceptionsFilter());
    await app.init();
    secret = (await app.get(AgentKeysService).create('test agent', 'operator:test')).secret;
  });

  afterAll(() => app.close());

  it('rejects requests without a valid agent key', async () => {
    const res = await call({ method: 'tools/list' }, 'Bearer efk_nope');
    expect(res.status).toBe(401);
    expect(res.headers['www-authenticate']).toContain('Bearer');
  });

  it('rejects foreign browser origins', async () => {
    const res = await request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${secret}`)
      .set('Origin', 'https://evil.example')
      .set('Accept', ACCEPT)
      .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    expect(res.status).toBe(403);
  });

  it('lists the invoice tools', async () => {
    const res = await call({ method: 'tools/list' });
    const names = (res.body.result.tools as { name: string }[]).map((t) => t.name).sort();
    expect(names).toEqual([
      'cancel_invoice',
      'create_invoice',
      'get_invoice',
      'get_payment_request',
      'list_invoices',
      'reconcile_invoice',
      'request_payment',
    ]);
  });

  it('creates, reads and reconciles an invoice', async () => {
    const created = await tool('create_invoice', {
      customerName: 'Acme Ltd',
      issuerName: 'EasyFast Studio',
      items: [{ description: 'Design', quantity: 1.5, unitPrice: '50' }],
      dueInDays: 7,
      lateFeePercent: 5,
    });
    expect(created.isError).toBe(false);
    const invoice = JSON.parse(created.text);
    expect(invoice.principal).toBe('75.00 mUSD');
    expect(invoice.payLink).toContain('/pay/');

    const got = JSON.parse((await tool('get_invoice', { invoice: invoice.invoiceNumber })).text);
    expect(got.status).toBe('Issued');

    const report = JSON.parse((await tool('reconcile_invoice', { invoice: invoice.id })).text);
    expect(report).toMatchObject({ totalsMatch: true, documentIntact: true });
  });

  it('returns domain errors as tool errors the model can act on', async () => {
    const missing = await tool('get_invoice', { invoice: 'INV-NOPE' });
    expect(missing).toEqual({ isError: true, text: 'Invoice not found' });

    const created = JSON.parse(
      (
        await tool('create_invoice', {
          customerName: 'Beta',
          issuerName: 'EasyFast',
          items: [{ description: 'x', quantity: '1', unitPrice: '1' }],
        })
      ).text,
    );
    const unconfirmed = await tool('cancel_invoice', { invoice: created.id, confirm: false });
    expect(unconfirmed.isError).toBe(true);
    expect(unconfirmed.text).toMatch(/confirm=true/);
  });

  it('only queues payments for human approval', async () => {
    const foreignId = ledger.seedForeignInvoice('0x00000000000000000000000000000000000000B2' as Address, {
      payer: null,
      amount: 10_000_000n,
      dueDate: new Date(Date.now() + 86_400_000),
      lateFeeBps: 0,
      metadataHash: `0x${'22'.repeat(32)}` as Hex,
    });
    const paySpy = jest.spyOn(ledger, 'pay');

    const result = await tool('request_payment', { chainInvoiceId: foreignId.toString(), reason: 'Hosting bill' });
    expect(result.isError).toBe(false);
    const body = JSON.parse(result.text);
    expect(body).toMatchObject({ status: 'pending', amount: 'full balance' });
    expect(body.note).toMatch(/No money has moved/);
    expect(paySpy).not.toHaveBeenCalled();

    const status = JSON.parse((await tool('get_payment_request', { id: body.id })).text);
    expect(status.status).toBe('pending');
  });
});
