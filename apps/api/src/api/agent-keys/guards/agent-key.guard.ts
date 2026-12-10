import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Response } from 'express';
import { AgentKeysService } from '../agent-keys.service';
import type { AgentRequest } from '../agent-keys.types';

/** Requires `Authorization: Bearer efk_…` from an active agent key. */
@Injectable()
export class AgentKeyGuard implements CanActivate {
  constructor(private readonly agentKeys: AgentKeysService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const req = http.getRequest<AgentRequest>();
    const header = req.headers.authorization ?? '';
    const [scheme, secret] = header.split(' ');
    const agent = scheme?.toLowerCase() === 'bearer' ? await this.agentKeys.authenticate(secret) : null;
    if (!agent) {
      http.getResponse<Response>().setHeader('WWW-Authenticate', 'Bearer realm="easyfast-invoice-mcp"');
      throw new UnauthorizedException('A valid agent key is required. Create one in Settings → Connect an agent.');
    }
    req.agent = agent;
    return true;
  }
}
