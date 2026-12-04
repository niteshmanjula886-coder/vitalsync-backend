import React from 'react';

interface BaseFieldProps {
  label?: string;
  helperText?: string;
  error?: string | null;
}

interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement>, BaseFieldProps {
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export function TextInput({
  label,
  helperText,
  error,
  leftIcon,
  rightSlot,
  className = '',
  id,
  ...props
}: TextInputProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-[var(--vs-text-secondary)]">
          {label}
        </label>
      )}
      <div
        className={`flex items-center gap-2 px-3.5 h-10 rounded-xl border bg-[var(--vs-bg)] transition-colors focus-within:ring-2 focus-within:ring-[var(--vs-primary)]/30 ${
          error
            ? 'border-rose-500 focus-within:border-rose-500'
            : 'border-[var(--vs-border-strong)] focus-within:border-[var(--vs-primary)]'
        }`}
      >
        {leftIcon && <span className="text-[var(--vs-text-muted)] shrink-0">{leftIcon}</span>}
        <input
          id={inputId}
          className={`flex-1 bg-transparent text-sm text-[var(--vs-text)] placeholder:text-[var(--vs-text-muted)] focus:outline-none min-w-0 ${className}`}
          {...props}
        />
        {rightSlot && <span className="shrink-0">{rightSlot}</span>}
      </div>
      {error ? (
        <p className="text-xs font-medium text-[var(--vs-critical)]">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-[var(--vs-text-muted)]">{helperText}</p>
      ) : null}
    </div>
  );
}

interface SelectInputProps extends React.SelectHTMLAttributes<HTMLSelectElement>, BaseFieldProps {
  options: Array<{ value: string; label: string }>;
}

export function SelectInput({ label, helperText, error, options, className = '', id, ...props }: SelectInputProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-[var(--vs-text-secondary)]">
          {label}
        </label>
      )}
      <select
        id={inputId}
        className={`w-full h-10 px-3.5 rounded-xl border bg-[var(--vs-bg)] text-sm text-[var(--vs-text)] focus:outline-none focus:ring-2 focus:ring-[var(--vs-primary)]/30 ${
          error ? 'border-rose-500' : 'border-[var(--vs-border-strong)] focus:border-[var(--vs-primary)]'
        } ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error ? (
        <p className="text-xs font-medium text-[var(--vs-critical)]">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-[var(--vs-text-muted)]">{helperText}</p>
      ) : null}
    </div>
  );
}

interface TextareaInputProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement>, BaseFieldProps {}

export function TextareaInput({ label, helperText, error, className = '', id, ...props }: TextareaInputProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-[var(--vs-text-secondary)]">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        className={`w-full p-3.5 rounded-xl border bg-[var(--vs-bg)] text-sm text-[var(--vs-text)] placeholder:text-[var(--vs-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--vs-primary)]/30 ${
          error ? 'border-rose-500' : 'border-[var(--vs-border-strong)] focus:border-[var(--vs-primary)]'
        } ${className}`}
        {...props}
      />
      {error ? (
        <p className="text-xs font-medium text-[var(--vs-critical)]">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-[var(--vs-text-muted)]">{helperText}</p>
      ) : null}
    </div>
  );
}
