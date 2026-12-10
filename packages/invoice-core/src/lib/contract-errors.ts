import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from 'viem';
import { formatAmount } from './money.js';

export type ContractErrorName =
  | 'NotFound'
  | 'NotIssuer'
  | 'NotPayer'
  | 'NotOpen'
  | 'SelfPay'
  | 'BadInput'
  | 'ZeroAmount'
  | 'Overpay'
  | 'MaxExceeded'
  | 'TransferFailed'
  | 'Reentrancy';

const MESSAGES: Record<ContractErrorName, string> = {
  NotFound: 'This invoice does not exist on-chain.',
  NotIssuer: 'Only the wallet that issued this invoice can do that.',
  NotPayer: 'This invoice can only be paid by the wallet it was issued to.',
  NotOpen: 'This invoice is already paid or cancelled.',
  SelfPay: 'The issuer cannot pay their own invoice.',
  BadInput: 'The invoice details were rejected by the contract.',
  ZeroAmount: 'Enter an amount greater than zero.',
  Overpay: 'That is more than the remaining balance.',
  MaxExceeded: 'The amount due increased (a late fee applied). Review the new total and try again.',
  TransferFailed: 'The token transfer failed. Check your balance and approval.',
  Reentrancy: 'The contract rejected a nested call.',
};

export type DecodedContractError = {
  name: ContractErrorName | 'UserRejected' | 'Unknown';
  message: string;
  /** For Overpay / MaxExceeded: the remaining balance at execution time. */
  remaining?: bigint;
};

/** Turn a viem error (or anything thrown by a wallet) into a message a person can act on. */
export function describeContractError(error: unknown): DecodedContractError {
  if (error instanceof BaseError) {
    if (error.walk((e) => e instanceof UserRejectedRequestError)) {
      return { name: 'UserRejected', message: 'You cancelled the request in your wallet.' };
    }
    const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError);
    if (reverted instanceof ContractFunctionRevertedError) {
      const name = reverted.data?.errorName as ContractErrorName | undefined;
      if (name && name in MESSAGES) {
        const remaining = reverted.data?.args?.[0];
        if (typeof remaining === 'bigint') {
          return {
            name,
            remaining,
            message: `${MESSAGES[name]} Remaining: ${formatAmount(remaining)}.`,
          };
        }
        return { name, message: MESSAGES[name] };
      }
    }
    return { name: 'Unknown', message: error.shortMessage || error.message };
  }
  const code = (error as { code?: number } | null)?.code;
  if (code === 4001) {
    return { name: 'UserRejected', message: 'You cancelled the request in your wallet.' };
  }
  return {
    name: 'Unknown',
    message: error instanceof Error ? error.message : 'Something went wrong.',
  };
}
