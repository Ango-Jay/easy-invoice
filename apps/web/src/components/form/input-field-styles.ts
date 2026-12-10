import { cn } from '../../lib/cn';

export type FieldSize = 'sm' | 'md' | 'lg';
export type FieldIconSize = 'sm' | 'md' | 'lg';

export function getSizeClasses(size: FieldSize) {
  switch (size) {
    case 'sm':
      return 'py-2 rounded-md text-sm';
    case 'lg':
      return 'py-3 rounded-xl text-base';
    default:
      return 'py-3 rounded-xl text-base';
  }
}

export function getLabelClasses(size: FieldSize) {
  switch (size) {
    case 'sm':
      return 'text-sm font-semibold';
    case 'lg':
      return 'text-lg font-semibold';
    default:
      return 'text-base font-semibold';
  }
}

export function getIconSizeClasses(iconSize: FieldIconSize) {
  switch (iconSize) {
    case 'sm':
      return 'size-4';
    case 'lg':
      return 'size-8';
    default:
      return 'size-6';
  }
}

export function getPaddingClasses(
  hasLeftIcon: boolean,
  hasRightIcon: boolean,
  iconSize: FieldIconSize,
) {
  const leftPadding = hasLeftIcon
    ? iconSize === 'sm'
      ? 'pl-10'
      : iconSize === 'lg'
        ? 'pl-14'
        : 'pl-12'
    : 'pl-4';
  const rightPadding = hasRightIcon
    ? iconSize === 'sm'
      ? 'pr-10'
      : iconSize === 'lg'
        ? 'pr-14'
        : 'pr-12'
    : 'pr-4';
  return `${leftPadding} ${rightPadding}`.trim();
}

export function getInputClasses({
  error,
  size,
  padding,
  className,
}: {
  error?: string;
  size: FieldSize;
  padding: string;
  className?: string;
}) {
  return cn(
    'w-full h-10 border transition-all duration-200 text-text-primary',
    'focus:outline-none focus:ring-0',
    error
      ? 'border-status-danger/50 focus:border-status-danger bg-status-danger/5'
      : 'border-border-subtle focus:border-accent-action bg-surface-muted',
    'placeholder:text-text-muted',
    'disabled:cursor-not-allowed disabled:opacity-60',
    getSizeClasses(size),
    padding,
    className,
  );
}
