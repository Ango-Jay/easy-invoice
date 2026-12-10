import type { AgentKeyRecord } from '../agent-keys.types';

export const AGENT_KEY_REPOSITORY = Symbol('AGENT_KEY_REPOSITORY');

export interface AgentKeyRepository {
  create(record: Pick<AgentKeyRecord, 'name' | 'prefix' | 'secretHash' | 'createdBy'>): Promise<AgentKeyRecord>;
  listActive(): Promise<AgentKeyRecord[]>;
  findActiveByHash(secretHash: string): Promise<AgentKeyRecord | null>;
  touch(id: string, at: Date): Promise<void>;
  /** Returns false if no active key had that id. */
  revoke(id: string, at: Date): Promise<boolean>;
}
