import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--vs-primary)] text-white hover:bg-[var(--vs-primary-hover)] shadow-xs border border-transparent',
  secondary:
    'bg-[var(--vs-mint)] text-[var(--vs-primary)] hover:bg-[var(--vs-mint-soft)] border border-emerald-500/15',
  outline:
    'bg-[var(--vs-surface)] text-[var(--vs-text)] border border-[var(--vs-border-strong)] hover:bg-[var(--vs-surface-alt)] hover:border-[var(--vs-primary)]/40',
  ghost:
    'bg-transparent text-[var(--vs-text-secondary)] hover:bg-[var(--vs-surface-alt)] hover:text-[var(--vs-text)] border border-transparent',
  danger:
    'bg-[var(--vs-critical-bg)] text-[var(--vs-critical)] border border-rose-500/25 hover:bg-rose-500/20',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'h-11 px-5 text-sm rounded-2xl gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  children,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-primary)]/40 disabled:opacity-55 disabled:pointer-events-none cursor-pointer whitespace-nowrap ${
        VARIANT_CLASSES[variant]
      } ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : leftIcon}
      <span>{children}</span>
      {!loading && rightIcon}
    </button>
  );
}
