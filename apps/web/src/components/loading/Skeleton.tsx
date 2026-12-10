import type { CSSProperties } from 'react';
import { cn } from '../../lib/cn';

type SkeletonRounded = 'none' | 'sm' | 'md' | 'lg' | 'full';

const roundedClasses: Record<SkeletonRounded, string> = {
  none: 'rounded-none',
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  full: 'rounded-full',
};

type SkeletonProps = {
  className?: string;
  width?: string | number;
  height?: string | number;
  rounded?: SkeletonRounded;
  animate?: boolean;
};

function toCssSize(value: string | number | undefined): string | undefined {
  if (value == null) return undefined;
  return typeof value === 'number' ? `${value}px` : value;
}

export function Skeleton({
  className,
  width,
  height,
  rounded = 'md',
  animate = true,
}: SkeletonProps) {
  const style: CSSProperties = {
    width: toCssSize(width),
    height: toCssSize(height),
  };

  return (
    <div
      aria-hidden
      className={cn(
        'bg-text-muted/30',
        roundedClasses[rounded],
        animate && 'animate-pulse',
        className,
      )}
      style={style}
    />
  );
}
