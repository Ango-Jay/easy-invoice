import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('rounded-2xl border border-border-subtle bg-surface-card p-5 shadow-sm', className)}>
      {children}
    </div>
  );
}

export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('px-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted', className)}>
      {children}
    </p>
  );
}
