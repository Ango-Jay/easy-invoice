import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CHAIN, createChain, createChainPublicClient, PUBLIC_CLIENT } from './chain-client';
import { INVOICE_LEDGER } from './contracts/invoice-ledger';
import { TRANSACTION_SIGNER } from './contracts/transaction-signer';
import { EvmInvoiceLedgerProvider } from './providers/evm-invoice-ledger.provider';
import { LocalKeySignerProvider } from './providers/local-key-signer.provider';

/**
 * Chain adapters. To swap an implementation, bind a different provider to the
 * port token here (e.g. a KMS signer for TRANSACTION_SIGNER keyed on SIGNER_DRIVER).
 */
@Global()
@Module({
  providers: [
    { provide: CHAIN, inject: [ConfigService], useFactory: createChain },
    { provide: PUBLIC_CLIENT, inject: [CHAIN], useFactory: createChainPublicClient },
    LocalKeySignerProvider,
    {
      provide: TRANSACTION_SIGNER,
      inject: [ConfigService, LocalKeySignerProvider],
      useFactory: (config: ConfigService, localKey: LocalKeySignerProvider) => {
        const driver = config.get<string>('signer.driver');
        if (driver === 'local-key') return localKey;
        throw new Error(`Unsupported SIGNER_DRIVER "${driver}"`);
      },
    },
    EvmInvoiceLedgerProvider,
    { provide: INVOICE_LEDGER, useExisting: EvmInvoiceLedgerProvider },
  ],
  exports: [CHAIN, PUBLIC_CLIENT, TRANSACTION_SIGNER, INVOICE_LEDGER],
})
export class BlockchainModule {}
