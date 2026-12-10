'use client';

import type { ChainConfig } from '@easyfast-invoice/shared-types';
import { ExternalLink, ScanSearch } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card, SectionLabel } from '../../components/ui/Card';
import { Notice } from '../../components/ui/Notice';
import { explorerTxUrl, formatTokens, shortAddress } from '../../lib/format';
import { useReconciliation } from './queries';

export function ReconciliationPanel({ invoiceId, chain }: { invoiceId: string; chain?: ChainConfig }) {
  const [requested, setRequested] = useState(false);
  const report = useReconciliation(invoiceId, requested);

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <SectionLabel className="px-0">Reconciliation</SectionLabel>
          <p className="text-sm text-text-muted">
            Sums the payment events on-chain and checks them, and the stored document, against the contract.
          </p>
        </div>
        <Button variant="secondary" size="sm" busy={report.isFetching} onClick={() => (requested ? report.refetch() : setRequested(true))}>
          <ScanSearch className="size-4" aria-hidden />
          {requested ? 'Run again' : 'Reconcile'}
        </Button>
      </div>

      {report.isError ? <Notice tone="danger">{report.error.message}</Notice> : null}

      {report.data ? (
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <Notice tone={report.data.totalsMatch ? 'success' : 'danger'} title={report.data.totalsMatch ? 'Totals match' : 'Totals do not match'}>
              Events {formatTokens(report.data.eventsTotal, chain)} · contract {formatTokens(report.data.contractTotal, chain)}
            </Notice>
            <Notice tone={report.data.documentIntact ? 'success' : 'danger'} title={report.data.documentIntact ? 'Document intact' : 'Document changed'}>
              {report.data.documentIntact
                ? 'The stored line items hash to the value committed on-chain.'
                : 'The stored line items no longer match the on-chain hash.'}
            </Notice>
          </div>
          {report.data.selfPayments > 0 ? (
            <Notice tone="danger" title="Payments from the issuer wallet">
              {report.data.selfPayments} payment(s) came from the issuing wallet. Treat them as suspect.
            </Notice>
          ) : null}

          {report.data.payments.length === 0 ? (
            <p className="text-sm text-text-muted">No payments yet.</p>
          ) : (
            <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
              {report.data.payments.map((payment) => {
                const href = explorerTxUrl(chain?.blockExplorerUrl, payment.txHash);
                return (
                  <li key={`${payment.txHash}-${payment.blockNumber}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-mono text-xs">{shortAddress(payment.payer)}</p>
                      <p className="text-xs text-text-muted">Block {payment.blockNumber}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="tabular font-medium">{formatTokens(payment.amount, chain)}</span>
                      {href ? (
                        <a href={href} target="_blank" rel="noreferrer noopener" aria-label="View transaction" className="text-text-muted hover:text-accent-action">
                          <ExternalLink className="size-4" aria-hidden />
                        </a>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-xs text-text-muted">
            Scanned blocks {report.data.scannedFromBlock}–{report.data.scannedToBlock}.
          </p>
        </div>
      ) : null}
    </Card>
  );
}
