import type { ChainConfig } from '@easyfast-invoice/shared-types';
import type { ConfigService } from '@nestjs/config';

/** Public chain details the browser needs (no secrets). */
export function buildChainConfig(configService: ConfigService): ChainConfig {
  return {
    chainId: configService.getOrThrow<number>('chain.id'),
    chainName: configService.getOrThrow<string>('chain.name'),
    rpcUrl: configService.getOrThrow<string>('chain.publicRpcUrl'),
    invoiceContract: configService.getOrThrow<string>('chain.invoiceContract'),
    tokenAddress: configService.getOrThrow<string>('chain.tokenAddress'),
    tokenSymbol: configService.getOrThrow<string>('chain.tokenSymbol'),
    tokenDecimals: configService.getOrThrow<number>('chain.tokenDecimals'),
    blockExplorerUrl: configService.get<string>('chain.blockExplorerUrl'),
  };
}
