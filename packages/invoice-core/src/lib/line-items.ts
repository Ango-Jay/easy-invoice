import { divRoundHalfUp, InvalidAmountError, parseAmount, TOKEN_DECIMALS } from './money.js';

/** Quantities may be fractional (e.g. 1.5 hours) up to this many decimal places. */
export const QUANTITY_DECIMALS = 4;
const QUANTITY_SCALE = 10n ** BigInt(QUANTITY_DECIMALS);

export interface LineItem {
  description: string;
  /** Decimal string, up to {@link QUANTITY_DECIMALS} places, e.g. "1.5". */
  quantity: string;
  /** Decimal string in token units, up to 6 places, e.g. "125.50". */
  unitPrice: string;
}

export function parseQuantity(quantity: string): bigint {
  const scaled = parseAmount(quantity, QUANTITY_DECIMALS);
  if (scaled === 0n) {
    throw new InvalidAmountError('Quantity must be greater than zero');
  }
  return scaled;
}

/** Line total in base units, rounded half-up to the nearest base unit. */
export function lineTotal(item: LineItem, decimals = TOKEN_DECIMALS): bigint {
  const unit = parseAmount(item.unitPrice, decimals);
  return divRoundHalfUp(unit * parseQuantity(item.quantity), QUANTITY_SCALE);
}

/** Invoice total = sum of rounded line totals, so the printed lines always add up. */
export function invoiceTotal(items: LineItem[], decimals = TOKEN_DECIMALS): bigint {
  return items.reduce((sum, item) => sum + lineTotal(item, decimals), 0n);
}
