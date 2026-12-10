/**
 * @jest-environment node
 */
import { hashInvoiceDocument } from '@easyfast-invoice/invoice-core';
import type { InvoiceDocumentDto } from '@easyfast-invoice/shared-types';
import {
  checkDocument,
  fullPaymentCeiling,
  LATE_FEE_GUARD_SECONDS,
  needsApproval,
  payBlocker,
  validatePartialAmount,
} from './pay-logic';

const ISSUER = '0x00000000000000000000000000000000000000A1';
const PAYER = '0x00000000000000000000000000000000000000B2';
const OTHER = '0x00000000000000000000000000000000000000C3';

const doc: InvoiceDocumentDto = {
  version: 1,
  invoiceNumber: 'INV-20261210-ABCDEF',
  issuerName: 'Acme',
  customerName: 'Globex',
  currency: 'tUSD8',
  items: [{ description: 'Design', quantity: '1.5', unitPrice: '100' }],
  issuedAt: '2026-12-10T00:00:00.000Z',
};

const DUE = 1_000_000n;

function invoice(overrides: Partial<Parameters<typeof payBlocker>[0]> = {}) {
  return {
    status: 'Issued' as const,
    issuer: ISSUER,
    payer: null,
    amount: 150_000_000n,
    amountPaid: 50_000_000n,
    dueDate: DUE,
    lateFeeBps: 500,
    remaining: 100_000_000n,
    ...overrides,
  };
}

describe('checkDocument', () => {
  it('verifies a document whose hash is on-chain', () => {
    expect(checkDocument(doc, hashInvoiceDocument(doc))).toBe('verified');
  });

  it('flags a document that was changed after issuing', () => {
    const hash = hashInvoiceDocument(doc);
    const tampered = { ...doc, items: [{ ...doc.items[0], unitPrice: '1000' }] };
    expect(checkDocument(tampered, hash)).toBe('mismatch');
  });
});

describe('payBlocker', () => {
  it('lets any non-issuer pay an open invoice', () => {
    expect(payBlocker(invoice(), OTHER)).toBeNull();
    expect(payBlocker(invoice(), null)).toBeNull();
  });

  it('blocks the issuer from paying their own invoice (case-insensitive)', () => {
    expect(payBlocker(invoice(), ISSUER.toLowerCase())).toMatch(/issued the invoice/);
  });

  it('enforces the payer lock', () => {
    expect(payBlocker(invoice({ payer: PAYER }), OTHER)).toMatch(/Only 0x0000…00B2/);
    expect(payBlocker(invoice({ payer: PAYER }), PAYER)).toBeNull();
  });

  it('explains settled invoices', () => {
    expect(payBlocker(invoice({ status: 'Paid' }), OTHER)).toMatch(/paid in full/);
    expect(payBlocker(invoice({ status: 'Cancelled' }), OTHER)).toMatch(/Nothing is due/);
  });
});

describe('fullPaymentCeiling', () => {
  it('is the current balance well before the due date', () => {
    expect(fullPaymentCeiling(invoice(), DUE - LATE_FEE_GUARD_SECONDS - 1n)).toBe(100_000_000n);
  });

  it('covers the late fee when the due date is close', () => {
    // 150 * 5% = 7.5 fee; 157.5 - 50 paid = 107.5
    expect(fullPaymentCeiling(invoice(), DUE - 10n)).toBe(107_500_000n);
  });

  it('uses the balance once the fee already applies', () => {
    expect(fullPaymentCeiling(invoice({ status: 'Overdue', remaining: 107_500_000n }), DUE + 10n)).toBe(107_500_000n);
  });

  it('ignores the guard when there is no late fee', () => {
    expect(fullPaymentCeiling(invoice({ lateFeeBps: 0 }), DUE - 10n)).toBe(100_000_000n);
  });
});

describe('validatePartialAmount', () => {
  it('parses a valid amount into base units', () => {
    expect(validatePartialAmount(' 12.5 ', 100_000_000n, 6)).toEqual({ ok: true, value: 12_500_000n });
  });

  it.each([
    ['', /Enter an amount/],
    ['abc', /at most 6 decimal places/],
    ['1.1234567', /at most 6 decimal places/],
    ['-1', /at most 6 decimal places/],
    ['0', /greater than zero/],
    ['100.000001', /more than the 100.00 remaining/],
  ])('rejects %p', (input, message) => {
    const result = validatePartialAmount(input, 100_000_000n, 6);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(message);
  });
});

describe('needsApproval', () => {
  it('requires approval only when the allowance is short', () => {
    expect(needsApproval(99n, 100n)).toBe(true);
    expect(needsApproval(100n, 100n)).toBe(false);
  });
});
