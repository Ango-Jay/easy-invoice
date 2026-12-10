import type { Account } from 'viem';

export const TRANSACTION_SIGNER = Symbol('TRANSACTION_SIGNER');

/**
 * Port for whatever holds the issuer key. The local-key provider reads it from env;
 * a KMS/HSM provider can return a viem custom account (`toAccount`) instead.
 */
export interface TransactionSigner {
  getAccount(): Account;
}
