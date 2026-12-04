import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  CheckCircle2,
  Droplets,
  HeartPulse,
  Moon,
  Printer,
  RefreshCw,
  Sparkles,
  Wind,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ChartSkeleton,
  EmptyState,
  ErrorBanner,
  PageHeader,
  SectionHeader,
  Skeleton,
  StatCard,
  StatCardSkeleton,
} from '../../components/ui';
import { WellnessGauge } from '../../components/WellnessGauge';
import { aiService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { WeeklyReportDto } from '../../types/aiProfile';
import { extractApiError } from '../../utils/helpers';

interface BreakdownPoint {
  date: string;
  day_label: string;
  steps_total: number;
  hydration_ml: number;
  sleep_hours: number;
  daily_score: number;
}

interface FullWeeklyReport extends WeeklyReportDto {
  scores?: {
    heart_rate: number;
    blood_pressure: number;
    spo2: number;
    sleep: number;
    hydration: number;
    activity: number;
  };
  daily_breakdown?: BreakdownPoint[];
  metrics?: {
    heart_rate_avg?: string;
    heart_rate_status?: string;
    bp_avg?: string;
    bp_status?: string;
    spo2_avg?: string;
    spo2_status?: string;
    sleep_quality?: string;
    sleep_status?: string;
    hydration_total?: string;
    hydration_status?: string;
    activity_steps?: string;
    activity_status?: string;
    workout_count?: number;
  };
}

export function WeeklyReportPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [report, setReport] = useState<FullWeeklyReport | null>(null);

  const loadReport = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await aiService.getWeeklyReport({ user_id: user.id, email: user.email });
      if (res.data?.success) {
        setReport((res.data.data as FullWeeklyReport) ?? null);
      } else {
        const msg = 'Unable to compute weekly health report from server.';
        console.error('[VitalSync Weekly Report] Invalid payload:', res.data);
        setErrorBanner(msg);
      }
    } catch (err) {
      const msg = extractApiError(err, 'Failed to fetch weekly clinical report.');
      console.error('[VitalSync Weekly Report] Fetch error:', msg, err);
      setErrorBanner(msg);
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const breakdown = Array.isArray(report?.daily_breakdown)
    ? report.daily_breakdown.map((d) => ({
        date: d?.date ?? '',
        day_label: d?.day_label ?? '--',
        steps_total: Number(d?.steps_total ?? 0) || 0,
        hydration_ml: Number(d?.hydration_ml ?? 0) || 0,
        sleep_hours: Number(d?.sleep_hours ?? 0) || 0,
        daily_score: Number(d?.daily_score ?? 0) || 0,
      }))
    : [];
  const hasStepsData = breakdown.some((d) => d.steps_total > 0);
  const hasHydrationData = breakdown.some((d) => d.hydration_ml > 0);
  const keyFindings = Array.isArray(report?.executive_summary?.key_findings)
    ? report.executive_summary.key_findings
    : [];
  const recommendations = Array.isArray(report?.executive_summary?.recommendations)
    ? report.executive_summary.recommendations
    : [];

  return (
    <div className="space-y-6 print:space-y-4">
      <PageHeader
        title="Weekly Clinical Health Report"
        subtitle={
          report
            ? `Aggregated period: ${report.week_start_date} to ${report.week_end_date}`
            : 'Comprehensive 7-day biometric, sleep, hydration, and activity synthesis'
        }
        onBack={() => navigate('/ai')}
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button size="sm" variant="secondary" leftIcon={<Printer className="w-4 h-4" />} onClick={() => window.print()}>
              Print / Save PDF
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadReport()} disabled={loading}>
              Recompute
            </Button>
          </div>
        }
      />

      {errorBanner && <ErrorBanner message={errorBanner} onRetry={() => void loadReport()} />}

      {/* Executive Summary Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="flex flex-col items-center justify-center text-center gap-3">
          {loading ? (
            <div className="w-full flex flex-col items-center gap-3 py-4">
              <Skeleton className="w-28 h-28 rounded-full" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-40" />
            </div>
          ) : (
            <>
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 to-purple-950 flex flex-col items-center gap-2">
                <WellnessGauge score={report?.wellness_score ?? 0} />
                <Badge tone="purple">{report?.category_label || 'Weekly Index'}</Badge>
              </div>
              <div>
                <h3 className="font-bold text-sm">Overall 7-Day Score</h3>
                <p className="text-xs text-[var(--vs-text-muted)]">
                  Tier: {(report?.performance_category || 'N/A').toUpperCase()} · {report?.metrics?.workout_count ?? 0} workout(s)
                </p>
              </div>
            </>
          )}
        </Card>

        <Card className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--vs-primary)]" />
            <h3 className="font-bold text-base">Executive Clinical Summary</h3>
          </div>
          {loading ? (
            <div className="space-y-2.5">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ) : !report ? (
            <EmptyState
              compact
              icon={<Sparkles className="w-5 h-5" />}
              title="No Weekly Report Data"
              description="Log vitals, sleep, hydration, meals, or workouts to generate your 7-day report."
              actionLabel="Recompute Report"
              onAction={() => void loadReport()}
            />
          ) : (
            <>
              <p className="text-sm text-[var(--vs-text-secondary)] leading-relaxed">
                {report.executive_summary?.summary ||
                  report.summary_text ||
                  'No narrative summary generated for this period yet.'}
              </p>

              {keyFindings.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--vs-text-muted)]">
                    Key Clinical Findings
                  </p>
                  <ul className="space-y-1.5">
                    {keyFindings.map((finding, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-[var(--vs-text-secondary)]">
                        <CheckCircle2 className="w-4 h-4 text-[var(--vs-primary)] shrink-0 mt-0.5" />
                        <span>{finding}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {recommendations.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] space-y-1.5">
                  <p className="text-xs font-bold text-[var(--vs-primary)]">Actionable Recommendations</p>
                  <ul className="list-disc list-inside text-xs text-[var(--vs-text-secondary)] space-y-1">
                    {recommendations.map((rec, idx) => (
                      <li key={idx}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </Card>
      </div>

      {/* 6 Pillar Breakdown */}
      <div>
        <SectionHeader title="Vital & Lifestyle Pillar Scores" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            <>
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </>
          ) : (
            <>
              <StatCard
                label="Heart Rate"
                value={report?.metrics?.heart_rate_avg || '-- BPM'}
                badge={`${report?.metrics?.heart_rate_status || 'No Data'} (${report?.scores?.heart_rate ?? 0}/100)`}
                badgeTone={(report?.scores?.heart_rate ?? 0) >= 80 ? 'optimal' : 'neutral'}
                icon={<HeartPulse className="w-5 h-5" />}
              />
              <StatCard
                label="Blood Pressure"
                value={report?.metrics?.bp_avg || '--/--'}
                badge={`${report?.metrics?.bp_status || 'No Data'} (${report?.scores?.blood_pressure ?? 0}/100)`}
                badgeTone={(report?.scores?.blood_pressure ?? 0) >= 80 ? 'optimal' : 'neutral'}
                icon={<Activity className="w-5 h-5" />}
              />
              <StatCard
                label="SpO2"
                value={report?.metrics?.spo2_avg || '--%'}
                badge={`${report?.metrics?.spo2_status || 'No Data'} (${report?.scores?.spo2 ?? 0}/100)`}
                badgeTone={(report?.scores?.spo2 ?? 0) >= 80 ? 'info' : 'neutral'}
                icon={<Wind className="w-5 h-5" />}
              />
              <StatCard
                label="Sleep"
                value={report?.metrics?.sleep_quality || '--'}
                subtext={report?.metrics?.sleep_status}
                badge={`Score ${report?.scores?.sleep ?? 0}/100`}
                badgeTone="purple"
                icon={<Moon className="w-5 h-5" />}
              />
              <StatCard
                label="Hydration"
                value={report?.metrics?.hydration_total || '0 ml'}
                badge={`${report?.metrics?.hydration_status || '0%'} (${report?.scores?.hydration ?? 0}/100)`}
                badgeTone="info"
                icon={<Droplets className="w-5 h-5" />}
              />
              <StatCard
                label="Physical Activity"
                value={report?.metrics?.activity_steps || '0 steps'}
                badge={`${report?.metrics?.activity_status || '0%'} (${report?.scores?.activity ?? 0}/100)`}
                badgeTone="optimal"
                icon={<Activity className="w-5 h-5" />}
              />
            </>
          )}
        </div>
      </div>

      {/* Daily Steps & Hydration Weekly Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <SectionHeader title="Daily Steps (7-Day Series)" />
          {loading ? (
            <ChartSkeleton />
          ) : !hasStepsData ? (
            <div className="h-52 flex items-center justify-center text-sm text-[var(--vs-text-muted)]">
              No daily step records logged in this weekly window.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdown} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="day_label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }} />
                  <Bar dataKey="steps_total" name="Steps" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <SectionHeader title="Daily Hydration (7-Day Series)" />
          {loading ? (
            <ChartSkeleton />
          ) : !hasHydrationData ? (
            <div className="h-52 flex items-center justify-center text-sm text-[var(--vs-text-muted)]">
              No daily hydration totals recorded in this weekly window.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdown} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="day_label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }} />
                  <Bar dataKey="hydration_ml" name="Water (ml)" fill="#0284C7" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
