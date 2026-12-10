import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { AgentKeyRecord } from '../agent-keys.types';
import type { AgentKeyRepository } from '../contracts/agent-key.repository';

@Injectable()
export class InMemoryAgentKeyRepository implements AgentKeyRepository {
  private readonly rows = new Map<string, AgentKeyRecord>();

  async create(record: Pick<AgentKeyRecord, 'name' | 'prefix' | 'secretHash' | 'createdBy'>) {
    const row: AgentKeyRecord = { ...record, id: randomUUID(), createdAt: new Date(), lastUsedAt: null, revokedAt: null };
    this.rows.set(row.id, row);
    return { ...row };
  }

  async listActive() {
    return [...this.rows.values()].filter((r) => !r.revokedAt).map((r) => ({ ...r }));
  }

  async findActiveByHash(secretHash: string) {
    return [...this.rows.values()].find((r) => r.secretHash === secretHash && !r.revokedAt) ?? null;
  }

  async touch(id: string, at: Date) {
    const row = this.rows.get(id);
    if (row) row.lastUsedAt = at;
  }

  async revoke(id: string, at: Date) {
    const row = this.rows.get(id);
    if (!row || row.revokedAt) return false;
    row.revokedAt = at;
    return true;
  }
}
