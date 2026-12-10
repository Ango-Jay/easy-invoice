import { createHash, randomBytes } from 'node:crypto';
import type { AgentKeyDto, CreatedAgentKey } from '@easyfast-invoice/shared-types';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { NotFoundError } from '../../common/errors/domain-errors';
import type { AgentKeyRecord, AuthenticatedAgent } from './agent-keys.types';
import { AGENT_KEY_REPOSITORY, type AgentKeyRepository } from './contracts/agent-key.repository';

export const AGENT_KEY_PREFIX = 'efk_';
const TOUCH_INTERVAL_MS = 60_000;

const hash = (secret: string) => createHash('sha256').update(secret).digest('hex');

function toDto(record: AgentKeyRecord): AgentKeyDto {
  return {
    id: record.id,
    name: record.name,
    prefix: record.prefix,
    createdAt: record.createdAt.toISOString(),
    lastUsedAt: record.lastUsedAt?.toISOString() ?? null,
  };
}

@Injectable()
export class AgentKeysService {
  private readonly logger = new Logger(AgentKeysService.name);

  constructor(@Inject(AGENT_KEY_REPOSITORY) private readonly keys: AgentKeyRepository) {}

  async create(name: string, createdBy: string): Promise<CreatedAgentKey> {
    const secret = `${AGENT_KEY_PREFIX}${randomBytes(32).toString('base64url')}`;
    const record = await this.keys.create({
      name: name.trim(),
      prefix: secret.slice(0, 12),
      secretHash: hash(secret),
      createdBy,
    });
    this.logger.log(`Agent key "${record.name}" (${record.prefix}…) created by ${createdBy}`);
    return { ...toDto(record), secret };
  }

  async list(): Promise<AgentKeyDto[]> {
    return (await this.keys.listActive()).map(toDto);
  }

  async revoke(id: string, actor: string): Promise<void> {
    if (!(await this.keys.revoke(id, new Date()))) throw new NotFoundError('agent key');
    this.logger.log(`Agent key ${id} revoked by ${actor}`);
  }

  /** Returns the agent for a bearer secret, or null. */
  async authenticate(secret: string | undefined): Promise<AuthenticatedAgent | null> {
    if (!secret?.startsWith(AGENT_KEY_PREFIX) || secret.length > 128) return null;
    const record = await this.keys.findActiveByHash(hash(secret));
    if (!record) return null;
    const now = new Date();
    if (!record.lastUsedAt || now.getTime() - record.lastUsedAt.getTime() > TOUCH_INTERVAL_MS) {
      await this.keys.touch(record.id, now);
    }
    return { id: record.id, name: record.name };
  }
}
