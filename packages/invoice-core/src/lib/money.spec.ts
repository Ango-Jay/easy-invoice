import { formatAmount, InvalidAmountError, parseAmount, toDecimalString, tryParseAmount } from './money.js';

describe('parseAmount', () => {
  it('parses whole and fractional amounts into base units', () => {
    expect(parseAmount('0')).toBe(0n);
    expect(parseAmount('125')).toBe(125_000_000n);
    expect(parseAmount('125.5')).toBe(125_500_000n);
    expect(parseAmount('0.000001')).toBe(1n);
  });

  it('rejects malformed input and excess precision instead of truncating', () => {
    expect(() => parseAmount('abc')).toThrow(InvalidAmountError);
    expect(() => parseAmount('-1')).toThrow(InvalidAmountError);
    expect(() => parseAmount('1.0000001')).toThrow(/decimal places/);
    expect(tryParseAmount('1e5')).toBeNull();
  });
});

describe('formatAmount', () => {
  it('rounds half-up rather than truncating', () => {
    expect(formatAmount(1_005_000n)).toBe('1.01');
    expect(formatAmount(1_004_999n)).toBe('1.00');
    expect(formatAmount(999_995_000n)).toBe('1,000.00');
  });

  it('supports precision and grouping options', () => {
    expect(formatAmount(1_234_567_891n, { dp: 6 })).toBe('1,234.567891');
    expect(formatAmount(1_234_567_891n, { grouping: false })).toBe('1234.57');
    expect(formatAmount(5n, { dp: 0 })).toBe('0');
    expect(formatAmount(-1_500_000n)).toBe('-1.50');
  });
});

describe('toDecimalString', () => {
  it('round-trips with parseAmount', () => {
    for (const value of ['0', '1', '1.5', '0.000001', '123456.78']) {
      expect(toDecimalString(parseAmount(value))).toBe(value);
    }
  });
});
