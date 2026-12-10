import { describeContractError } from '@easyfast-invoice/invoice-core';
import { rpcErrorCode } from './injected-wallet.adapter';
import { WalletUnavailableError } from './wallet-adapter';

/** One place that turns wallet / RPC / contract failures into text a person can act on. */
export function walletErrorMessage(error: unknown): string {
  if (error instanceof WalletUnavailableError) return error.message;
  const code = rpcErrorCode(error);
  if (code === 4001) return 'You rejected the request in your wallet.';
  if (code === -32002) return 'Your wallet already has a pending request. Open it to continue.';
  const decoded = describeContractError(error);
  if (decoded.name !== 'Unknown') return decoded.message;
  if (error instanceof Error) {
    const short = (error as { shortMessage?: string }).shortMessage;
    return short || error.message;
  }
  return 'The wallet request failed.';
}
