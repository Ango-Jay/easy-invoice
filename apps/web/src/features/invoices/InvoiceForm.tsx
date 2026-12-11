'use client';

import { invoiceTotal, TOKEN_DECIMALS } from '@easyfast-invoice/invoice-core';
import { DEFAULT_INVOICE_TEMPLATE, INVOICE_TEMPLATES, type CreateInvoiceRequest } from '@easyfast-invoice/shared-types';
import { yupResolver } from '@hookform/resolvers/yup';
import { Eye, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { TextArea } from '../../components/form/TextArea';
import { TextInput } from '../../components/form/TextInput';
import { Button } from '../../components/ui/Button';
import { Card, SectionLabel } from '../../components/ui/Card';
import { Notice } from '../../components/ui/Notice';
import { useChainConfig } from '../../lib/chain/use-chain-config';
import { formatTokens } from '../../lib/format';
import { api, errorMessage } from '../../lib/http/api';
import { ROUTES } from '../../lib/routes';
import { invoiceFormSchema, MAX_LINE_ITEMS, type InvoiceFormValues } from './invoice-form-schema';
import { DocumentPreview } from './DocumentPreview';
import { useCreateInvoice } from './queries';
import { TemplatePicker } from './TemplatePicker';

const EMPTY_ITEM = { description: '', quantity: '1', unitPrice: '' };

function liveTotal(items: InvoiceFormValues['items'] | undefined, decimals: number): bigint | null {
  try {
    return invoiceTotal(items ?? [], decimals);
  } catch {
    return null;
  }
}

function toRequest(values: InvoiceFormValues): CreateInvoiceRequest {
  return {
    issuerName: values.issuerName,
    customerName: values.customerName,
    customerEmail: values.customerEmail || undefined,
    payerAddress: values.payerAddress || undefined,
    notes: values.notes || undefined,
    templateId: values.templateId,
    dueInDays: values.dueInDays,
    lateFeePercent: values.lateFeePercent,
    items: values.items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  };
}

export function InvoiceForm() {
  const router = useRouter();
  const createInvoice = useCreateInvoice();
  const { data: chain } = useChainConfig();
  const decimals = chain?.tokenDecimals ?? TOKEN_DECIMALS;

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<InvoiceFormValues>({
    resolver: yupResolver(invoiceFormSchema),
    defaultValues: {
      issuerName: '',
      customerName: '',
      customerEmail: '',
      payerAddress: '',
      dueInDays: 14,
      lateFeePercent: 0,
      notes: '',
      templateId: DEFAULT_INVOICE_TEMPLATE,
      items: [EMPTY_ITEM],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const items = useWatch({ control, name: 'items' });
  const total = liveTotal(items, decimals);
  const templateId = useWatch({ control, name: 'templateId' });
  const [preview, setPreview] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);

  // Same validation as submit, then render server-side without issuing anything.
  const onPreview = handleSubmit(async (values) => {
    setPreviewing(true);
    try {
      setPreview(await api.postForText('/invoices/preview', { ...toRequest(values) }));
    } catch (error) {
      toast.error(errorMessage(error, 'Could not render the preview.'));
    } finally {
      setPreviewing(false);
    }
  });

  const onSubmit = handleSubmit((values) => {
    createInvoice.mutate(toRequest(values), {
      onSuccess: (invoice) => {
        toast.success(`Invoice ${invoice.invoiceNumber} is on-chain`);
        router.push(ROUTES.invoice(invoice.id));
      },
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <Card className="space-y-4">
        <SectionLabel>Parties</SectionLabel>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput id="issuerName" label="Your business name" error={errors.issuerName?.message} {...register('issuerName')} />
          <TextInput id="customerName" label="Customer name" error={errors.customerName?.message} {...register('customerName')} />
          <TextInput
            id="customerEmail"
            type="email"
            label="Customer email (optional)"
            error={errors.customerEmail?.message}
            {...register('customerEmail')}
          />
          <TextInput
            id="payerAddress"
            label="Payer wallet (optional)"
            placeholder="0x…"
            autoComplete="off"
            spellCheck={false}
            hint="Lock payment to one wallet. Leave empty to let anyone pay."
            error={errors.payerAddress?.message}
            {...register('payerAddress')}
          />
        </div>
      </Card>

      <Card className="space-y-4">
        <SectionLabel>Line items</SectionLabel>
        <ul className="space-y-3">
          {fields.map((field, index) => {
            const itemErrors = errors.items?.[index];
            return (
              <li key={field.id} className="grid gap-3 rounded-xl border border-border-subtle p-3 sm:grid-cols-[1fr_7rem_9rem_auto] sm:items-start">
                <TextInput
                  id={`items.${index}.description`}
                  size="sm"
                  aria-label="Description"
                  placeholder="Description"
                  error={itemErrors?.description?.message}
                  {...register(`items.${index}.description`)}
                />
                <TextInput
                  id={`items.${index}.quantity`}
                  size="sm"
                  inputMode="decimal"
                  aria-label="Quantity"
                  placeholder="Qty"
                  error={itemErrors?.quantity?.message}
                  {...register(`items.${index}.quantity`)}
                />
                <TextInput
                  id={`items.${index}.unitPrice`}
                  size="sm"
                  inputMode="decimal"
                  aria-label={`Unit price in ${chain?.tokenSymbol ?? 'tokens'}`}
                  placeholder="Unit price"
                  rightAdornment={chain?.tokenSymbol}
                  className="pr-16"
                  error={itemErrors?.unitPrice?.message}
                  {...register(`items.${index}.unitPrice`)}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove item ${index + 1}`}
                  disabled={fields.length === 1}
                  onClick={() => remove(index)}
                  className="h-10"
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
        {errors.items?.root?.message ?? errors.items?.message ? (
          <Notice tone="danger">{errors.items?.root?.message ?? errors.items?.message}</Notice>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="secondary" size="sm" disabled={fields.length >= MAX_LINE_ITEMS} onClick={() => append(EMPTY_ITEM)}>
            <Plus className="size-4" aria-hidden />
            Add item
          </Button>
          <p className="text-sm">
            <span className="text-text-muted">Total </span>
            <span className="tabular text-lg font-semibold">
              {total === null ? '—' : formatTokens(total, chain)}
            </span>
          </p>
        </div>
      </Card>

      <Card className="space-y-4">
        <SectionLabel>Terms</SectionLabel>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            id="dueInDays"
            type="number"
            min={1}
            max={365}
            label="Due in (days)"
            error={errors.dueInDays?.message}
            {...register('dueInDays')}
          />
          <TextInput
            id="lateFeePercent"
            type="number"
            min={0}
            step="0.01"
            label="Late fee (%)"
            hint="Added once, if the invoice is unpaid after the due date."
            error={errors.lateFeePercent?.message}
            {...register('lateFeePercent')}
          />
        </div>
        <TextArea id="notes" label="Notes (optional)" error={errors.notes?.message} {...register('notes')} />
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <SectionLabel className="px-0">Design</SectionLabel>
            <p className="text-sm text-text-muted">How the invoice document looks. You can change it later.</p>
          </div>
          <Button variant="secondary" size="sm" busy={previewing} onClick={onPreview}>
            <Eye className="size-4" aria-hidden />
            Preview
          </Button>
        </div>
        <Controller
          control={control}
          name="templateId"
          render={({ field }) => <TemplatePicker value={field.value} onChange={field.onChange} />}
        />
      </Card>

      {createInvoice.isError ? <Notice tone="danger">{errorMessage(createInvoice.error)}</Notice> : null}

      <div className="flex justify-end">
        <Button type="submit" busy={createInvoice.isPending} className="w-full sm:w-auto">
          {createInvoice.isPending ? 'Issuing on-chain…' : 'Issue invoice'}
        </Button>
      </div>
      <DocumentPreview
        html={preview}
        title={`Preview · ${INVOICE_TEMPLATES.find((t) => t.id === templateId)?.name ?? ''}`}
        onClose={() => setPreview(null)}
      />
    </form>
  );
}
