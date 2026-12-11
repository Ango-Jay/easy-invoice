import { parseAmount } from '@easyfast-invoice/invoice-core';

const list = (value: string | undefined, fallback = '') =>
  (value ?? fallback)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

export type AppConfig = ReturnType<typeof configuration>;

export default function configuration() {
  const tokenDecimals = parseInt(process.env.TOKEN_DECIMALS ?? '6', 10);
  const rpcUrl = process.env.RPC_URL ?? '';

  return {
    port: parseInt(process.env.PORT ?? '3333', 10),
    nodeEnv: process.env.NODE_ENV ?? 'development',
    clientBaseUrl: (process.env.CLIENT_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
    corsAllowedOrigins: list(process.env.CORS_ALLOWED_ORIGINS, 'http://localhost:3000'),
    auth: {
      jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
      accessTokenTtlSeconds: parseInt(process.env.ACCESS_TOKEN_TTL_SECONDS ?? '28800', 10),
      operatorAddresses: list(process.env.OPERATOR_ADDRESSES).map((a) => a.toLowerCase()),
    },
    chain: {
      id: parseInt(process.env.CHAIN_ID ?? '44005', 10),
      name: process.env.CHAIN_NAME ?? 'Aevum Testnet',
      rpcUrl,
      publicRpcUrl: process.env.PUBLIC_RPC_URL || rpcUrl,
      blockExplorerUrl: process.env.BLOCK_EXPLORER_URL || undefined,
      invoiceContract: process.env.INVOICE_CONTRACT ?? '',
      tokenAddress: process.env.TOKEN_ADDRESS ?? '0x456569838f1d43009A91ebA4263147Afd7233483',
      tokenSymbol: process.env.TOKEN_SYMBOL ?? 'tUSD8',
      tokenDecimals,
      logScanBlockRange: parseInt(process.env.LOG_SCAN_BLOCK_RANGE ?? '1000', 10),
      txType: (process.env.TX_TYPE ?? 'eip1559') as 'eip1559' | 'legacy',
      legacyGasPriceGwei: process.env.LEGACY_GAS_PRICE_GWEI ?? '2',
    },
    signer: {
      driver: (process.env.SIGNER_DRIVER ?? 'local-key') as 'local-key',
      privateKey: process.env.ISSUER_PRIVATE_KEY,
    },
    payments: {
      maxPerTx: parseAmount(process.env.PAY_MAX_PER_TX ?? '100', tokenDecimals),
      maxPerDay: parseAmount(process.env.PAY_MAX_PER_DAY ?? '500', tokenDecimals),
      requestTtlHours: parseInt(process.env.PAYMENT_REQUEST_TTL_HOURS ?? '24', 10),
    },
  };
}
