import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SignInPanel } from '../../features/auth/SignInPanel';

export const metadata: Metadata = { title: 'Sign in' };

export default function SignInPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <Suspense>
        <SignInPanel />
      </Suspense>
    </main>
  );
}
