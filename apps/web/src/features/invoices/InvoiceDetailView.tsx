'use client';

import { lineTotal, parseAmount } from '@easyfast-invoice/invoice-core';
import { ArrowLeft, Ban, ExternalLink, FileText } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/layout/DashboardShell';
import { Skeleton } from '../../components/loading/Skeleton';
import { Button } from '../../components/ui/Button';
import { buttonClasses } from '../../components/ui/button-styles';
import { Card, SectionLabel } from '../../components/ui/Card';
import { ConfirmPrompt } from '../../components/ui/ConfirmPrompt';
import { CopyField } from '../../components/ui/CopyField';
import { Notice } from '../../components/ui/Notice';
import { useChainConfig } from '../../lib/chain/use-chain-config';
import { explorerTxUrl, formatDate, formatDateTime, formatTokens, shortAddress } from '../../lib/format';
import { errorMessage } from '../../lib/http/api';
import { ROUTES } from '../../lib/routes';
import { useCancelInvoice, useInvoice } from './queries';
import { ReconciliationPanel } from './ReconciliationPanel';
import { StatusBadge } from './StatusBadge';
import { TemplateSwitcher } from './TemplateSwitcher';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-sm">
      <dt className="text-text-muted">{label}</dt>
      <dd className="tabular text-right font-medium">{children}</dd>
    </div>
  );
}

export function InvoiceDetailView({ id }: { id: string }) {
  const invoice = useInvoice(id);
  const { data: chain } = useChainConfig();
  const cancel = useCancelInvoice(id);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const back = (
    <Link href={ROUTES.invoices} className="mb-4 inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text-primary">
      <ArrowLeft className="size-4" aria-hidden />
      Invoices
    </Link>
  );

  if (invoice.isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        {back}
        <Skeleton width={220} height={28} />
        <Skeleton height={180} rounded="lg" />
        <Skeleton height={140} rounded="lg" />
      </div>
    );
  }
  if (invoice.isError) {
    return (
      <div>
        {back}
        <Notice tone="danger">{invoice.error.message}</Notice>
      </div>
    );
  }

  const data = invoice.data;
  const { document: doc, amounts } = data;
  const decimals = chain?.tokenDecimals;
  const open = data.status !== 'Paid' && data.status !== 'Cancelled';
  const txUrl = explorerTxUrl(chain?.blockExplorerUrl, data.createTxHash);

  function handleCancel() {
    cancel.mutate(undefined, {
      onSuccess: () => {
        toast.success('Invoice cancelled');
        setConfirmCancel(false);
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  return (
    <div>
      {back}
      <PageHeader
        title={doc.customerName}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {data.invoiceNumber} <StatusBadge status={data.status} />
          </span>
        }
        action={
          <div className="flex gap-2">
            <a href={`/api/invoices/${encodeURIComponent(data.id)}/document`} target="_blank" rel="noopener" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
              <FileText className="size-4" aria-hidden />
              Document
            </a>
            {open ? (
              <Button variant="secondary" size="sm" className="text-status-danger" onClick={() => setConfirmCancel(true)}>
                <Ban className="size-4" aria-hidden />
                Cancel
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          <Card className="space-y-3">
            <SectionLabel className="px-0">Items</SectionLabel>
            <ul className="divide-y divide-border-subtle">
              {doc.items.map((item, index) => (
                <li key={index} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="break-words">{item.description}</p>
                    <p className="text-xs text-text-muted">
                      {item.quantity} × {formatTokens(parseAmount(item.unitPrice, decimals), chain)}
                    </p>
                  </div>
                  <span className="tabular shrink-0 font-medium">{formatTokens(lineTotal(item, decimals), chain)}</span>
                </li>
              ))}
            </ul>
            {doc.notes ? <p className="whitespace-pre-wrap rounded-xl bg-surface-muted p-3 text-sm text-text-muted">{doc.notes}</p> : null}
          </Card>

          <TemplateSwitcher invoice={data} />
          <ReconciliationPanel invoiceId={data.id} chain={chain} />
        </div>

        <div className="space-y-4">
          <Card>
            <dl className="divide-y divide-border-subtle">
              <Row label="Principal">{formatTokens(amounts.principal, chain)}</Row>
              <Row label="Paid">{formatTokens(amounts.paid, chain)}</Row>
              <Row label="Owed now">{formatTokens(amounts.owedNow, chain)}</Row>
              <Row label="Remaining">
                <span className="text-base">{formatTokens(amounts.remaining, chain)}</span>
              </Row>
              {data.lateFeeBps > 0 ? <Row label="If late">{formatTokens(amounts.maxOwed, chain)} ({data.lateFeeBps / 100}%)</Row> : null}
              <Row label="Due">{formatDate(data.dueDate)}</Row>
              {data.paidAt ? <Row label="Paid at">{formatDateTime(data.paidAt)}</Row> : null}
              <Row label="Payer">{data.payer ? <span className="font-mono text-xs">{shortAddress(data.payer)}</span> : 'Anyone'}</Row>
            </dl>
          </Card>

          {open ? (
            <Card>
              <CopyField label="Pay link" value={data.payLink} />
              <p className="mt-2 text-xs text-text-muted">Anyone with this link can view the invoice. Share it only with the customer.</p>
            </Card>
          ) : null}

          <Card className="space-y-2 text-xs">
            <SectionLabel className="px-0">On-chain</SectionLabel>
            <p className="text-text-muted">Invoice #{data.chainInvoiceId}</p>
            <p className="break-all font-mono text-text-muted" title="Document hash">{data.documentHash}</p>
            {txUrl ? (
              <a href={txUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-accent-action hover:underline">
                Creation transaction <ExternalLink className="size-3" aria-hidden />
              </a>
            ) : (
              <p className="break-all font-mono text-text-muted">{data.createTxHash}</p>
            )}
          </Card>
        </div>
      </div>

      <ConfirmPrompt
        isOpen={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={handleCancel}
        title="Cancel this invoice?"
        description={
          BigInt(amounts.paid) > 0n
            ? `The customer has already paid ${formatTokens(amounts.paid, chain)}. Cancelling stops further payments; refunds are not automatic.`
            : 'The pay link will stop accepting payments. This is recorded on-chain and cannot be undone.'
        }
        confirmLabel="Cancel invoice"
        cancelLabel="Keep it"
        variant="danger"
        busy={cancel.isPending}
      />
    </div>
  );
}
