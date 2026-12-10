import { formatAmount, TOKEN_DECIMALS } from '@easyfast-invoice/invoice-core';

export type TokenDisplay = { tokenSymbol: string; tokenDecimals: number };

/** Format a base-unit amount (bigint or the API's integer string) with the token symbol. */
export function formatTokens(value: bigint | string, token?: TokenDisplay, dp = 2): string {
  const decimals = token?.tokenDecimals ?? TOKEN_DECIMALS;
  const amount = formatAmount(typeof value === 'bigint' ? value : BigInt(value), { decimals, dp });
  return token ? `${amount} ${token.tokenSymbol}` : amount;
}

export function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;
}

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const DATE_TIME_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function formatDate(iso: string | Date): string {
  return DATE_FORMAT.format(typeof iso === 'string' ? new Date(iso) : iso);
}

export function formatDateTime(iso: string | Date): string {
  return DATE_TIME_FORMAT.format(typeof iso === 'string' ? new Date(iso) : iso);
}

export function explorerTxUrl(explorer: string | undefined, txHash: string): string | null {
  return explorer ? `${explorer.replace(/\/$/, '')}/tx/${txHash}` : null;
}
