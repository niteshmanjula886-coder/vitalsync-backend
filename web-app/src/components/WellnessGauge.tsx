export function WellnessGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 260 / 360;
  const totalArc = circumference * arcFraction;
  const activeArc = totalArc * (clamped / 100);

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-[220deg]">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="rgba(196, 181, 253, 0.28)"
          strokeWidth="9"
          strokeDasharray={`${totalArc} ${circumference}`}
          strokeLinecap="round"
        />
        {clamped > 0 && (
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="#c084fc"
            strokeWidth="9"
            strokeDasharray={`${activeArc} ${circumference}`}
            strokeLinecap="round"
            className="transition-all duration-700 ease-out"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-extrabold tabular-nums text-white leading-none">
          {clamped > 0 ? clamped : '--'}
        </span>
        <span className="text-[11px] font-medium text-purple-200/80 mt-0.5">/ 100</span>
      </div>
    </div>
  );
}
