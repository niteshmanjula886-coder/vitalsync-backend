import React from 'react';
import { Inbox } from 'lucide-react';
import { Button } from './Button';

export function EmptyState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  compact = false,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-dashed border-[var(--vs-border-strong)] bg-[var(--vs-surface)]/70 flex flex-col items-center justify-center text-center ${
        compact ? 'px-5 py-7' : 'px-6 py-11'
      }`}
    >
      <div className="w-11 h-11 rounded-2xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] text-[var(--vs-primary)] flex items-center justify-center mb-3">
        {icon ?? <Inbox className="w-5 h-5" />}
      </div>
      <p className="text-sm font-bold text-[var(--vs-text)]">{title}</p>
      {description && (
        <p className="text-xs text-[var(--vs-text-muted)] mt-1 max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <div className="mt-4">
          <Button size="sm" variant="primary" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
