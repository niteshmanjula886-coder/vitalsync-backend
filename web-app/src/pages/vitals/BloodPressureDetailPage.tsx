import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Plus, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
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

function bpUrgencyTone(urgency?: string): 'optimal' | 'warning' | 'critical' | 'neutral' {
  if (!urgency) return 'neutral';
  if (urgency === 'MEDICAL_ATTENTION') return 'critical';
  if (urgency === 'NEEDS_IMPROVEMENT') return 'warning';
  return 'optimal';
}

export function BloodPressureDetailPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);

  const [latest, setLatest] = useState<{
    systolic: number;
    diastolic: number;
    formatted: string;
    status: string;
    source: string;
    recorded_at: string;
  } | null>(null);
  const [history, setHistory] = useState<
    Array<{
      id: number;
      systolic: number;
      diastolic: number;
      formatted: string;
      status: string;
      source: string;
      recorded_at: string;
    }>
  >([]);
  const [guidance, setGuidance] = useState<VitalDetailGuidanceResponse | null>(null);

  const loadBp = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const id = { user_id: user.id, email: user.email };
      const [bpRes, detRes] = await Promise.allSettled([
        vitalsService.getBloodPressure(id),
        vitalsService.getBpDetails(id),
      ]);

      let fails = 0;
      if (bpRes.status === 'fulfilled' && bpRes.value.data.success) {
        setLatest(bpRes.value.data.latest ?? null);
        setHistory(bpRes.value.data.history ?? []);
      } else {
        fails++;
      }

      if (detRes.status === 'fulfilled' && detRes.value.data.success) {
        setGuidance(detRes.value.data);
      } else {
        fails++;
      }

      if (fails >= 2) {
        setErrorBanner('Unable to load Blood Pressure logs from backend.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load Blood Pressure detail.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadBp();
  }, [loadBp]);

  const columns: Array<
    TableColumn<{
      id: number;
      systolic: number;
      diastolic: number;
      formatted: string;
      status: string;
      source: string;
      recorded_at: string;
    }>
  > = [
    {
      key: 'reading',
      header: 'Blood Pressure',
      render: (r) => <span className="font-bold tabular-nums">{r.formatted || `${r.systolic}/${r.diastolic} mmHg`}</span>,
    },
    {
      key: 'status',
      header: 'AHA Category',
      render: (r) => (
        <Badge
          tone={
            r.status.toLowerCase().includes('normal') || r.status.toLowerCase().includes('optimal')
              ? 'optimal'
              : r.status.toLowerCase().includes('stage 2') || r.status.toLowerCase().includes('crisis')
                ? 'critical'
                : 'warning'
          }
        >
          {r.status}
        </Badge>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      render: (r) => <span className="text-xs text-[var(--vs-text-secondary)]">{r.source || 'Manual'}</span>,
    },
    {
      key: 'date',
      header: 'Recorded At',
      render: (r) => <span className="text-xs text-[var(--vs-text-muted)]">{r.recorded_at}</span>,
    },
  ];

  const chartData = [...history]
    .slice(0, 14)
    .reverse()
    .map((h) => ({
      time: h.recorded_at.slice(5, 16),
      systolic: h.systolic,
      diastolic: h.diastolic,
    }));

  const pulsePressure =
    latest && latest.systolic > 0 && latest.diastolic > 0
      ? latest.systolic - latest.diastolic
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blood Pressure Monitor"
        subtitle="AHA systolic/diastolic classification, pulse pressure analysis, and longitudinal BP logs"
        onBack={() => navigate('/vitals')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setLogOpen(true)}>
              Log Blood Pressure
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadBp()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadBp()}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {loading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Latest Blood Pressure"
              value={latest?.formatted || guidance?.current_display || '--/-- mmHg'}
              subtext={latest?.recorded_at || guidance?.recorded_at || 'No readings logged'}
              badge={guidance?.status_title || latest?.status || 'Unrecorded'}
              badgeTone={bpUrgencyTone(guidance?.urgency)}
              icon={<Activity className="w-5 h-5" />}
            />
            <StatCard
              label="Pulse Pressure"
              value={pulsePressure !== null ? `${pulsePressure} mmHg` : '-- mmHg'}
              subtext="Normal resting span: 30–50 mmHg"
              badge="Systolic - Diastolic"
              badgeTone="info"
              icon={<Activity className="w-5 h-5" />}
            />
            <StatCard
              label="Logged Measurements"
              value={String(history.length)}
              subtext="Total historical cuffs synced"
              badge="History"
              badgeTone="purple"
              icon={<Activity className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 space-y-3">
          <SectionHeader
            title="Systolic & Diastolic Trend"
            description="Dual-series blood pressure tracking across recent readings"
          />
          {chartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[var(--vs-text-muted)] text-center px-6">
              No blood pressure readings yet. Click &quot;Log Blood Pressure&quot; to begin charting trends.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[40, 200]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }} />
                  <Legend />
                  <Line type="monotone" dataKey="systolic" name="Systolic (mmHg)" stroke="#EF4444" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="diastolic" name="Diastolic (mmHg)" stroke="#0284C7" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--vs-primary)]" />
              <h3 className="font-bold text-sm">Cardiovascular Guidance</h3>
            </div>
            {guidance?.urgency && (
              <Badge tone={bpUrgencyTone(guidance.urgency)}>
                {guidance.urgency.replace(/_/g, ' ')}
              </Badge>
            )}
          </div>

          {!guidance?.has_data ? (
            <p className="text-sm text-[var(--vs-text-muted)]">
              Record a cuff measurement to view AHA tier assessment and cardiovascular lifestyle recommendations.
            </p>
          ) : (
            <div className="space-y-3 text-sm">
              <p className="text-[var(--vs-text-secondary)] leading-relaxed">{guidance.explanation}</p>
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] space-y-1">
                <p className="text-xs font-bold text-[var(--vs-primary)]">Recommended Action</p>
                <p className="text-xs text-[var(--vs-text-secondary)]">{guidance.recommended_activity}</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] space-y-1">
                <p className="text-xs font-bold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                  Lifestyle Note
                </p>
                <p className="text-xs text-[var(--vs-text-secondary)]">{guidance.lifestyle_tip}</p>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="space-y-3">
        <SectionHeader title="Blood Pressure History" />
        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <DataTable
            columns={columns}
            data={history}
            rowKey={(r) => r.id}
            emptyTitle="No blood pressure logs yet"
            emptyDescription="Use the button above to record your systolic and diastolic reading."
          />
        )}
      </div>

      {logOpen && user?.email && (
        <QuickLogVitalsDialog
          open
          mode="blood_pressure"
          userId={user.id}
          email={user.email}
          onClose={() => setLogOpen(false)}
          onSaved={() => void loadBp()}
        />
      )}
    </div>
  );
}
