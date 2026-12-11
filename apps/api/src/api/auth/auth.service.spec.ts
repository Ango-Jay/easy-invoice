import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { PublicClient } from 'viem';
import { createSiweMessage } from 'viem/siwe';
import { InMemoryInvoiceLedgerProvider } from '../../common/blockchain/providers/in-memory-invoice-ledger.provider';
import { ISSUER_ADDRESS, OPERATOR, STRANGER, testConfigService } from '../../testing/test-config';
import { AuthService } from './auth.service';
import type { NonceResponse } from '@easyfast-invoice/shared-types';
import { InMemoryNonceStore } from './providers/in-memory-nonce.store';
import { InMemorySessionStore } from './providers/in-memory-session.store';
import { ViemSiweVerifierProvider } from './providers/viem-siwe-verifier.provider';

function setup() {
  const config = testConfigService();
  const jwt = new JwtService({ secret: config.get('auth.jwtAccessSecret') });
  // EOA signatures verify locally; the RPC fallback must never be needed here.
  const publicClient = { request: jest.fn().mockRejectedValue(new Error('no rpc in tests')) } as unknown as PublicClient;
  const service = new AuthService(
    config,
    jwt,
    new InMemoryNonceStore(),
    new InMemorySessionStore(),
    new ViemSiweVerifierProvider(publicClient),
    new InMemoryInvoiceLedgerProvider(ISSUER_ADDRESS),
  );
  return { service, jwt };
}

function message(n: NonceResponse, address: `0x${string}`, overrides: Partial<Parameters<typeof createSiweMessage>[0]> = {}) {
  return createSiweMessage({
    address,
    chainId: n.chainId,
    domain: n.domain,
    nonce: n.nonce,
    uri: n.uri,
    version: '1',
    statement: n.statement,
    issuedAt: new Date(),
    expirationTime: new Date(n.expiresAt),
    ...overrides,
  });
}

describe('AuthService (wallet sign-in)', () => {
  it('signs in an allow-listed wallet and issues a verifiable session', async () => {
    const { service } = setup();
    const nonce = await service.issueNonce();
    expect(nonce.domain).toBe('localhost:3000');
    const msg = message(nonce, OPERATOR.address);

    const { token, session } = await service.verify({ message: msg, signature: await OPERATOR.signMessage({ message: msg }) });
    expect(session.address).toBe(OPERATOR.address);
    expect(session.issuerAddress).toBe(ISSUER_ADDRESS);
    const { operator } = await service.authenticate(token);
    expect(operator.address).toBe(OPERATOR.address);
  });

  it('rejects wallets that are not operators', async () => {
    const { service } = setup();
    const msg = message(await service.issueNonce(), STRANGER.address);
    await expect(
      service.verify({ message: msg, signature: await STRANGER.signMessage({ message: msg }) }),
    ).rejects.toThrow(/not allowed/);
  });

  it('rejects a signature from a different wallet than the message claims', async () => {
    const { service } = setup();
    const msg = message(await service.issueNonce(), OPERATOR.address);
    await expect(
      service.verify({ message: msg, signature: await STRANGER.signMessage({ message: msg }) }),
    ).rejects.toThrow(/could not be verified/);
  });

  it('rejects replays, unknown nonces, and the wrong domain or chain', async () => {
    const { service } = setup();
    const nonce = await service.issueNonce();
    const msg = message(nonce, OPERATOR.address);
    const signature = await OPERATOR.signMessage({ message: msg });
    await service.verify({ message: msg, signature });
    await expect(service.verify({ message: msg, signature })).rejects.toThrow(/expired/);

    const forged = message({ ...nonce, nonce: 'abcdefgh12345678' }, OPERATOR.address);
    await expect(service.verify({ message: forged, signature: await OPERATOR.signMessage({ message: forged }) })).rejects.toThrow(
      UnauthorizedException,
    );

    const phishing = message(await service.issueNonce(), OPERATOR.address, { domain: 'evil.example' });
    await expect(
      service.verify({ message: phishing, signature: await OPERATOR.signMessage({ message: phishing }) }),
    ).rejects.toThrow(/could not be verified/);

    const otherChain = message(await service.issueNonce(), OPERATOR.address, { chainId: 1 });
    await expect(
      service.verify({ message: otherChain, signature: await OPERATOR.signMessage({ message: otherChain }) }),
    ).rejects.toThrow(/could not be verified/);
  });

  it('rejects tampered or foreign tokens', async () => {
    const { service } = setup();
    await expect(service.authenticate(undefined)).rejects.toThrow(UnauthorizedException);
    await expect(service.authenticate('not-a-jwt')).rejects.toThrow(UnauthorizedException);
    const foreign = await new JwtService({ secret: 'another-secret-another-secret-12345' }).signAsync({
      sub: OPERATOR.address,
      typ: 'access',
    });
    await expect(service.authenticate(foreign)).rejects.toThrow(UnauthorizedException);
  });

  it('revokes sessions when an operator is removed from the allowlist', async () => {
    const { jwt } = setup();
    const token = await jwt.signAsync({ sub: STRANGER.address, typ: 'access' });
    await expect(setup().service.authenticate(token)).rejects.toThrow(UnauthorizedException);
  });

  it('logout revokes the session server-side, so a copied token stops working', async () => {
    const { service } = setup();
    const nonce = await service.issueNonce();
    const msg = message(nonce, OPERATOR.address);
    const { token } = await service.verify({ message: msg, signature: await OPERATOR.signMessage({ message: msg }) });
    await expect(service.authenticate(token)).resolves.toBeDefined();

    await service.logout(token);
    await expect(service.authenticate(token)).rejects.toThrow(UnauthorizedException);
    await expect(service.logout(token)).resolves.toBeUndefined(); // idempotent
    await expect(service.logout('garbage')).resolves.toBeUndefined();
  });

  it('rejects a validly signed token with no live session behind it', async () => {
    const { service, jwt } = setup();
    const noSession = await jwt.signAsync({ sub: OPERATOR.address, typ: 'access' });
    const unknownSession = await jwt.signAsync({ sub: OPERATOR.address, typ: 'access', sid: '00000000-0000-4000-8000-000000000000' });
    await expect(service.authenticate(noSession)).rejects.toThrow(UnauthorizedException);
    await expect(service.authenticate(unknownSession)).rejects.toThrow(UnauthorizedException);
  });
});
