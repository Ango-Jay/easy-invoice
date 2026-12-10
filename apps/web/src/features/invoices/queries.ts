'use client';

import type {
  CreateInvoiceRequest,
  InvoiceDetail,
  InvoiceStatus,
  InvoiceSummary,
  Paginated,
  ReconciliationReport,
} from '@easyfast-invoice/shared-types';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/http/api';

const PAGE_SIZE = 20;

export const invoiceKeys = {
  all: ['invoices'] as const,
  list: (status?: InvoiceStatus) => ['invoices', 'list', status ?? 'all'] as const,
  detail: (id: string) => ['invoices', 'detail', id] as const,
  reconciliation: (id: string) => ['invoices', 'reconciliation', id] as const,
};

export function useInvoices(status?: InvoiceStatus) {
  return useInfiniteQuery({
    queryKey: invoiceKeys.list(status),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
      if (status) params.set('status', status);
      if (pageParam) params.set('cursor', pageParam);
      return api.get<Paginated<InvoiceSummary>>(`/invoices?${params.toString()}`);
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useInvoice(id: string) {
  return useQuery({
    queryKey: invoiceKeys.detail(id),
    queryFn: () => api.get<InvoiceDetail>(`/invoices/${encodeURIComponent(id)}`),
  });
}

/** Scans chain events on demand; it is the expensive call, so it never runs by itself. */
export function useReconciliation(id: string, enabled: boolean) {
  return useQuery({
    queryKey: invoiceKeys.reconciliation(id),
    queryFn: () => api.get<ReconciliationReport>(`/invoices/${encodeURIComponent(id)}/reconciliation`),
    enabled,
    staleTime: 0,
  });
}

export function useCreateInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateInvoiceRequest) => api.post<InvoiceDetail>('/invoices', { ...body }),
    onSuccess: (invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(invoice.id), invoice);
      return queryClient.invalidateQueries({ queryKey: ['invoices', 'list'] });
    },
  });
}

export function useCancelInvoice(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<InvoiceDetail>(`/invoices/${encodeURIComponent(id)}/cancel`),
    onSuccess: (invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(id), invoice);
      return queryClient.invalidateQueries({ queryKey: ['invoices', 'list'] });
    },
  });
}
