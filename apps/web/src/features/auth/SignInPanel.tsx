'use client';

import type { AuthSession, NonceResponse } from '@easyfast-invoice/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Wallet } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { createSiweMessage } from 'viem/siwe';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Notice } from '../../components/ui/Notice';
import { api, ApiError } from '../../lib/http/api';
import { useWallet } from '../../lib/wallet/WalletProvider';
import { walletErrorMessage } from '../../lib/wallet/wallet-errors';
import { safeNextPath, sessionQueryKey } from './use-session';

type Step = 'idle' | 'connecting' | 'signing' | 'verifying';

const STEP_LABEL: Record<Exclude<Step, 'idle'>, string> = {
  connecting: 'Connecting wallet…',
  signing: 'Confirm the message in your wallet…',
  verifying: 'Verifying…',
};

export function SignInPanel() {
  const { adapter, available, connect } = useWallet();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>('idle');
  const [error, setError] = useState<string | null>(null);

  async function handleSignIn() {
    setError(null);
    try {
      setStep('connecting');
      const address = await connect();
      const nonce = await api.get<NonceResponse>('/auth/nonce');
      const message = createSiweMessage({
        address,
        chainId: nonce.chainId,
        domain: nonce.domain,
        uri: nonce.uri,
        nonce: nonce.nonce,
        statement: nonce.statement,
        version: '1',
        issuedAt: new Date(),
        expirationTime: new Date(nonce.expiresAt),
      });

      setStep('signing');
      const signature = await adapter.signMessage(address, message);

      setStep('verifying');
      const session = await api.post<AuthSession>('/auth/verify', { message, signature });
      queryClient.setQueryData(sessionQueryKey, session);
      router.replace(safeNextPath(searchParams.get('next')));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : walletErrorMessage(err));
      setStep('idle');
    }
  }

  const busy = step !== 'idle';

  return (
    <Card className="w-full max-w-md space-y-6 p-6 sm:p-8">
      <div className="space-y-2">
        <div className="flex size-11 items-center justify-center rounded-2xl bg-accent-action/10 text-accent-action">
          <ShieldCheck className="size-6" strokeWidth={1.75} aria-hidden />
        </div>
        <h1 className="text-2xl font-semibold">Sign in to EasyFast Invoice</h1>
        <p className="text-sm text-text-muted">
          Sign a message with an operator wallet. Signing is free and does not send a transaction.
        </p>
      </div>

      {!available ? (
        <Notice tone="warning" title="No wallet detected">
          Install a browser wallet such as MetaMask or Rabby, then reload this page.
        </Notice>
      ) : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}

      <Button className="w-full py-3" busy={busy} disabled={!available} onClick={handleSignIn}>
        {busy ? STEP_LABEL[step as Exclude<Step, 'idle'>] : (
          <>
            <Wallet className="size-4" aria-hidden />
            Connect wallet and sign in
          </>
        )}
      </Button>
    </Card>
  );
}
