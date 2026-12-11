'use client';

import { INVOICE_TEMPLATES, type InvoiceDetail, type InvoiceTemplateId } from '@easyfast-invoice/shared-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Card, SectionLabel } from '../../components/ui/Card';
import { api, errorMessage } from '../../lib/http/api';
import { invoiceKeys } from './queries';
import { TemplatePicker } from './TemplatePicker';

/** Change an issued invoice's layout. Safe: the template is not part of the on-chain hash. */
export function TemplateSwitcher({ invoice }: { invoice: InvoiceDetail }) {
  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: (templateId: InvoiceTemplateId) =>
      api.patch<InvoiceDetail>(`/invoices/${encodeURIComponent(invoice.id)}/template`, { templateId }),
    onSuccess: (updated) => {
      queryClient.setQueryData(invoiceKeys.detail(invoice.id), updated);
      const name = INVOICE_TEMPLATES.find((t) => t.id === updated.templateId)?.name ?? updated.templateId;
      toast.success(`Template set to ${name}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Card className="space-y-3">
      <div className="space-y-1">
        <SectionLabel className="px-0">Document template</SectionLabel>
        <p className="text-sm text-text-muted">
          Changes how the document looks. The on-chain record stays the same.
        </p>
      </div>
      <fieldset disabled={update.isPending} className="disabled:opacity-60">
        <TemplatePicker value={invoice.templateId} onChange={(id) => id !== invoice.templateId && update.mutate(id)} />
      </fieldset>
    </Card>
  );
}
