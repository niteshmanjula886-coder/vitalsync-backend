export function BrandLogo({
  compact = false,
  subtitle = 'Health & Fitness OS',
}: {
  compact?: boolean;
  subtitle?: string;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="w-9 h-9 rounded-xl bg-[var(--vs-primary)] text-white flex items-center justify-center shadow-xs shrink-0">
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 12h3.5l2.2-5.5 3.6 11 2.7-6.5 1.8 3H22" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <span className="font-bold text-base tracking-tight block leading-none text-[var(--vs-text)]">
            VitalSync
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-[var(--vs-text-muted)] block mt-0.5 truncate">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
