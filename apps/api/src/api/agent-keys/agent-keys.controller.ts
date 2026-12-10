import type { AgentKeyDto, CreatedAgentKey } from '@easyfast-invoice/shared-types';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AgentKeysService } from './agent-keys.service';
import { CreateAgentKeyDto } from './dto/create-agent-key.dto';

@Controller('agent-keys')
@UseGuards(JwtAuthGuard)
export class AgentKeysController {
  constructor(private readonly agentKeys: AgentKeysService) {}

  @Get()
  list(): Promise<AgentKeyDto[]> {
    return this.agentKeys.list();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateAgentKeyDto, @Req() req: AuthenticatedRequest): Promise<CreatedAgentKey> {
    return this.agentKeys.create(dto.name, `operator:${req.user.address}`);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest): Promise<void> {
    return this.agentKeys.revoke(id, `operator:${req.user.address}`);
  }
}
