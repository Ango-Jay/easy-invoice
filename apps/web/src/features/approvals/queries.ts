'use client';

import type { PaymentRequestDto, PaymentRequestStatus, SpendSummary } from '@easyfast-invoice/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentRequestsQueryKey } from '../../components/layout/use-pending-approvals';
import { api } from '../../lib/http/api';

export function usePaymentRequests(status?: PaymentRequestStatus) {
  return useQuery({
    queryKey: paymentRequestsQueryKey(status),
    queryFn: () => api.get<PaymentRequestDto[]>(status ? `/payment-requests?status=${status}` : '/payment-requests'),
  });
}

export function useSpendSummary() {
  return useQuery({
    queryKey: ['spend-summary'],
    queryFn: () => api.get<SpendSummary>('/payment-requests/spend-summary'),
  });
}

export function useDecidePaymentRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approve' | 'reject' }) =>
      api.post<PaymentRequestDto>(`/payment-requests/${id}/${decision}`),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['payment-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['spend-summary'] }),
      ]),
  });
}
