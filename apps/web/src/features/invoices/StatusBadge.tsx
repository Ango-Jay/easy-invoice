import type { InvoiceStatus } from '@easyfast-invoice/shared-types';
import { cn } from '../../lib/cn';

export const STATUS_LABEL: Record<InvoiceStatus, string> = {
  Issued: 'Issued',
  PartiallyPaid: 'Partially paid',
  Overdue: 'Overdue',
  Paid: 'Paid',
  Cancelled: 'Cancelled',
};

const STATUS_CLASS: Record<InvoiceStatus, string> = {
  Issued: 'bg-accent-action/10 text-accent-action',
  PartiallyPaid: 'bg-status-warning/15 text-status-warning',
  Overdue: 'bg-status-danger/10 text-status-danger',
  Paid: 'bg-status-success/10 text-status-success',
  Cancelled: 'bg-text-muted/15 text-text-muted',
};

export function StatusBadge({ status, className }: { status: InvoiceStatus; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium', STATUS_CLASS[status], className)}>
      {STATUS_LABEL[status]}
    </span>
  );
}
