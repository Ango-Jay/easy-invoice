import { defineChain, type Chain } from 'viem';

export type InvoiceChainConfig = {
  chainId: number;
  name: string;
  rpcUrl: string;
  nativeCurrency?: { name: string; symbol: string; decimals: number };
  blockExplorerUrl?: string;
};

export const AEVUM_TESTNET_ID = 44005;

export function defineInvoiceChain(config: InvoiceChainConfig): Chain {
  return defineChain({
    id: config.chainId,
    name: config.name,
    nativeCurrency: config.nativeCurrency ?? {
      name: config.chainId === AEVUM_TESTNET_ID ? 'tQDAY' : 'Ether',
      symbol: config.chainId === AEVUM_TESTNET_ID ? 'tQDAY' : 'ETH',
      decimals: 18,
    },
    rpcUrls: { default: { http: [config.rpcUrl] } },
    ...(config.blockExplorerUrl
      ? { blockExplorers: { default: { name: 'Explorer', url: config.blockExplorerUrl } } }
      : {}),
  });
}
