export const SPEND_POLICY = Symbol('SPEND_POLICY');

export type SpendLimits = { perPayment: bigint; daily: bigint };

/**
 * Port for agent-payment limits. The default provider enforces fixed caps from env;
 * alternatives (per-agent budgets, allowlisted payees) can be bound instead.
 */
export interface SpendPolicy {
  limits(): SpendLimits;
  /** Throws PolicyError if a single request is too large to ever be approved. */
  assertRequestAllowed(maxAmount: bigint): void;
  /** Throws PolicyError if approving would exceed the rolling 24h budget. */
  assertApprovalAllowed(committedLast24hIncludingThis: bigint): void;
}
