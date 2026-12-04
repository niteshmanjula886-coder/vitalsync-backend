import React from 'react';

export type BadgeTone =
  | 'optimal'
  | 'warning'
  | 'critical'
  | 'info'
  | 'purple'
  | 'ifct'
  | 'usda'
  | 'neutral';

const TONE_CLASSES: Record<BadgeTone, string> = {
  optimal: 'bg-[var(--vs-optimal-bg)] text-[var(--vs-optimal)] border-emerald-500/25',
  warning: 'bg-[var(--vs-warning-bg)] text-[var(--vs-warning)] border-amber-500/25',
  critical: 'bg-[var(--vs-critical-bg)] text-[var(--vs-critical)] border-rose-500/25',
  info: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25',
  purple:
    'bg-[var(--vs-wellness-surface)] text-[var(--vs-wellness-accent)] border-purple-500/25',
  ifct: 'bg-[var(--vs-mint)] text-[var(--vs-primary)] border-emerald-500/30',
  usda: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  neutral: 'bg-[var(--vs-surface-alt)] text-[var(--vs-text-muted)] border-[var(--vs-border)]',
};

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
  className = '',
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
