'use client';

import { INVOICE_TEMPLATES, type InvoiceTemplateId } from '@easyfast-invoice/shared-types';
import { Check } from 'lucide-react';
import { cn } from '../../lib/cn';

/** Tiny wireframe so each option is recognisable without rendering the real document. */
function Thumbnail({ id, accent }: { id: InvoiceTemplateId; accent: string }) {
  const header =
    id === 'minimal' ? 'h-0' : id === 'pastel' ? 'mx-1.5 mt-1.5 h-4 rounded' : 'h-5';
  const headerBg = id === 'noir' ? '#111111' : id === 'banner' ? accent : `${accent}33`;
  return (
    <div className="relative h-20 overflow-hidden rounded-lg border border-border-subtle bg-white" aria-hidden>
      <div className={header} style={{ background: headerBg }} />
      <div className={cn('flex gap-1.5 p-1.5', id === 'sidebar' && 'pl-0')}>
        {id === 'sidebar' ? <div className="h-12 w-4 bg-slate-100" /> : null}
        <div className="flex-1 space-y-1">
          {id === 'minimal' ? <div className="h-1.5 w-10 rounded bg-slate-700" /> : null}
          <div className="h-1 w-full rounded bg-slate-200" />
          <div className="h-1 w-full rounded bg-slate-200" />
          <div className="h-1 w-4/5 rounded bg-slate-200" />
          <div className="ml-auto h-2 w-10 rounded" style={{ background: id === 'noir' ? '#111111' : accent }} />
        </div>
      </div>
      {id === 'banner' || id === 'sidebar' || id === 'centered' ? (
        <div className="absolute inset-x-0 bottom-0 h-2" style={{ background: id === 'banner' ? '#374151' : `${accent}33` }} />
      ) : null}
    </div>
  );
}

export function TemplatePicker({ value, onChange }: { value: InvoiceTemplateId; onChange: (id: InvoiceTemplateId) => void }) {
  return (
    <div role="radiogroup" aria-label="Invoice template" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {INVOICE_TEMPLATES.map((template) => {
        const selected = template.id === value;
        return (
          <button
            key={template.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(template.id)}
            className={cn(
              'relative space-y-2 rounded-xl border p-2.5 text-left transition-colors',
              selected ? 'border-accent-action bg-accent-action/5' : 'border-border-subtle hover:bg-surface-muted',
            )}
          >
            <Thumbnail id={template.id} accent={template.accent} />
            <div>
              <p className="text-sm font-medium">{template.name}</p>
              <p className="line-clamp-2 text-xs text-text-muted">{template.description}</p>
            </div>
            {selected ? (
              <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-accent-action text-white">
                <Check className="size-3" strokeWidth={3} aria-hidden />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
