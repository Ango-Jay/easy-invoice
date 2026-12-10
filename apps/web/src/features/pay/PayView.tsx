'use client';

import { formatAmount, lineTotal, parseAmount } from '@easyfast-invoice/invoice-core';
import { CheckCircle2, ExternalLink, Lock, Receipt, ShieldAlert, ShieldCheck, Wallet } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Spinner } from '../../components/loading/Spinner';
import { Skeleton } from '../../components/loading/Skeleton';
import { Button } from '../../components/ui/Button';
import { Card, SectionLabel } from '../../components/ui/Card';
import { Notice } from '../../components/ui/Notice';
import { TextInput } from '../../components/form/TextInput';
import { cn } from '../../lib/cn';
import { explorerTxUrl, formatDate, formatTokens, shortAddress } from '../../lib/format';
import { ApiError } from '../../lib/http/api';
import { walletErrorMessage } from '../../lib/wallet/wallet-errors';
import { StatusBadge } from '../invoices/StatusBadge';
import { payBlocker, validatePartialAmount } from './pay-logic';
import { PayError, PHASE_LABEL, usePayInvoice } from './use-pay-invoice';

function PayShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-8 sm:py-12">
      <div className="mb-6 flex items-center gap-2 text-sm font-semibold">
        <span className="flex size-7 items-center justify-center rounded-lg bg-accent-action text-white">
          <Receipt className="size-4" aria-hidden />
        </span>
        EasyFast Invoice
      </div>
      <div className="w-full max-w-xl space-y-4">{children}</div>
    </div>
  );
}

function payErrorMessage(error: unknown): string {
  return error instanceof PayError ? error.message : walletErrorMessage(error);
}

export function PayView({ token }: { token: string }) {
  const { invoice, onChain, tokenState, documentCheck, wallet, pay, phase } = usePayInvoice(token);
  const [mode, setMode] = useState<'full' | 'partial'>('full');
  const [partial, setPartial] = useState('');
  const [partialError, setPartialError] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  if (invoice.isPending) {
    return (
      <PayShell>
        <Card className="space-y-4" aria-busy="true">
          <Skeleton width={160} height={16} />
          <Skeleton width={220} height={36} />
          <Skeleton height={120} rounded="lg" />
        </Card>
      </PayShell>
    );
  }

  if (invoice.isError) {
    const notFound = invoice.error instanceof ApiError && invoice.error.status === 404;
    return (
      <PayShell>
        <Notice tone="danger" title={notFound ? 'Pay link not found' : 'Could not load this invoice'}>
          {notFound ? 'Check that you copied the whole link, or ask the sender for a new one.' : invoice.error.message}
        </Notice>
      </PayShell>
    );
  }

  const { document: doc, chain } = invoice.data;
  const live = onChain.data;
  const decimals = chain.tokenDecimals;
  const blocker = live ? payBlocker(live, wallet.account) : null;
  const mismatch = documentCheck === 'mismatch';
  const canPay = Boolean(live && !blocker && !mismatch && live.remaining > 0n);
  const busy = pay.isPending;
  const txUrl = lastTx ? explorerTxUrl(chain.blockExplorerUrl, lastTx) : null;
  const lateFeeAhead = live && live.lateFeeBps > 0 && live.status !== 'Overdue';

  async function handleConnect() {
    setConnectError(null);
    try {
      await wallet.connect();
    } catch (error) {
      setConnectError(walletErrorMessage(error));
    }
  }

  function handlePay(event: FormEvent) {
    event.preventDefault();
    if (!live) return;
    setLastTx(null);
    if (mode === 'partial') {
      const result = validatePartialAmount(partial, live.remaining, decimals);
      if (!result.ok) {
        setPartialError(result.error);
        return;
      }
      setPartialError(null);
      pay.mutate({ kind: 'partial', amount: result.value }, { onSuccess: (hash) => { setLastTx(hash); setPartial(''); } });
    } else {
      pay.mutate({ kind: 'full' }, { onSuccess: setLastTx });
    }
  }

  return (
    <PayShell>
      <Card className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm text-text-muted">
              {doc.issuerName} → {doc.customerName}
            </p>
            <p className="text-xs text-text-muted">{doc.invoiceNumber}</p>
          </div>
          {live ? <StatusBadge status={live.status} /> : <Skeleton width={70} height={22} rounded="full" />}
        </div>

        <div>
          <p className="text-xs text-text-muted">Amount due</p>
          {live ? (
            <p className="tabular text-4xl font-semibold tracking-tight">{formatTokens(live.remaining, chain)}</p>
          ) : onChain.isError ? (
            <p className="text-sm text-status-danger">Could not read the chain: {onChain.error.message}</p>
          ) : (
            <Skeleton width={200} height={40} className="mt-1" />
          )}
          {live ? (
            <p className="mt-1 text-sm text-text-muted">
              Due {formatDate(new Date(Number(live.dueDate) * 1000))}
              {live.amountPaid > 0n ? ` · ${formatTokens(live.amountPaid, chain)} paid so far` : ''}
            </p>
          ) : null}
        </div>

        {documentCheck === 'verified' ? (
          <p className="flex items-center gap-1.5 text-xs font-medium text-status-success">
            <ShieldCheck className="size-4" aria-hidden />
            These details match the record the issuer committed on-chain.
          </p>
        ) : null}
        {mismatch ? (
          <Notice tone="danger" title="These invoice details cannot be verified">
            The line items do not match the hash recorded on-chain, so they may have been changed after the invoice was issued.
            Do not pay; contact {doc.issuerName} directly.
          </Notice>
        ) : null}

        {!mismatch ? (
          <div className="space-y-2">
            <SectionLabel className="px-0">Items</SectionLabel>
            <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
              {doc.items.map((item, index) => (
                <li key={index} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="break-words">{item.description}</p>
                    <p className="text-xs text-text-muted">
                      {item.quantity} × {formatAmount(parseAmount(item.unitPrice, decimals), { decimals })}
                    </p>
                  </div>
                  <span className="tabular shrink-0 font-medium">{formatTokens(lineTotal(item, decimals), chain)}</span>
                </li>
              ))}
            </ul>
            {doc.notes ? <p className="whitespace-pre-wrap text-sm text-text-muted">{doc.notes}</p> : null}
          </div>
        ) : null}

        {lateFeeAhead ? (
          <p className="text-xs text-text-muted">
            A {live.lateFeeBps / 100}% late fee applies if it is not paid in full by the due date.
          </p>
        ) : null}
        {live?.payer ? (
          <p className="flex items-center gap-1.5 text-xs text-text-muted">
            <Lock className="size-3.5" aria-hidden />
            Only <span className="font-mono">{shortAddress(live.payer)}</span> can pay this invoice.
          </p>
        ) : null}
      </Card>

      {lastTx ? (
        <Notice tone="success" title="Payment confirmed">
          {txUrl ? (
            <a href={txUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-accent-action hover:underline">
              View transaction <ExternalLink className="size-3" aria-hidden />
            </a>
          ) : (
            <span className="break-all font-mono text-xs">{lastTx}</span>
          )}
        </Notice>
      ) : null}

      {live && (live.status === 'Paid' || live.status === 'Cancelled') ? (
        <Notice tone={live.status === 'Paid' ? 'success' : 'info'}>{blocker}</Notice>
      ) : !mismatch && live ? (
        <Card className="space-y-4">
          {!wallet.account ? (
            <div className="space-y-3">
              <p className="text-sm text-text-muted">Connect a wallet holding {chain.tokenSymbol} on {chain.chainName} to pay.</p>
              {!wallet.available ? (
                <Notice tone="warning" title="No wallet detected">
                  Install a browser wallet such as MetaMask or Rabby, then reload this page.
                </Notice>
              ) : null}
              {connectError ? <Notice tone="danger">{connectError}</Notice> : null}
              <Button className="w-full py-3" disabled={!wallet.available} onClick={handleConnect}>
                <Wallet className="size-4" aria-hidden />
                Connect wallet
              </Button>
            </div>
          ) : (
            <form onSubmit={handlePay} className="space-y-4" noValidate>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-mono text-xs">{shortAddress(wallet.account)}</span>
                <span className="text-text-muted">
                  Balance{' '}
                  {tokenState.data ? (
                    <span className="tabular font-medium text-text-primary">{formatTokens(tokenState.data.balance, chain)}</span>
                  ) : (
                    <Spinner className="ml-1 align-middle" />
                  )}
                </span>
              </div>
              {wallet.chainId !== null && wallet.chainId !== chain.chainId ? (
                <p className="text-xs text-text-muted">Your wallet will be asked to switch to {chain.chainName}.</p>
              ) : null}

              {blocker ? (
                <Notice tone="warning">{blocker}</Notice>
              ) : (
                <>
                  <div role="radiogroup" aria-label="Payment amount" className="grid grid-cols-2 gap-2">
                    {(['full', 'partial'] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={mode === value}
                        disabled={busy}
                        onClick={() => setMode(value)}
                        className={cn(
                          'rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors',
                          mode === value
                            ? 'border-accent-action bg-accent-action/10 text-accent-action'
                            : 'border-border-subtle text-text-muted hover:bg-surface-muted',
                        )}
                      >
                        {value === 'full' ? 'Pay in full' : 'Pay part'}
                      </button>
                    ))}
                  </div>
                  {mode === 'partial' ? (
                    <TextInput
                      id="partial-amount"
                      label="Amount"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={formatAmount(live.remaining, { decimals, grouping: false })}
                      rightAdornment={chain.tokenSymbol}
                      className="pr-20"
                      value={partial}
                      disabled={busy}
                      error={partialError ?? undefined}
                      onChange={(event) => setPartial(event.target.value)}
                    />
                  ) : null}
                </>
              )}

              {pay.isError ? (
                <Notice tone="danger" title="Payment not sent">
                  {payErrorMessage(pay.error)}
                </Notice>
              ) : null}

              <Button type="submit" className="w-full py-3" busy={busy} disabled={!canPay}>
                {busy && phase !== 'idle'
                  ? PHASE_LABEL[phase]
                  : mode === 'full'
                    ? `Pay ${formatTokens(live.remaining, chain)}`
                    : 'Pay amount'}
              </Button>
              <p className="flex items-start gap-1.5 text-xs text-text-muted">
                <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                Your wallet may ask you to approve the token first, then to confirm the payment. Funds go straight to the invoice contract.
              </p>
            </form>
          )}
        </Card>
      ) : null}

      {live?.status === 'Paid' ? (
        <p className="flex items-center justify-center gap-1.5 text-sm text-status-success">
          <CheckCircle2 className="size-4" aria-hidden /> Thank you!
        </p>
      ) : null}
    </PayShell>
  );
}
