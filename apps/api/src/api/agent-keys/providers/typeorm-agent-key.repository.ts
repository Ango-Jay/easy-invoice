import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import type { AgentKeyRecord } from '../agent-keys.types';
import type { AgentKeyRepository } from '../contracts/agent-key.repository';
import { AgentKeyEntity } from '../entities/agent-key.entity';

@Injectable()
export class TypeOrmAgentKeyRepository implements AgentKeyRepository {
  constructor(
    @InjectRepository(AgentKeyEntity)
    private readonly keys: Repository<AgentKeyEntity>,
  ) {}

  create(record: Pick<AgentKeyRecord, 'name' | 'prefix' | 'secretHash' | 'createdBy'>) {
    return this.keys.save(this.keys.create({ ...record, lastUsedAt: null, revokedAt: null }));
  }

  listActive() {
    return this.keys.find({ where: { revokedAt: IsNull() }, order: { createdAt: 'DESC' } });
  }

  findActiveByHash(secretHash: string) {
    return this.keys.findOne({ where: { secretHash, revokedAt: IsNull() } });
  }

  async touch(id: string, at: Date) {
    await this.keys.update({ id }, { lastUsedAt: at });
  }

  async revoke(id: string, at: Date) {
    const result = await this.keys.update({ id, revokedAt: IsNull() }, { revokedAt: at });
    return (result.affected ?? 0) === 1;
  }
}
