/** Mirrors `InvoiceManager.Status` (order matters: it is the on-chain enum index). */
export const ON_CHAIN_STATUSES = [
  'Issued',
  'PartiallyPaid',
  'Overdue',
  'Paid',
  'Cancelled',
] as const;

export type OnChainStatus = (typeof ON_CHAIN_STATUSES)[number];

export function statusFromIndex(index: number | bigint): OnChainStatus {
  const status = ON_CHAIN_STATUSES[Number(index)];
  if (!status) throw new RangeError(`Unknown invoice status index ${index}`);
  return status;
}

export function isSettled(status: OnChainStatus): boolean {
  return status === 'Paid' || status === 'Cancelled';
}

/** Basis points of principal; mirrors `MAX_LATE_FEE_BPS`. */
export const MAX_LATE_FEE_BPS = 2000;
const BPS_DENOMINATOR = 10_000n;

/** Total owed if the invoice goes overdue: principal + one-time late fee. */
export function maxOwed(amount: bigint, lateFeeBps: number): bigint {
  return amount + (amount * BigInt(lateFeeBps)) / BPS_DENOMINATOR;
}
