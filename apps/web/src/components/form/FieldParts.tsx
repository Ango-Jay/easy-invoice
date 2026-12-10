import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { getLabelClasses, type FieldSize } from './input-field-styles';

export function FieldError({ error, id }: { error: string; id?: string }) {
  return (
    <p
      id={id}
      role="alert"
      className="mt-2 w-full rounded-lg border border-status-danger/20 bg-status-danger/5 p-2.5 text-sm font-medium text-status-danger"
    >
      {error}
    </p>
  );
}

export function FieldLabel({
  label,
  size,
  htmlFor,
}: {
  label: ReactNode;
  size: FieldSize;
  htmlFor?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={cn(getLabelClasses(size), 'text-text-muted')}>
      {label}
    </label>
  );
}

export function FieldHint({ children }: { children: ReactNode }) {
  return <p className="text-xs text-text-muted">{children}</p>;
}
