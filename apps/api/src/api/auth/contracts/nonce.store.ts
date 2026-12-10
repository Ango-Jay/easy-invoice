export const AUTH_NONCE_STORE = Symbol('AUTH_NONCE_STORE');

/** Port for single-use sign-in nonces. */
export interface NonceStore {
  issue(nonce: string, expiresAt: Date): Promise<void>;
  /** Atomically marks the nonce used. False if unknown, expired or already used. */
  consume(nonce: string, now: Date): Promise<boolean>;
}
