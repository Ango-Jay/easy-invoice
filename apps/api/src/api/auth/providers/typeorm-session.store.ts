import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, MoreThan, Repository } from 'typeorm';
import type { SessionRecord, SessionStore } from '../contracts/session.store';
import { AuthSessionEntity } from '../entities/auth-session.entity';

@Injectable()
export class TypeOrmSessionStore implements SessionStore {
  constructor(
    @InjectRepository(AuthSessionEntity)
    private readonly sessions: Repository<AuthSessionEntity>,
  ) {}

  async create(session: SessionRecord): Promise<void> {
    await this.sessions.insert({ ...session, revokedAt: null });
    // Opportunistic cleanup of long-dead rows, as the nonce store does.
    await this.sessions.delete({ expiresAt: LessThan(new Date(Date.now() - 7 * 24 * 3600 * 1000)) });
  }

  isActive(id: string, now: Date): Promise<boolean> {
    return this.sessions.exists({ where: { id, revokedAt: IsNull(), expiresAt: MoreThan(now) } });
  }

  async revoke(id: string, now: Date): Promise<void> {
    await this.sessions.update({ id, revokedAt: IsNull() }, { revokedAt: now });
  }
}
