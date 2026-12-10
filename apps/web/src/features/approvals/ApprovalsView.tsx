'use client';

import type { ChainConfig, PaymentRequestDto, PaymentRequestStatus } from '@easyfast-invoice/shared-types';
import { Bot, Check, ExternalLink, Inbox, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/layout/DashboardShell';
import { Skeleton } from '../../components/loading/Skeleton';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmPrompt } from '../../components/ui/ConfirmPrompt';
import { EmptyState } from '../../components/ui/EmptyState';
import { Notice } from '../../components/ui/Notice';
import { useChainConfig } from '../../lib/chain/use-chain-config';
import { cn } from '../../lib/cn';
import { explorerTxUrl, formatDateTime, formatTokens } from '../../lib/format';
import { errorMessage } from '../../lib/http/api';
import { useDecidePaymentRequest, usePaymentRequests, useSpendSummary } from './queries';

const STATUS_CLASS: Record<PaymentRequestStatus, string> = {
  pending: 'bg-status-warning/15 text-status-warning',
  executing: 'bg-accent-action/10 text-accent-action',
  executed: 'bg-status-success/10 text-status-success',
  rejected: 'bg-text-muted/15 text-text-muted',
  failed: 'bg-status-danger/10 text-status-danger',
  expired: 'bg-text-muted/15 text-text-muted',
};

const TABS: { value: PaymentRequestStatus | undefined; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: undefined, label: 'All' },
];

function describeAmount(request: PaymentRequestDto, chain?: ChainConfig) {
  return request.amount
    ? formatTokens(request.amount, chain)
    : `Full balance, up to ${formatTokens(request.maxAmount, chain)}`;
}

export function ApprovalsView() {
  const [tab, setTab] = useState<PaymentRequestStatus | undefined>('pending');
  const requests = usePaymentRequests(tab);
  const spend = useSpendSummary();
  const { data: chain } = useChainConfig();
  const decide = useDecidePaymentRequest();
  const [pending, setPending] = useState<{ request: PaymentRequestDto; decision: 'approve' | 'reject' } | null>(null);

  function handleDecision() {
    if (!pending) return;
    decide.mutate(
      { id: pending.request.id, decision: pending.decision },
      {
        onSuccess: (result) => {
          if (result.status === 'executed') toast.success('Payment sent');
          else if (result.status === 'rejected') toast.success('Request rejected');
          else toast.error(result.error ?? `Request is ${result.status}`);
          setPending(null);
        },
        onError: (error) => {
          toast.error(errorMessage(error));
          setPending(null);
        },
      },
    );
  }

  return (
    <div>
      <PageHeader
        title="Approvals"
        description="Agents can ask to pay invoices. Nothing moves until you approve it here."
      />

      <Card className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          ['Per payment limit', spend.data?.perPaymentLimit],
          ['Daily limit', spend.data?.dailyLimit],
          ['Spent in last 24h', spend.data?.spentLast24h],
        ].map(([label, value]) => (
          <div key={label} className="space-y-1">
            <p className="text-xs text-text-muted">{label}</p>
            {value === undefined ? <Skeleton width={90} height={20} /> : <p className="tabular text-lg font-semibold">{formatTokens(value, chain)}</p>}
          </div>
        ))}
      </Card>

      <div role="tablist" className="mb-4 flex gap-2">
        {TABS.map(({ value, label }) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              tab === value ? 'border-accent-action bg-accent-action text-white' : 'border-border-subtle text-text-muted hover:bg-surface-muted',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {requests.isError ? <Notice tone="danger">{requests.error.message}</Notice> : null}

      {requests.isPending ? (
        <div className="space-y-2" aria-busy="true">
          <Skeleton height={96} rounded="lg" />
          <Skeleton height={96} rounded="lg" />
        </div>
      ) : requests.data?.length === 0 ? (
        <EmptyState Icon={Inbox} title={tab === 'pending' ? 'Nothing waiting for you' : 'No payment requests yet'} description="When a connected agent calls request_payment, it appears here." />
      ) : (
        <ul className="space-y-3">
          {requests.data?.map((request) => {
            const txUrl = request.txHash ? explorerTxUrl(chain?.blockExplorerUrl, request.txHash) : null;
            return (
              <li key={request.id}>
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="tabular text-lg font-semibold">{describeAmount(request, chain)}</p>
                      <p className="text-sm text-text-muted">
                        Invoice #{request.chainInvoiceId} · requested {formatDateTime(request.createdAt)}
                      </p>
                    </div>
                    <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium capitalize', STATUS_CLASS[request.status])}>
                      {request.status}
                    </span>
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-text-muted">
                    <Bot className="size-3.5" aria-hidden />
                    {request.requestedBy}
                  </p>
                  {request.reason ? <p className="rounded-xl bg-surface-muted p-3 text-sm">{request.reason}</p> : null}
                  {request.error ? <Notice tone="danger">{request.error}</Notice> : null}
                  {txUrl ? (
                    <a href={txUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-xs text-accent-action hover:underline">
                      View transaction <ExternalLink className="size-3" aria-hidden />
                    </a>
                  ) : null}
                  {request.status === 'pending' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
                      <p className="text-xs text-text-muted">Expires {formatDateTime(request.expiresAt)}</p>
                      <div className="flex gap-2">
                        <Button variant="secondary" size="sm" onClick={() => setPending({ request, decision: 'reject' })}>
                          <X className="size-4" aria-hidden />
                          Reject
                        </Button>
                        <Button size="sm" onClick={() => setPending({ request, decision: 'approve' })}>
                          <Check className="size-4" aria-hidden />
                          Approve and pay
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmPrompt
        isOpen={pending !== null}
        onClose={() => setPending(null)}
        onConfirm={handleDecision}
        title={pending?.decision === 'approve' ? 'Send this payment?' : 'Reject this request?'}
        description={
          pending?.decision === 'approve' ? (
            <>
              The server wallet will pay <strong className="text-text-primary">{describeAmount(pending.request, chain)}</strong> toward invoice #
              {pending.request.chainInvoiceId}. The invoice and spending limits are checked again before sending.
            </>
          ) : (
            'The agent will see the request as rejected. No money moves.'
          )
        }
        confirmLabel={pending?.decision === 'approve' ? 'Approve and pay' : 'Reject'}
        variant={pending?.decision === 'reject' ? 'danger' : 'default'}
        busy={decide.isPending}
      />
    </div>
  );
}
