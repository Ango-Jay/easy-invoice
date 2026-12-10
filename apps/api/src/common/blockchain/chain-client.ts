import { defineInvoiceChain } from '@easyfast-invoice/invoice-core';
import type { ConfigService } from '@nestjs/config';
import { createPublicClient, http, type Chain, type PublicClient } from 'viem';

export const PUBLIC_CLIENT = Symbol('PUBLIC_CLIENT');
export const CHAIN = Symbol('CHAIN');

export function createChain(configService: ConfigService): Chain {
  return defineInvoiceChain({
    chainId: configService.getOrThrow<number>('chain.id'),
    name: configService.getOrThrow<string>('chain.name'),
    rpcUrl: configService.getOrThrow<string>('chain.rpcUrl'),
    blockExplorerUrl: configService.get<string>('chain.blockExplorerUrl'),
  });
}

/** JSON-RPC batching collapses concurrent reads into one HTTP request. */
export function createChainPublicClient(chain: Chain): PublicClient {
  return createPublicClient({
    chain,
    transport: http(chain.rpcUrls.default.http[0], { batch: { wait: 10 } }),
  }) as PublicClient;
}
