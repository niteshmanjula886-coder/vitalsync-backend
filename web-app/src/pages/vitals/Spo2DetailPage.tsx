import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, RefreshCw, ShieldAlert, Sparkles, Wind } from 'lucide-react';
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

function spo2Tone(urgency?: string): 'optimal' | 'warning' | 'critical' | 'neutral' {
  if (!urgency) return 'neutral';
  if (urgency === 'MEDICAL_ATTENTION') return 'critical';
  if (urgency === 'NEEDS_IMPROVEMENT') return 'warning';
  return 'optimal';
}

export function Spo2DetailPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);

  const [latest, setLatest] = useState<{
    percentage: number;
    formatted: string;
    status: string;
    source: string;
    recorded_at: string;
  } | null>(null);
  const [history, setHistory] = useState<
    Array<{
      id: number;
      percentage: number;
      formatted: string;
      status: string;
      source: string;
      recorded_at: string;
    }>
  >([]);
  const [guidance, setGuidance] = useState<VitalDetailGuidanceResponse | null>(null);

  const loadSpo2 = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const id = { user_id: user.id, email: user.email };
      const [sRes, dRes] = await Promise.allSettled([
        vitalsService.getSpo2(id),
        vitalsService.getSpo2Details(id),
      ]);

      let fails = 0;
      if (sRes.status === 'fulfilled' && sRes.value.data.success) {
        setLatest(sRes.value.data.latest ?? null);
        setHistory(sRes.value.data.history ?? []);
      } else {
        fails++;
      }

      if (dRes.status === 'fulfilled' && dRes.value.data.success) {
        setGuidance(dRes.value.data);
      } else {
        fails++;
      }

      if (fails >= 2) {
        setErrorBanner('Unable to load SpO2 telemetry from server.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load SpO2 details.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadSpo2();
  }, [loadSpo2]);

  const columns: Array<
    TableColumn<{
      id: number;
      percentage: number;
      formatted: string;
      status: string;
      source: string;
      recorded_at: string;
    }>
  > = [
    {
      key: 'pct',
      header: 'SpO2 Saturation',
      render: (r) => <span className="font-bold tabular-nums">{r.formatted || `${r.percentage}%`}</span>,
    },
    {
      key: 'status',
      header: 'Respiratory Status',
      render: (r) => (
        <Badge tone={r.percentage >= 95 ? 'optimal' : r.percentage >= 90 ? 'warning' : 'critical'}>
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
      key: 'recorded',
      header: 'Recorded At',
      render: (r) => <span className="text-xs text-[var(--vs-text-muted)]">{r.recorded_at}</span>,
    },
  ];

  const chartData = [...history]
    .slice(0, 14)
    .reverse()
    .map((h) => ({
      time: h.recorded_at.slice(5, 16),
      spo2: h.percentage,
    }));

  const avgSpo2 =
    history.length > 0
      ? (history.reduce((s, r) => s + r.percentage, 0) / history.length).toFixed(1)
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blood Oxygen (SpO2)"
        subtitle="Peripheral oxygen saturation monitoring, respiratory hypoxia alerts, and trend tracking"
        onBack={() => navigate('/vitals')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setLogOpen(true)}>
              Log SpO2
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadSpo2()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadSpo2()}>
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
              label="Latest Saturation"
              value={latest ? `${latest.percentage}%` : guidance?.current_display || '--%'}
              subtext={latest?.recorded_at || guidance?.recorded_at || 'No readings logged'}
              badge={guidance?.status_title || latest?.status || 'No Data'}
              badgeTone={spo2Tone(guidance?.urgency)}
              icon={<Wind className="w-5 h-5" />}
            />
            <StatCard
              label="Historical Average"
              value={avgSpo2 ? `${avgSpo2}%` : '--%'}
              subtext="Optimal clinical range: 95%–100%"
              badge="Pulse Ox Mean"
              badgeTone="info"
              icon={<Wind className="w-5 h-5" />}
            />
            <StatCard
              label="Recorded Samples"
              value={String(history.length)}
              subtext="Pulse oximetry entries stored"
              badge="Samples"
              badgeTone="purple"
              icon={<Wind className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 space-y-3">
          <SectionHeader
            title="SpO2 Oxygenation Stability"
            description="95% healthy threshold indicated with dashed reference line"
          />
          {chartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[var(--vs-text-muted)] text-center px-6">
              No SpO2 saturation readings logged yet. Click &quot;Log SpO2&quot; to record a measurement.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[80, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0}%`, 'SpO2']}
                    contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }}
                  />
                  <ReferenceLine y={95} stroke="#0F9F7A" strokeDasharray="4 4" />
                  <Area type="monotone" dataKey="spo2" stroke="#0284C7" fill="#0284C7" fillOpacity={0.18} strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--vs-primary)]" />
              <h3 className="font-bold text-sm">Respiratory Guidance</h3>
            </div>
            {guidance?.urgency && (
              <Badge tone={spo2Tone(guidance.urgency)}>
                {guidance.urgency.replace(/_/g, ' ')}
              </Badge>
            )}
          </div>

          {!guidance?.has_data ? (
            <p className="text-sm text-[var(--vs-text-muted)]">
              Record a pulse oximetry value to inspect oxygenation classification and breathing guidance.
            </p>
          ) : (
            <div className="space-y-3 text-sm">
              <p className="text-[var(--vs-text-secondary)] leading-relaxed">{guidance.explanation}</p>
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] space-y-1">
                <p className="text-xs font-bold text-[var(--vs-primary)]">Recommended Practice</p>
                <p className="text-xs text-[var(--vs-text-secondary)]">{guidance.recommended_activity}</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] space-y-1">
                <p className="text-xs font-bold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                  Clinical Note
                </p>
                <p className="text-xs text-[var(--vs-text-secondary)]">{guidance.lifestyle_tip}</p>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="space-y-3">
        <SectionHeader title="SpO2 Reading History" />
        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <DataTable
            columns={columns}
            data={history}
            rowKey={(r) => r.id}
            emptyTitle="No SpO2 logs recorded"
            emptyDescription="Use the button above to record a pulse oximetry measurement."
          />
        )}
      </div>

      {logOpen && user?.email && (
        <QuickLogVitalsDialog
          open
          mode="spo2"
          userId={user.id}
          email={user.email}
          onClose={() => setLogOpen(false)}
          onSaved={() => void loadSpo2()}
        />
      )}
    </div>
  );
}
