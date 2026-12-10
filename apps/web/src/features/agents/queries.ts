'use client';

import type { AgentKeyDto, CreatedAgentKey } from '@easyfast-invoice/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/http/api';

const agentKeysKey = ['agent-keys'] as const;

export function useAgentKeys() {
  return useQuery({ queryKey: agentKeysKey, queryFn: () => api.get<AgentKeyDto[]>('/agent-keys') });
}

export function useCreateAgentKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.post<CreatedAgentKey>('/agent-keys', { name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: agentKeysKey }),
  });
}

export function useRevokeAgentKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/agent-keys/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: agentKeysKey }),
  });
}
