import { forwardRef, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';
import { FieldError, FieldLabel } from './FieldParts';
import { getInputClasses } from './input-field-styles';

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: ReactNode;
  error?: string;
  containerClassName?: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, error, containerClassName, className, id, rows = 3, ...rest },
  ref,
) {
  return (
    <div className={cn('space-y-2', containerClassName)}>
      {label ? <FieldLabel label={label} size="md" htmlFor={id} /> : null}
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        className={getInputClasses({ error, size: 'md', padding: 'px-4', className: cn('h-auto resize-y', className) })}
        {...rest}
      />
      {error ? <FieldError error={error} /> : null}
    </div>
  );
});
