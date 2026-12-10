import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Account, Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { ConfigurationError } from '../../errors/domain-errors';
import type { TransactionSigner } from '../contracts/transaction-signer';

/** Signs with a private key from the API's environment. Never exposed to clients. */
@Injectable()
export class LocalKeySignerProvider implements TransactionSigner {
  private readonly account: Account;

  constructor(configService: ConfigService) {
    const key = configService.get<string>('signer.privateKey');
    if (!key) {
      throw new ConfigurationError('ISSUER_PRIVATE_KEY is required for SIGNER_DRIVER=local-key');
    }
    this.account = privateKeyToAccount(key as Hex);
  }

  getAccount(): Account {
    return this.account;
  }
}
