import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { AgentKeysController } from './agent-keys.controller';
import { AgentKeysService } from './agent-keys.service';
import { AGENT_KEY_REPOSITORY } from './contracts/agent-key.repository';
import { AgentKeyEntity } from './entities/agent-key.entity';
import { AgentKeyGuard } from './guards/agent-key.guard';
import { TypeOrmAgentKeyRepository } from './providers/typeorm-agent-key.repository';

@Module({
  imports: [TypeOrmModule.forFeature([AgentKeyEntity]), AuthModule],
  controllers: [AgentKeysController],
  providers: [
    TypeOrmAgentKeyRepository,
    { provide: AGENT_KEY_REPOSITORY, useExisting: TypeOrmAgentKeyRepository },
    AgentKeysService,
    AgentKeyGuard,
  ],
  exports: [AgentKeysService, AgentKeyGuard],
})
export class AgentKeysModule {}
