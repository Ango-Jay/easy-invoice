import type { Address, Hex } from 'viem';
import { ISSUER_ADDRESS, STRANGER, testConfigService } from '../../testing/test-config';
import { InMemoryInvoiceLedgerProvider } from '../../common/blockchain/providers/in-memory-invoice-ledger.provider';
import { ConflictError, PolicyError, ValidationError } from '../../common/errors/domain-errors';
import { PaymentRequestsService } from './payment-requests.service';
import { CapsSpendPolicyProvider } from './providers/caps-spend-policy.provider';
import { InMemoryPaymentRequestRepository } from './providers/in-memory-payment-request.repository';

const OTHER_ISSUER: Address = '0x00000000000000000000000000000000000000B2';
const HASH: Hex = `0x${'11'.repeat(32)}`;
const OPERATOR = 'operator:0xabc';

function setup() {
  const config = testConfigService(); // per-tx 100, daily 150
  const ledger = new InMemoryInvoiceLedgerProvider(ISSUER_ADDRESS);
  const repo = new InMemoryPaymentRequestRepository();
  const service = new PaymentRequestsService(config, repo, new CapsSpendPolicyProvider(config), ledger);
  const foreign = (amount: bigint, extra: { payer?: Address | null; lateFeeBps?: number } = {}) =>
    ledger
      .seedForeignInvoice(OTHER_ISSUER, {
        payer: extra.payer ?? null,
        amount,
        dueDate: new Date(Date.now() + 7 * 86_400_000),
        lateFeeBps: extra.lateFeeBps ?? 0,
        metadataHash: HASH,
      })
      .toString();
  return { ledger, repo, service, foreign };
}

describe('PaymentRequestsService', () => {
  it('creates a pending request without moving money', async () => {
    const { service, ledger, foreign } = setup();
    const id = foreign(40_000_000n);
    const paySpy = jest.spyOn(ledger, 'pay');

    const request = await service.request({ chainInvoiceId: id, amount: '25', reason: 'supplier' }, 'agent:bot');
    expect(request).toMatchObject({ status: 'pending', amount: '25000000', maxAmount: '25000000', requestedBy: 'agent:bot' });
    expect(paySpy).not.toHaveBeenCalled();
  });

  it('caps a full settlement at the worst case including the late fee', async () => {
    const { service, foreign } = setup();
    const id = foreign(80_000_000n, { lateFeeBps: 1000 });
    const request = await service.request({ chainInvoiceId: id }, 'agent:bot');
    expect(request.amount).toBeNull();
    expect(request.maxAmount).toBe('88000000');
  });

  it('refuses requests the policy could never approve', async () => {
    const { service, foreign } = setup();
    await expect(service.request({ chainInvoiceId: foreign(150_000_000n) }, 'agent:bot')).rejects.toThrow(PolicyError);
  });

  it('refuses invoices this wallet issued or cannot pay', async () => {
    const { service, ledger, foreign } = setup();
    const own = await ledger.createInvoice({
      payer: null,
      amount: 1_000_000n,
      dueDate: new Date(Date.now() + 86_400_000),
      lateFeeBps: 0,
      metadataHash: HASH,
      uri: 'x',
    });
    await expect(service.request({ chainInvoiceId: own.chainInvoiceId.toString() }, 'a')).rejects.toThrow(
      /issued the invoice/,
    );
    const locked = foreign(1_000_000n, { payer: STRANGER.address });
    await expect(service.request({ chainInvoiceId: locked }, 'a')).rejects.toThrow(ValidationError);
    await expect(service.request({ chainInvoiceId: foreign(1_000_000n), amount: '2' }, 'a')).rejects.toThrow(
      /remaining balance/,
    );
  });

  it('allows only one pending request per invoice', async () => {
    const { service, foreign } = setup();
    const id = foreign(10_000_000n);
    await service.request({ chainInvoiceId: id }, 'a');
    await expect(service.request({ chainInvoiceId: id }, 'a')).rejects.toThrow(ConflictError);
  });

  it('executes on approval and records the transaction', async () => {
    const { service, ledger, foreign } = setup();
    const id = foreign(30_000_000n);
    const request = await service.request({ chainInvoiceId: id }, 'agent:bot');

    const executed = await service.approve(request.id, OPERATOR);
    expect(executed.status).toBe('executed');
    expect(executed.txHash).toMatch(/^0x/);
    expect(executed.decidedBy).toBe(OPERATOR);
    expect((await ledger.getInvoice(BigInt(id)))?.status).toBe('Paid');
  });

  it('cannot be approved twice, even concurrently', async () => {
    const { service, ledger, foreign } = setup();
    const request = await service.request({ chainInvoiceId: foreign(30_000_000n) }, 'agent:bot');
    const paySpy = jest.spyOn(ledger, 'pay');

    const results = await Promise.allSettled([service.approve(request.id, OPERATOR), service.approve(request.id, OPERATOR)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(paySpy).toHaveBeenCalledTimes(1);
  });

  it('enforces the rolling 24h budget and returns the request to pending', async () => {
    const { service, foreign } = setup();
    const a = await service.request({ chainInvoiceId: foreign(90_000_000n) }, 'agent:bot');
    const b = await service.request({ chainInvoiceId: foreign(90_000_000n) }, 'agent:bot');

    expect((await service.approve(a.id, OPERATOR)).status).toBe('executed');
    await expect(service.approve(b.id, OPERATOR)).rejects.toThrow(/daily limit/);
    expect((await service.get(b.id)).status).toBe('pending');
    expect((await service.spendSummary()).spentLast24h).toBe('90000000');
  });

  it('records a failure when the invoice changed before approval', async () => {
    const { service, ledger, foreign } = setup();
    const id = foreign(30_000_000n);
    const request = await service.request({ chainInvoiceId: id, amount: '20' }, 'agent:bot');
    ledger.payAs(STRANGER.address, BigInt(id), { kind: 'exact', amount: 15_000_000n });

    const result = await service.approve(request.id, OPERATOR);
    expect(result.status).toBe('failed');
    expect(result.error).toMatch(/remaining balance/);
  });

  it('expires stale requests and rejects pending ones', async () => {
    const { service, repo, foreign } = setup();
    const stale = await service.request({ chainInvoiceId: foreign(1_000_000n) }, 'a');
    // Age the request past its expiry directly in the in-memory store.
    const row = (repo as unknown as { rows: Map<string, { expiresAt: Date }> }).rows.get(stale.id)!;
    row.expiresAt = new Date(0);
    await expect(service.approve(stale.id, OPERATOR)).rejects.toThrow(/expired/);

    const other = await service.request({ chainInvoiceId: foreign(1_000_000n) }, 'a');
    expect((await service.reject(other.id, OPERATOR)).status).toBe('rejected');
    await expect(service.approve(other.id, OPERATOR)).rejects.toThrow(/rejected/);
  });
});
