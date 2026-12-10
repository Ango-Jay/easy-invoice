import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { FieldError, FieldHint, FieldLabel } from './FieldParts';
import { getInputClasses, getPaddingClasses, type FieldSize } from './input-field-styles';

/**
 * Uncontrolled-friendly input (works with react-hook-form's `register`).
 * Adapted from zap's TextInput: same look, native onChange so `register` can wire it.
 */
export interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  size?: FieldSize;
  leftAdornment?: ReactNode;
  rightAdornment?: ReactNode;
  containerClassName?: string;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { label, hint, error, size = 'md', leftAdornment, rightAdornment, containerClassName, className, id, ...rest },
  ref,
) {
  const padding = getPaddingClasses(Boolean(leftAdornment), Boolean(rightAdornment), 'sm');
  const errorId = error && id ? `${id}-error` : undefined;

  return (
    <div className={cn('space-y-2', containerClassName)}>
      {label ? <FieldLabel label={label} size={size} htmlFor={id} /> : null}
      <div className="relative">
        <input
          ref={ref}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={getInputClasses({ error, size, padding, className })}
          {...rest}
        />
        {leftAdornment ? (
          <div className="pointer-events-none absolute left-4 top-1/2 flex -translate-y-1/2 items-center text-sm text-text-muted">
            {leftAdornment}
          </div>
        ) : null}
        {rightAdornment ? (
          <div className="pointer-events-none absolute right-4 top-1/2 flex -translate-y-1/2 items-center text-sm text-text-muted">
            {rightAdornment}
          </div>
        ) : null}
      </div>
      {hint && !error ? <FieldHint>{hint}</FieldHint> : null}
      {error ? <FieldError error={error} id={errorId} /> : null}
    </div>
  );
});
