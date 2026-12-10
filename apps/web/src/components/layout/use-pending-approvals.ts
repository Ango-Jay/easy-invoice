'use client';

import type { PaymentRequestDto } from '@easyfast-invoice/shared-types';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/http/api';

export const paymentRequestsQueryKey = (status?: string) => ['payment-requests', status ?? 'all'] as const;

/** Count of agent payment requests waiting for a human, refreshed in the background. */
export function usePendingApprovals(): number {
  const { data } = useQuery({
    queryKey: paymentRequestsQueryKey('pending'),
    queryFn: () => api.get<PaymentRequestDto[]>('/payment-requests?status=pending'),
    refetchInterval: 20_000,
  });
  return data?.length ?? 0;
}
