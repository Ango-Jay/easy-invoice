import { Injectable } from '@nestjs/common';
import type { NonceStore } from '../contracts/nonce.store';

@Injectable()
export class InMemoryNonceStore implements NonceStore {
  private readonly nonces = new Map<string, { expiresAt: Date; consumed: boolean }>();

  async issue(nonce: string, expiresAt: Date) {
    this.nonces.set(nonce, { expiresAt, consumed: false });
  }

  async consume(nonce: string, now: Date) {
    const entry = this.nonces.get(nonce);
    if (!entry || entry.consumed || entry.expiresAt <= now) return false;
    entry.consumed = true;
    return true;
  }
}
