import type { ExecutionContext } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import { AgentKeysService } from './agent-keys.service';
import { AgentKeyGuard } from './guards/agent-key.guard';
import { InMemoryAgentKeyRepository } from './providers/in-memory-agent-key.repository';

function context(authorization?: string) {
  const req: Record<string, unknown> = { headers: authorization ? { authorization } : {} };
  const res = { setHeader: jest.fn() };
  return {
    req,
    res,
    ctx: { switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }) } as unknown as ExecutionContext,
  };
}

describe('AgentKeysService', () => {
  it('shows the secret once and stores only a hash', async () => {
    const repo = new InMemoryAgentKeyRepository();
    const service = new AgentKeysService(repo);
    const created = await service.create('Claude Desktop', 'operator:x');

    expect(created.secret).toMatch(/^efk_[\w-]{43}$/);
    const [stored] = await repo.listActive();
    expect(stored.secretHash).not.toContain(created.secret);
    expect(JSON.stringify(await service.list())).not.toContain(created.secret);
  });

  it('authenticates active keys and stops after revocation', async () => {
    const service = new AgentKeysService(new InMemoryAgentKeyRepository());
    const created = await service.create('bot', 'operator:x');
    expect(await service.authenticate(created.secret)).toEqual({ id: created.id, name: 'bot' });
    expect(await service.authenticate('efk_wrong')).toBeNull();
    expect(await service.authenticate(undefined)).toBeNull();

    await service.revoke(created.id, 'operator:x');
    expect(await service.authenticate(created.secret)).toBeNull();
    await expect(service.revoke(created.id, 'operator:x')).rejects.toThrow(/not found/);
  });

  it('guard attaches the agent or responds 401 with WWW-Authenticate', async () => {
    const service = new AgentKeysService(new InMemoryAgentKeyRepository());
    const guard = new AgentKeyGuard(service);
    const { secret } = await service.create('bot', 'operator:x');

    const ok = context(`Bearer ${secret}`);
    await expect(guard.canActivate(ok.ctx)).resolves.toBe(true);
    expect(ok.req.agent).toMatchObject({ name: 'bot' });

    const bad = context('Bearer nope');
    await expect(guard.canActivate(bad.ctx)).rejects.toThrow(UnauthorizedException);
    expect(bad.res.setHeader).toHaveBeenCalledWith('WWW-Authenticate', expect.stringContaining('Bearer'));
  });
});
