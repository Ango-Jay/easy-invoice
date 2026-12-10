import type { Request } from 'express';

export interface AgentKeyRecord {
  id: string;
  name: string;
  prefix: string;
  /** sha256 hex of the secret; the secret itself is never stored. */
  secretHash: string;
  createdBy: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
}

export type AuthenticatedAgent = { id: string; name: string };

export type AgentRequest = Request & { agent: AuthenticatedAgent };
