'use client';

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Toaster } from 'sonner';
import { ThemeSync, useEffectiveTheme } from '../features/theme';
import { isUnauthorized } from '../lib/http/api';
import { ROUTES } from '../lib/routes';
import { WalletProvider } from '../lib/wallet/WalletProvider';

/** Session expired mid-use: send the operator to sign in, then back here. */
function handleUnauthorized(error: unknown) {
  if (!isUnauthorized(error) || typeof window === 'undefined') return;
  const { pathname, search } = window.location;
  if (!pathname.startsWith('/dashboard')) return;
  const next = encodeURIComponent(`${pathname}${search}`);
  // A full navigation (not router.push) on purpose: this runs outside the React tree and
  // the reload drops every cached operator query along with the expired session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`${ROUTES.signIn}?next=${next}`);
}

function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError: handleUnauthorized }),
    mutationCache: new MutationCache({ onError: handleUnauthorized }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (failureCount, error) => !isUnauthorized(error) && failureCount < 2,
      },
    },
  });
}

function ThemedToaster() {
  const theme = useEffectiveTheme();
  return <Toaster theme={theme} richColors position="top-center" closeButton />;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <WalletProvider>
        <ThemeSync />
        {children}
        <ThemedToaster />
      </WalletProvider>
    </QueryClientProvider>
  );
}
