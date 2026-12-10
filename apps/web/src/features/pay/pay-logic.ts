import {
  documentMatchesHash,
  formatAmount,
  maxOwed,
  tryParseAmount,
  type InvoiceDocument,
} from '@easyfast-invoice/invoice-core';
import type { InvoiceDocumentDto } from '@easyfast-invoice/shared-types';
import type { OnChainInvoice } from '../../lib/chain/chain-reader';
import { shortAddress } from '../../lib/format';

/**
 * If the due date is this close (seconds), a full payment could land after it and pick up
 * the late fee, so approve up to the late-fee total instead of today's balance.
 */
export const LATE_FEE_GUARD_SECONDS = 3600n;

export type DocumentCheck = 'verified' | 'mismatch';

/** The line items shown must be the ones whose hash the issuer committed on-chain. */
export function checkDocument(document: InvoiceDocumentDto, onChainHash: string): DocumentCheck {
  return documentMatchesHash(document as InvoiceDocument, onChainHash) ? 'verified' : 'mismatch';
}

type PayableInvoice = Pick<
  OnChainInvoice,
  'status' | 'issuer' | 'payer' | 'amount' | 'amountPaid' | 'dueDate' | 'lateFeeBps' | 'remaining'
>;

/** Why this account cannot pay right now, or null when it can. */
export function payBlocker(invoice: PayableInvoice, account: string | null): string | null {
  if (invoice.status === 'Paid') return 'This invoice has been paid in full.';
  if (invoice.status === 'Cancelled') return 'The issuer cancelled this invoice. Nothing is due.';
  if (!account) return null;
  const from = account.toLowerCase();
  if (from === invoice.issuer.toLowerCase()) {
    return 'This wallet issued the invoice, so it cannot pay it. Switch to the paying account.';
  }
  if (invoice.payer && from !== invoice.payer.toLowerCase()) {
    return `Only ${shortAddress(invoice.payer)} can pay this invoice. Switch accounts in your wallet.`;
  }
  return null;
}

/**
 * Most a full payment may take (the `maxAmount` passed to `payInFull`, and the allowance
 * to grant). The contract charges the exact balance at execution time, never more than this.
 */
export function fullPaymentCeiling(invoice: PayableInvoice, nowSeconds: bigint): bigint {
  if (invoice.status === 'Overdue') return invoice.remaining;
  if (invoice.lateFeeBps > 0 && nowSeconds + LATE_FEE_GUARD_SECONDS >= invoice.dueDate) {
    const ceiling = maxOwed(invoice.amount, invoice.lateFeeBps) - invoice.amountPaid;
    return ceiling > invoice.remaining ? ceiling : invoice.remaining;
  }
  return invoice.remaining;
}

export type AmountValidation = { ok: true; value: bigint } | { ok: false; error: string };

export function validatePartialAmount(input: string, remaining: bigint, decimals: number): AmountValidation {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: 'Enter an amount.' };
  const value = tryParseAmount(trimmed, decimals);
  if (value === null) {
    return { ok: false, error: `Enter a number with at most ${decimals} decimal places.` };
  }
  if (value === 0n) return { ok: false, error: 'Enter an amount greater than zero.' };
  if (value > remaining) {
    return { ok: false, error: `That is more than the ${formatAmount(remaining, { decimals })} remaining.` };
  }
  return { ok: true, value };
}

export function needsApproval(allowance: bigint, spend: bigint): boolean {
  return allowance < spend;
}
