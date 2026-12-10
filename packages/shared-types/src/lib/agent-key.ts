export interface AgentKeyDto {
  id: string;
  name: string;
  /** First characters of the key, for recognising it in the list. */
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface CreateAgentKeyRequest {
  name: string;
}

export interface CreatedAgentKey extends AgentKeyDto {
  /** Shown exactly once. */
  secret: string;
}
