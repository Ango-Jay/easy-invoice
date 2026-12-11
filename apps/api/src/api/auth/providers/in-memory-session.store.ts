import { Injectable } from '@nestjs/common';
import type { SessionRecord, SessionStore } from '../contracts/session.store';

@Injectable()
export class InMemorySessionStore implements SessionStore {
  private readonly sessions = new Map<string, SessionRecord & { revokedAt: Date | null }>();

  async create(session: SessionRecord): Promise<void> {
    this.sessions.set(session.id, { ...session, revokedAt: null });
  }

  async isActive(id: string, now: Date): Promise<boolean> {
    const session = this.sessions.get(id);
    return Boolean(session && !session.revokedAt && session.expiresAt > now);
  }

  async revoke(id: string, now: Date): Promise<void> {
    const session = this.sessions.get(id);
    if (session && !session.revokedAt) session.revokedAt = now;
  }
}
