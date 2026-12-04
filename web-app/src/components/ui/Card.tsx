import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Badge, type BadgeTone } from './Badge';

export function Card({
  children,
  className = '',
  onClick,
  padded = true,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  padded?: boolean;
}) {
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] shadow-[var(--vs-shadow-card)] transition-all duration-150 ${
        padded ? 'p-5' : ''
      } ${
        onClick
          ? 'cursor-pointer hover:border-[var(--vs-primary)]/50 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  badge,
  badgeTone = 'neutral',
  actionSlot,
  onClick,
}: {
  label: string;
  value: string;
  subtext?: string;
  icon: React.ReactNode;
  badge?: string;
  badgeTone?: BadgeTone;
  actionSlot?: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <Card onClick={onClick} className="group flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-2">
        <div className="w-10 h-10 rounded-xl bg-[var(--vs-mint)] text-[var(--vs-primary)] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
          {icon}
        </div>
        {actionSlot}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-[var(--vs-text-muted)] truncate">{label}</p>
        <p className="text-2xl font-extrabold tracking-tight tabular-nums mt-1 text-[var(--vs-text)] truncate">
          {value}
        </p>
        {subtext && <p className="text-xs text-[var(--vs-text-muted)] mt-1 truncate">{subtext}</p>}
      </div>
      {badge && (
        <div>
          <Badge tone={badgeTone}>{badge}</Badge>
        </div>
      )}
    </Card>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-base font-bold tracking-tight text-[var(--vs-text)]">{title}</h2>
        {description && <p className="text-xs text-[var(--vs-text-muted)] mt-0.5">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  onBack,
  actions,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
      <div className="flex items-start gap-3 min-w-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="mt-0.5 w-9 h-9 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] hover:bg-[var(--vs-surface-alt)] hover:border-[var(--vs-primary)]/40 active:scale-95 flex items-center justify-center text-[var(--vs-text)] transition-all shrink-0 cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--vs-text)] truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[var(--vs-text-muted)] mt-0.5 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
