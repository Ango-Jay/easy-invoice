import { invoiceTotal, lineTotal } from './line-items.js';

describe('line items', () => {
  it('supports fractional quantities', () => {
    expect(lineTotal({ description: 'Design', quantity: '1.5', unitPrice: '50' })).toBe(75_000_000n);
  });

  it('rounds each line half-up to a base unit and sums rounded lines', () => {
    // 0.3333 * 0.000005 = 0.0000016665 -> 2 base units
    expect(lineTotal({ description: 'x', quantity: '0.3333', unitPrice: '0.000005' })).toBe(2n);
    expect(
      invoiceTotal([
        { description: 'a', quantity: '10', unitPrice: '50' },
        { description: 'b', quantity: '2.25', unitPrice: '19.99' },
      ]),
    ).toBe(500_000_000n + 44_977_500n);
  });

  it('rejects zero or over-precise quantities', () => {
    expect(() => lineTotal({ description: 'x', quantity: '0', unitPrice: '1' })).toThrow(/greater than zero/);
    expect(() => lineTotal({ description: 'x', quantity: '1.00001', unitPrice: '1' })).toThrow(/decimal places/);
  });
});
