'use client';

import type { ChainConfig } from '@easyfast-invoice/shared-types';
import { useQuery } from '@tanstack/react-query';
import { api } from '../http/api';

export const chainConfigQueryKey = ['chain-config'] as const;

/** Public chain settings (token symbol/decimals, contract, RPC) served by the API. */
export function useChainConfig() {
  return useQuery({
    queryKey: chainConfigQueryKey,
    queryFn: () => api.get<ChainConfig>('/public/chain'),
    staleTime: Infinity,
  });
}
