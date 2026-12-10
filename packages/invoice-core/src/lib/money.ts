/** tUSD8 (and the local MockUSD) use 6 decimals. */
export const TOKEN_DECIMALS = 6;

const DECIMAL_PATTERN = /^(\d+)(?:\.(\d+))?$/;

export class InvalidAmountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidAmountError';
  }
}

/**
 * Parse a non-negative decimal string ("125.5") into integer base units.
 * Rejects more fractional digits than the token supports instead of silently truncating.
 */
export function parseAmount(value: string, decimals = TOKEN_DECIMALS): bigint {
  const match = DECIMAL_PATTERN.exec(value.trim());
  if (!match) {
    throw new InvalidAmountError(`"${value}" is not a valid amount`);
  }
  const [, whole, fraction = ''] = match;
  if (fraction.length > decimals) {
    throw new InvalidAmountError(
      `"${value}" has more than ${decimals} decimal places`,
    );
  }
  return (
    BigInt(whole) * 10n ** BigInt(decimals) +
    BigInt(fraction.padEnd(decimals, '0') || '0')
  );
}

/** Like {@link parseAmount} but returns null instead of throwing. */
export function tryParseAmount(
  value: string,
  decimals = TOKEN_DECIMALS,
): bigint | null {
  try {
    return parseAmount(value, decimals);
  } catch {
    return null;
  }
}

/** Divide and round half away from zero. */
export function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new RangeError('denominator must be positive');
  const negative = numerator < 0n;
  const abs = negative ? -numerator : numerator;
  const rounded = (abs * 2n + denominator) / (denominator * 2n);
  return negative ? -rounded : rounded;
}

export type FormatAmountOptions = {
  decimals?: number;
  /** Fraction digits to show; the value is rounded half-up, never truncated. Default 2. */
  dp?: number;
  /** Insert thousands separators. Default true. */
  grouping?: boolean;
};

/** Format integer base units for display, e.g. 1234567891n -> "1,234.57". */
export function formatAmount(
  value: bigint,
  { decimals = TOKEN_DECIMALS, dp = 2, grouping = true }: FormatAmountOptions = {},
): string {
  if (dp > decimals) dp = decimals;
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const scaled = divRoundHalfUp(abs, 10n ** BigInt(decimals - dp));
  const digits = scaled.toString().padStart(dp + 1, '0');
  const whole = digits.slice(0, digits.length - dp);
  const fraction = dp > 0 ? digits.slice(-dp) : '';
  const wholeText = grouping
    ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    : whole;
  return `${negative ? '-' : ''}${wholeText}${fraction ? `.${fraction}` : ''}`;
}

/** Exact decimal string with trailing zeros removed, suitable for form inputs. */
export function toDecimalString(
  value: bigint,
  decimals = TOKEN_DECIMALS,
): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const digits = abs.toString().padStart(decimals + 1, '0');
  const whole = digits.slice(0, digits.length - decimals);
  const fraction = digits.slice(-decimals).replace(/0+$/, '');
  return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
}
