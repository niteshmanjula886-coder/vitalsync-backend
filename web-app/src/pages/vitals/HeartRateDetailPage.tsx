import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, HeartPulse, Plus, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  PageHeader,
  SectionHeader,
  StatCard,
  StatCardSkeleton,
  TableSkeleton,
  type TableColumn,
} from '../../components/ui';
import { QuickLogVitalsDialog } from '../../components/QuickLogVitalsDialog';
import { vitalsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { VitalDetailGuidanceResponse } from '../../types/vitals';
import { extractApiError } from '../../utils/helpers';

function urgencyTone(urgency?: string): 'optimal' | 'warning' | 'critical' | 'neutral' {
  if (!urgency) return 'neutral';
  if (urgency === 'MEDICAL_ATTENTION') return 'critical';
  if (urgency === 'NEEDS_IMPROVEMENT') return 'warning';
  return 'optimal';
}

export function HeartRateDetailPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);

  const [hrSummary, setHrSummary] = useState<{
    current_bpm: number;
    status: string;
    resting_bpm: number;
    min_bpm: number;
    max_bpm: number;
    avg_bpm: number;
    recorded_at: string;
    chart_points: Array<{ bpm: number; time: string }>;
  } | null>(null);
  const [guidance, setGuidance] = useState<VitalDetailGuidanceResponse | null>(null);

  const loadHeartRate = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const id = { user_id: user.id, email: user.email };
      const [hrRes, detRes] = await Promise.allSettled([
        vitalsService.getHeartRate(id),
        vitalsService.getHrDetails(id),
      ]);

      let fails = 0;
      if (hrRes.status === 'fulfilled' && hrRes.value.data.success) {
        setHrSummary(hrRes.value.data.heart_rate ?? null);
      } else {
        fails++;
      }

      if (detRes.status === 'fulfilled' && detRes.value.data.success) {
        setGuidance(detRes.value.data);
      } else {
        fails++;
      }

      if (fails >= 2) {
        setErrorBanner('Unable to load Heart Rate telemetry from server.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load Heart Rate details.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadHeartRate();
  }, [loadHeartRate]);

  const logColumns: Array<
    TableColumn<{ id: number; value: string; status: string; date: string; urgency: string }>
  > = [
    {
      key: 'value',
      header: 'Heart Rate',
      render: (r) => <span className="font-bold tabular-nums">{r.value}</span>,
    },
    {
      key: 'status',
      header: 'Clinical Zone',
      render: (r) => <Badge tone={urgencyTone(r.urgency)}>{r.status}</Badge>,
    },
    {
      key: 'date',
      header: 'Recorded At',
      render: (r) => <span className="text-xs text-[var(--vs-text-secondary)]">{r.date}</span>,
    },
  ];

  const chartPoints = hrSummary?.chart_points ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Heart Rate Monitor"
        subtitle="Resting pulse, variability bounds, clinical zones, and guided autonomic recovery"
        onBack={() => navigate('/vitals')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setLogOpen(true)}>
              Log Heart Rate
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadHeartRate()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadHeartRate()}>
            Retry
          </Button>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Latest Pulse"
              value={hrSummary?.current_bpm ? `${hrSummary.current_bpm} BPM` : guidance?.current_display || '-- BPM'}
              subtext={guidance?.recorded_at || hrSummary?.recorded_at || 'No readings yet'}
              badge={guidance?.status_title || hrSummary?.status || 'No Data'}
              badgeTone={urgencyTone(guidance?.urgency)}
              icon={<HeartPulse className="w-5 h-5" />}
            />
            <StatCard
              label="Resting Baseline"
              value={hrSummary?.resting_bpm ? `${hrSummary.resting_bpm} BPM` : '-- BPM'}
              subtext="Lowest resting cluster today"
              badge="Autonomic"
              badgeTone="info"
              icon={<Activity className="w-5 h-5" />}
            />
            <StatCard
              label="Today Average"
              value={hrSummary?.avg_bpm ? `${Math.round(hrSummary.avg_bpm)} BPM` : '-- BPM'}
              subtext="Mean recorded BPM today"
              badge="Daily Mean"
              badgeTone="neutral"
              icon={<HeartPulse className="w-5 h-5" />}
            />
            <StatCard
              label="Today Min / Max"
              value={
                hrSummary?.min_bpm && hrSummary?.max_bpm
                  ? `${hrSummary.min_bpm} – ${hrSummary.max_bpm}`
                  : '-- / --'
              }
              subtext="Observed BPM spread today"
              badge="Range"
              badgeTone="purple"
              icon={<Activity className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      {/* Time-Series Chart & Clinical Guidance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 space-y-3">
          <SectionHeader
            title="Heart Rate Telemetry Series"
            description="Chronological BPM progression from logged readings and connected sensors"
          />
          {chartPoints.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[var(--vs-text-muted)] text-center px-6">
              No heart rate readings logged yet. Click &quot;Log Heart Rate&quot; above or sync a wearable to view your BPM waveform.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartPoints} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[40, 180]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0} BPM`, 'Heart Rate']}
                    contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }}
                  />
                  <Area type="monotone" dataKey="bpm" stroke="#E11D48" fill="#E11D48" fillOpacity={0.18} strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--vs-primary)]" />
              <h3 className="font-bold text-sm">Clinical Assessment</h3>
            </div>
            {guidance?.urgency && (
              <Badge tone={urgencyTone(guidance.urgency)}>
                {guidance.urgency.replace(/_/g, ' ')}
              </Badge>
            )}
          </div>

          {!guidance?.has_data ? (
            <p className="text-sm text-[var(--vs-text-muted)] leading-relaxed">
              Log your current heart rate reading to receive instant clinical zone classification and activity guidance.
            </p>
          ) : (
            <div className="space-y-3 text-sm">
              <p className="text-[var(--vs-text-secondary)] leading-relaxed">{guidance.explanation}</p>
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] space-y-1">
                <p className="text-xs font-bold text-[var(--vs-primary)]">Recommended Activity</p>
                <p className="text-xs text-[var(--vs-text-secondary)]">{guidance.recommended_activity}</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] space-y-1">
                <p className="text-xs font-bold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                  Lifestyle Tip
                </p>
                <p className="text-xs text-[var(--vs-text-secondary)]">{guidance.lifestyle_tip}</p>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Recent Logs */}
      <div className="space-y-3">
        <SectionHeader title="Recent Heart Rate History" />
        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <DataTable
            columns={logColumns}
            data={guidance?.recent_logs ?? []}
            rowKey={(r, i) => r.id || i}
            emptyTitle="No heart rate logs recorded"
            emptyDescription="Record a pulse measurement above to build your heart rate timeline."
          />
        )}
      </div>

      {logOpen && user?.email && (
        <QuickLogVitalsDialog
          open
          mode="heart_rate"
          userId={user.id}
          email={user.email}
          onClose={() => setLogOpen(false)}
          onSaved={() => void loadHeartRate()}
        />
      )}
    </div>
  );
}
