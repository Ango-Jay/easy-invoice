'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../../lib/cn';

export function CopyField({
  label,
  value,
  multiline = false,
}: {
  label: string;
  value: string;
  multiline?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-text-muted">
          {label}
        </p>
        <button
          type="button"
          onClick={handleCopy}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition-colors',
            copied
              ? 'text-accent-action'
              : 'text-text-muted hover:bg-surface-muted hover:text-text-primary',
          )}
        >
          {copied ? (
            <>
              <Check className="size-3.5" strokeWidth={2} aria-hidden />
              Copied
            </>
          ) : (
            <>
              <Copy className="size-3.5" strokeWidth={2} aria-hidden />
              Copy
            </>
          )}
        </button>
      </div>
      {multiline ? (
        <pre className="overflow-x-auto rounded-xl border border-border-subtle bg-surface-muted/40 px-3 py-2.5 text-left text-xs leading-relaxed text-text-primary">
          <code>{value}</code>
        </pre>
      ) : (
        <p className="break-all rounded-xl border border-border-subtle bg-surface-muted/40 px-3 py-2.5 font-mono text-xs text-text-primary">
          {value}
        </p>
      )}
    </div>
  );
}
