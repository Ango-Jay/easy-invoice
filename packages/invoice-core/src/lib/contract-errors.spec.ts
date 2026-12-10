import {
  ContractFunctionExecutionError,
  ContractFunctionRevertedError,
  encodeErrorResult,
  UserRejectedRequestError,
} from 'viem';
import { invoiceManagerAbi } from './abi/index.js';
import { describeContractError } from './contract-errors.js';

function revert(errorName: string, args?: readonly unknown[]) {
  const data = encodeErrorResult({
    abi: invoiceManagerAbi,
    errorName: errorName as never,
    args: args as never,
  });
  const cause = new ContractFunctionRevertedError({
    abi: invoiceManagerAbi,
    data,
    functionName: 'pay',
  });
  return new ContractFunctionExecutionError(cause, {
    abi: invoiceManagerAbi,
    functionName: 'pay',
    args: [1n, 1n],
  });
}

describe('describeContractError', () => {
  it('maps custom errors to readable messages', () => {
    expect(describeContractError(revert('SelfPay'))).toMatchObject({ name: 'SelfPay' });
    expect(describeContractError(revert('NotPayer')).message).toMatch(/only be paid/);
  });

  it('includes the remaining balance for Overpay / MaxExceeded', () => {
    const decoded = describeContractError(revert('MaxExceeded', [525_000_000n]));
    expect(decoded.name).toBe('MaxExceeded');
    expect(decoded.remaining).toBe(525_000_000n);
    expect(decoded.message).toMatch(/525\.00/);
  });

  it('recognises wallet rejections', () => {
    expect(describeContractError(new UserRejectedRequestError(new Error('no'))).name).toBe('UserRejected');
    expect(describeContractError({ code: 4001 }).name).toBe('UserRejected');
  });

  it('falls back to the error message', () => {
    expect(describeContractError(new Error('boom'))).toEqual({ name: 'Unknown', message: 'boom' });
  });
});
