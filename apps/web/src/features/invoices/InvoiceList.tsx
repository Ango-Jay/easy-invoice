'use client';

import { INVOICE_STATUSES, type InvoiceStatus } from '@easyfast-invoice/shared-types';
import { ChevronRight, FileText } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Skeleton } from '../../components/loading/Skeleton';
import { Button } from '../../components/ui/Button';
import { buttonClasses } from '../../components/ui/button-styles';
import { EmptyState } from '../../components/ui/EmptyState';
import { Notice } from '../../components/ui/Notice';
import { useChainConfig } from '../../lib/chain/use-chain-config';
import { cn } from '../../lib/cn';
import { formatDate, formatTokens } from '../../lib/format';
import { ROUTES } from '../../lib/routes';
import { useInvoices } from './queries';
import { STATUS_LABEL, StatusBadge } from './StatusBadge';

export function InvoiceList() {
  const [status, setStatus] = useState<InvoiceStatus | undefined>();
  const invoices = useInvoices(status);
  const { data: chain } = useChainConfig();
  const items = invoices.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Filter by status" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {[undefined, ...INVOICE_STATUSES].map((value) => (
          <button
            key={value ?? 'all'}
            type="button"
            role="tab"
            aria-selected={status === value}
            onClick={() => setStatus(value)}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              status === value
                ? 'border-accent-action bg-accent-action text-white'
                : 'border-border-subtle text-text-muted hover:bg-surface-muted hover:text-text-primary',
            )}
          >
            {value ? STATUS_LABEL[value] : 'All'}
          </button>
        ))}
      </div>

      {invoices.isError ? <Notice tone="danger">{invoices.error.message}</Notice> : null}

      {invoices.isPending ? (
        <ul className="space-y-2" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface-card p-4">
              <div className="space-y-2">
                <Skeleton width={140} height={14} />
                <Skeleton width={90} height={12} />
              </div>
              <Skeleton width={80} height={20} rounded="full" />
            </li>
          ))}
        </ul>
      ) : items.length === 0 && !invoices.isError ? (
        <EmptyState
          Icon={FileText}
          title={status ? `No ${STATUS_LABEL[status].toLowerCase()} invoices` : 'No invoices yet'}
          description="Invoices you issue, from here or through a connected agent, show up in this list."
          action={
            <Link href={ROUTES.newInvoice} className={buttonClasses({ className: 'mt-2' })}>
              Create an invoice
            </Link>
          }
        />
      ) : (
        <ul className="space-y-2">
          {items.map((invoice) => (
            <li key={invoice.id}>
              <Link
                href={ROUTES.invoice(invoice.id)}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-sm transition-colors hover:border-accent-action/40"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate font-medium">{invoice.customerName}</p>
                  <p className="truncate text-xs text-text-muted">
                    {invoice.invoiceNumber} · due {formatDate(invoice.dueDate)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="space-y-1 text-right">
                    <p className="tabular text-sm font-semibold">{formatTokens(invoice.amounts.owedNow, chain)}</p>
                    <StatusBadge status={invoice.status} />
                  </div>
                  <ChevronRight className="size-4 text-text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {invoices.hasNextPage ? (
        <div className="flex justify-center">
          <Button variant="secondary" busy={invoices.isFetchingNextPage} onClick={() => invoices.fetchNextPage()}>
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  );
}
