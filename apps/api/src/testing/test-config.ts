import { ConfigService } from '@nestjs/config';
import type { Address } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

/** Well-known anvil keys: safe to embed in tests. */
export const OPERATOR_KEY = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const;
export const STRANGER_KEY = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d' as const;
export const OPERATOR = privateKeyToAccount(OPERATOR_KEY);
export const STRANGER = privateKeyToAccount(STRANGER_KEY);
export const ISSUER_ADDRESS: Address = '0x00000000000000000000000000000000000000A1';

export function testConfigValues(overrides: Record<string, unknown> = {}) {
  return {
    port: 3333,
    nodeEnv: 'test',
    clientBaseUrl: 'http://localhost:3000',
    corsAllowedOrigins: ['http://localhost:3000'],
    auth: {
      jwtAccessSecret: 'test-secret-test-secret-test-secret-123',
      accessTokenTtlSeconds: 3600,
      operatorAddresses: [OPERATOR.address.toLowerCase()],
    },
    chain: {
      id: 31337,
      name: 'Anvil',
      rpcUrl: 'http://127.0.0.1:8545',
      publicRpcUrl: 'http://127.0.0.1:8545',
      invoiceContract: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
      tokenAddress: '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
      tokenSymbol: 'mUSD',
      tokenDecimals: 6,
      logScanBlockRange: 1000,
      txType: 'eip1559',
      legacyGasPriceGwei: '2',
    },
    signer: { driver: 'local-key', privateKey: OPERATOR_KEY },
    payments: { maxPerTx: 100_000_000n, maxPerDay: 150_000_000n, requestTtlHours: 24 },
    ...overrides,
  };
}

export function testConfigService(overrides: Record<string, unknown> = {}): ConfigService {
  return new ConfigService(testConfigValues(overrides));
}
