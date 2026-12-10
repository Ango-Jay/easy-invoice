import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, MoreThan, Repository } from 'typeorm';
import type { NonceStore } from '../contracts/nonce.store';
import { AuthNonceEntity } from '../entities/auth-nonce.entity';

@Injectable()
export class TypeOrmNonceStore implements NonceStore {
  constructor(
    @InjectRepository(AuthNonceEntity)
    private readonly nonces: Repository<AuthNonceEntity>,
  ) {}

  async issue(nonce: string, expiresAt: Date): Promise<void> {
    await this.nonces.insert({ nonce, expiresAt, consumedAt: null });
    // Opportunistic cleanup keeps the table small without a scheduler.
    await this.nonces.delete({ expiresAt: LessThan(new Date(Date.now() - 24 * 3600 * 1000)) });
  }

  async consume(nonce: string, now: Date): Promise<boolean> {
    const result = await this.nonces.update(
      { nonce, consumedAt: IsNull(), expiresAt: MoreThan(now) },
      { consumedAt: now },
    );
    return (result.affected ?? 0) === 1;
  }
}
