'use client';

import type { ReactNode } from 'react';
import { useSession } from '../../features/auth/use-session';
import { isUnauthorized } from '../../lib/http/api';
import { Spinner } from '../loading/Spinner';
import { Notice } from '../ui/Notice';
import { DashboardBottomNav } from './DashboardBottomNav';
import { Header } from './Header';

/** Gate for operator pages: renders nothing sensitive until the session is confirmed. */
export function DashboardShell({ children }: { children: ReactNode }) {
  const session = useSession();

  if (session.isPending || isUnauthorized(session.error)) {
    // 401 is redirected to sign-in by the global query handler.
    return (
      <div className="flex min-h-dvh items-center justify-center text-accent-action">
        <Spinner size="md" />
      </div>
    );
  }

  if (session.isError) {
    return (
      <div className="mx-auto max-w-md p-6">
        <Notice tone="danger" title="Could not reach the server">
          {session.error.message}
        </Notice>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 md:px-6 md:pb-12">{children}</main>
      <DashboardBottomNav />
    </div>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description ? <p className="text-sm text-text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
