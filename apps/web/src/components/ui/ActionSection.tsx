import type { ReactNode } from 'react';
import { SectionLabel } from './Card';

export function ActionSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section>
      <SectionLabel>{label}</SectionLabel>
      <div className="mt-2 overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-sm">
        {children}
      </div>
    </section>
  );
}
