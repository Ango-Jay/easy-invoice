'use client';

import type { AuthSession } from '@easyfast-invoice/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api } from '../../lib/http/api';
import { ROUTES } from '../../lib/routes';

export const sessionQueryKey = ['session'] as const;

export function useSession() {
  return useQuery({
    queryKey: sessionQueryKey,
    queryFn: () => api.get<AuthSession>('/auth/me'),
    staleTime: 60_000,
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: () => api.post<void>('/auth/logout'),
    onSettled: () => {
      queryClient.clear();
      router.replace(ROUTES.signIn);
    },
  });
}

/** Only follow `?next=` back into the dashboard, never to another origin. */
export function safeNextPath(next: string | null): string {
  if (next && next.startsWith('/dashboard') && !next.startsWith('//')) return next;
  return ROUTES.invoices;
}
