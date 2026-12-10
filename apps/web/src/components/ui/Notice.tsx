import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

type Tone = 'info' | 'success' | 'warning' | 'danger';

const TONES: Record<Tone, { className: string; Icon: typeof Info }> = {
  info: { className: 'border-accent-action/20 bg-accent-action/5 text-text-primary', Icon: Info },
  success: { className: 'border-status-success/25 bg-status-success/5 text-text-primary', Icon: CheckCircle2 },
  warning: { className: 'border-status-warning/30 bg-status-warning/10 text-text-primary', Icon: AlertTriangle },
  danger: { className: 'border-status-danger/25 bg-status-danger/5 text-text-primary', Icon: XCircle },
};

const ICON_COLOURS: Record<Tone, string> = {
  info: 'text-accent-action',
  success: 'text-status-success',
  warning: 'text-status-warning',
  danger: 'text-status-danger',
};

export function Notice({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  const { className: toneClass, Icon } = TONES[tone];
  return (
    <div
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-xl border p-3.5 text-sm', toneClass, className)}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', ICON_COLOURS[tone])} aria-hidden />
      <div className="min-w-0 space-y-1">
        {title ? <p className="font-medium">{title}</p> : null}
        {children ? <div className="text-text-muted">{children}</div> : null}
      </div>
    </div>
  );
}
