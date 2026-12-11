export const SESSION_STORE = Symbol('SESSION_STORE');

export type SessionRecord = { id: string; address: string; expiresAt: Date };

/**
 * Port for server-side operator sessions. Access tokens only name a session; the session
 * row decides whether the token still works, so logout revokes it immediately.
 */
export interface SessionStore {
  create(session: SessionRecord): Promise<void>;
  /** True if the session exists, has not expired and has not been revoked. */
  isActive(id: string, now: Date): Promise<boolean>;
  revoke(id: string, now: Date): Promise<void>;
}
