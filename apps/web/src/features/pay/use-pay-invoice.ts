'use client';

import { erc20Abi, formatAmount, invoiceManagerAbi } from '@easyfast-invoice/invoice-core';
import type { PublicInvoiceResponse } from '@easyfast-invoice/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import type { Abi, Address, Hash } from 'viem';
import { ChainReader } from '../../lib/chain/chain-reader';
import { api, ApiError } from '../../lib/http/api';
import { useWallet } from '../../lib/wallet/WalletProvider';
import { checkDocument, fullPaymentCeiling, needsApproval, payBlocker } from './pay-logic';

export type PayMode = { kind: 'full' } | { kind: 'partial'; amount: bigint };
export type PayPhase = 'idle' | 'switching' | 'checking' | 'approving' | 'paying' | 'confirming';

export const PHASE_LABEL: Record<Exclude<PayPhase, 'idle'>, string> = {
  switching: 'Switching network…',
  checking: 'Checking the invoice…',
  approving: 'Approve the token spend in your wallet…',
  paying: 'Confirm the payment in your wallet…',
  confirming: 'Waiting for confirmation…',
};

export class PayError extends Error {}

export function usePublicInvoice(token: string) {
  return useQuery({
    queryKey: ['public-invoice', token],
    queryFn: () => api.get<PublicInvoiceResponse>(`/public/invoices/${encodeURIComponent(token)}`),
    retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    staleTime: Infinity,
  });
}

/** Everything the pay page needs: the document, live chain state, the wallet, and a pay action. */
export function usePayInvoice(token: string) {
  const queryClient = useQueryClient();
  const wallet = useWallet();
  const invoice = usePublicInvoice(token);
  const [phase, setPhase] = useState<PayPhase>('idle');

  const reader = useMemo(() => (invoice.data ? new ChainReader(invoice.data.chain) : null), [invoice.data]);
  const id = invoice.data ? BigInt(invoice.data.chainInvoiceId) : null;

  const onChain = useQuery({
    queryKey: ['pay', token, 'chain'],
    queryFn: () => (reader && id !== null ? reader.getInvoice(id) : Promise.reject(new Error('not ready'))),
    enabled: reader !== null && id !== null,
    refetchInterval: 15_000,
  });

  const tokenState = useQuery({
    queryKey: ['pay', token, 'token', wallet.account],
    queryFn: () => (reader && wallet.account ? reader.getTokenState(wallet.account) : Promise.reject(new Error('not ready'))),
    enabled: reader !== null && wallet.account !== null,
    refetchInterval: 15_000,
  });

  const documentCheck = invoice.data && onChain.data ? checkDocument(invoice.data.document, onChain.data.metadataHash) : null;

  const pay = useMutation({
    mutationFn: async (mode: PayMode): Promise<Hash> => {
      if (!reader || id === null || !invoice.data) throw new PayError('The invoice has not loaded yet.');
      const { adapter } = wallet;
      const account: Address = wallet.account ?? (await wallet.connect());

      setPhase('switching');
      await adapter.ensureChain(reader.chain);

      setPhase('checking');
      const [fresh, now, balances] = await Promise.all([reader.getInvoice(id), reader.getChainTime(), reader.getTokenState(account)]);
      if (checkDocument(invoice.data.document, fresh.metadataHash) !== 'verified') {
        throw new PayError('The invoice details do not match the on-chain record. Do not pay; contact the issuer.');
      }
      const blocker = payBlocker(fresh, account);
      if (blocker) throw new PayError(blocker);

      const decimals = invoice.data.chain.tokenDecimals;
      const symbol = invoice.data.chain.tokenSymbol;
      const charge = mode.kind === 'full' ? fresh.remaining : mode.amount;
      if (mode.kind === 'partial' && mode.amount > fresh.remaining) {
        throw new PayError(`Only ${formatAmount(fresh.remaining, { decimals })} ${symbol} remains. Lower the amount.`);
      }
      // Allowance must cover the worst case (a late fee landing before the tx is mined).
      const spendCap = mode.kind === 'full' ? fullPaymentCeiling(fresh, now) : mode.amount;
      if (balances.balance < charge) {
        throw new PayError(
          `Your balance is ${formatAmount(balances.balance, { decimals })} ${symbol}; this payment needs ${formatAmount(charge, { decimals })} ${symbol}.`,
        );
      }

      if (needsApproval(balances.allowance, spendCap)) {
        setPhase('approving');
        await reader.client.simulateContract({
          account,
          address: reader.token,
          abi: erc20Abi,
          functionName: 'approve',
          args: [reader.contract, spendCap],
        });
        const approveHash = await adapter.writeContract(account, reader.chain, {
          address: reader.token,
          abi: erc20Abi as Abi,
          functionName: 'approve',
          args: [reader.contract, spendCap],
        });
        setPhase('confirming');
        await reader.waitForSuccess(approveHash);
      }

      setPhase('paying');
      // Simulate first so contract errors (NotPayer, Overpay, …) surface before the wallet prompt.
      if (mode.kind === 'full') {
        await reader.client.simulateContract({ account, address: reader.contract, abi: invoiceManagerAbi, functionName: 'payInFull', args: [id, spendCap] });
      } else {
        await reader.client.simulateContract({ account, address: reader.contract, abi: invoiceManagerAbi, functionName: 'pay', args: [id, mode.amount] });
      }
      const hash = await adapter.writeContract(account, reader.chain, {
        address: reader.contract,
        abi: invoiceManagerAbi as Abi,
        functionName: mode.kind === 'full' ? 'payInFull' : 'pay',
        args: mode.kind === 'full' ? [id, spendCap] : [id, mode.amount],
      });
      setPhase('confirming');
      await reader.waitForSuccess(hash);
      return hash;
    },
    onSettled: () => {
      setPhase('idle');
      return queryClient.invalidateQueries({ queryKey: ['pay', token] });
    },
  });

  return { invoice, onChain, tokenState, documentCheck, wallet, pay, phase };
}
