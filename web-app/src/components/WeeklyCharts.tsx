import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Droplets, HeartPulse } from 'lucide-react';
import { EmptyState } from './ui';
import { VS_AXIS_TICK, VS_TOOLTIP_STYLE } from '../utils/chartTheme';

export function Hydration7DayChart({
  data,
}: {
  data: Array<{ day: string; date: string; consumed_ml: number | null; target_ml: number; is_today: boolean }>;
}) {
  const hasAnyIntake = data.some((d) => (d.consumed_ml ?? 0) > 0);
  if (data.length === 0 || !hasAnyIntake) {
    return (
      <EmptyState
        compact
        icon={<Droplets className="w-5 h-5" />}
        title="No hydration trend yet"
        description="Log water intake over multiple days to track consistency against your daily ml target."
      />
    );
  }

  const target = data[data.length - 1]?.target_ml || 2000;

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 8, left: -16, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
          <XAxis dataKey="day" tick={VS_AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis tick={VS_AXIS_TICK} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={VS_TOOLTIP_STYLE} formatter={(val) => [`${val ?? 0} ml`, 'Intake']} />
          <ReferenceLine y={target} stroke="#0284c7" strokeDasharray="4 4" />
          <Bar dataKey="consumed_ml" radius={[6, 6, 2, 2]} maxBarSize={32}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.is_today ? '#0284c7' : '#38bdf8'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HeartRate7DayChart({
  data,
}: {
  data: Array<{ day: string; bpm?: number | null; has_data: boolean }>;
}) {
  const points = data.filter((d) => d.has_data && (d.bpm ?? 0) > 0);
  if (points.length === 0) {
    return (
      <EmptyState
        compact
        icon={<HeartPulse className="w-5 h-5" />}
        title="No heart rate trend yet"
        description="Use Log Vital or sync a wearable device to visualize your 7-day resting BPM baseline."
      />
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data.map((d) => ({ day: d.day, bpm: d.bpm ?? null }))} margin={{ top: 10, right: 8, left: -16, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
          <XAxis dataKey="day" tick={VS_AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis domain={[40, 160]} tick={VS_AXIS_TICK} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={VS_TOOLTIP_STYLE} formatter={(val) => [`${val ?? 0} BPM`, 'Heart Rate']} />
          <Area type="monotone" dataKey="bpm" stroke="#e11d48" fill="#e11d48" fillOpacity={0.16} strokeWidth={2.5} connectNulls />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
