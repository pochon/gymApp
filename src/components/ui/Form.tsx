import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

const controlClass =
  'w-full rounded-theme border border-line bg-input px-3 py-2.5 text-sm text-fg placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60';

interface FieldWrapperProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
  optional?: boolean;
}

export function Field({ label, htmlFor, hint, error, children, className = '', optional }: FieldWrapperProps) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={htmlFor} className="flex items-center gap-1 text-sm font-medium text-fg">
        {label}
        {optional && <span className="text-xs font-normal text-muted">(opcional)</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  wrapperClassName?: string;
}

export function Input({ label, hint, error, optional, wrapperClassName, id, className = '', ...rest }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <Field label={label} htmlFor={inputId} hint={hint} error={error} optional={optional} className={wrapperClassName}>
      <input
        id={inputId}
        aria-invalid={Boolean(error) || undefined}
        className={`${controlClass} ${className}`}
        {...rest}
      />
    </Field>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  wrapperClassName?: string;
}

export function Select({ label, hint, error, optional, wrapperClassName, id, className = '', children, ...rest }: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  return (
    <Field label={label} htmlFor={selectId} hint={hint} error={error} optional={optional} className={wrapperClassName}>
      <select id={selectId} aria-invalid={Boolean(error) || undefined} className={`${controlClass} ${className}`} {...rest}>
        {children}
      </select>
    </Field>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  wrapperClassName?: string;
}

export function Textarea({ label, hint, error, optional, wrapperClassName, id, className = '', ...rest }: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  return (
    <Field label={label} htmlFor={textareaId} hint={hint} error={error} optional={optional} className={wrapperClassName}>
      <textarea
        id={textareaId}
        aria-invalid={Boolean(error) || undefined}
        className={`${controlClass} min-h-24 resize-y ${className}`}
        {...rest}
      />
    </Field>
  );
}

export { controlClass };
