import { cn } from '../../lib/cn';

type SpinnerSize = 'sm' | 'md';

const sizeClasses: Record<SpinnerSize, string> = {
  sm: 'size-4 border-2',
  md: 'size-6 border-2',
};

type SpinnerProps = {
  className?: string;
  size?: SpinnerSize;
};

export function Spinner({ className, size = 'sm' }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(
        'inline-block animate-spin rounded-full border-current border-t-transparent',
        sizeClasses[size],
        className,
      )}
    />
  );
}
