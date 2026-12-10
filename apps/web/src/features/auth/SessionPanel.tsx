'use client';

import { LogOut } from 'lucide-react';
import { ActionSection } from '../../components/ui/ActionSection';
import { Button } from '../../components/ui/Button';
import { useChainConfig } from '../../lib/chain/use-chain-config';
import { formatDateTime } from '../../lib/format';
import { useSession, useSignOut } from './use-session';

function Field({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="space-y-0.5 px-5 py-3">
      <p className="text-xs text-text-muted">{label}</p>
      <p className={mono ? 'break-all font-mono text-xs' : 'text-sm'}>{value}</p>
    </div>
  );
}

export function SessionPanel() {
  const { data: session } = useSession();
  const { data: chain } = useChainConfig();
  const signOut = useSignOut();

  return (
    <ActionSection label="Session">
      <div className="divide-y divide-border-subtle">
        {session ? (
          <>
            <Field label="Signed in as" value={session.address} mono />
            <Field label="Issuing wallet (server)" value={session.issuerAddress} mono />
            <Field label="Session expires" value={formatDateTime(session.expiresAt)} />
          </>
        ) : null}
        {chain ? (
          <>
            <Field label="Network" value={`${chain.chainName} (${chain.chainId})`} />
            <Field label="Invoice contract" value={chain.invoiceContract} mono />
          </>
        ) : null}
        <div className="px-5 py-3">
          <Button variant="secondary" size="sm" className="text-status-danger" busy={signOut.isPending} onClick={() => signOut.mutate()}>
            <LogOut className="size-4" aria-hidden />
            Sign out
          </Button>
        </div>
      </div>
    </ActionSection>
  );
}
