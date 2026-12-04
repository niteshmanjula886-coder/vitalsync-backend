export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-[var(--vs-surface-alt)] ${className}`}
      aria-hidden="true"
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-5 space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="w-10 h-10 rounded-xl" />
        <Skeleton className="w-14 h-6 rounded-lg" />
      </div>
      <div className="space-y-2">
        <Skeleton className="w-24 h-3" />
        <Skeleton className="w-28 h-7" />
        <Skeleton className="w-36 h-3" />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-4 space-y-3">
      <Skeleton className="w-full h-8" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="w-full h-11" />
      ))}
    </div>
  );
}

export function ChartSkeleton({ heightClass = 'h-56' }: { heightClass?: string }) {
  return (
    <div className={`rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-5 space-y-3`}>
      <div className="flex items-center justify-between">
        <Skeleton className="w-40 h-4" />
        <Skeleton className="w-20 h-6 rounded-lg" />
      </div>
      <Skeleton className={`w-full ${heightClass}`} />
    </div>
  );
}
