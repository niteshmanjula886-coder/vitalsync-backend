import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Footprints,
  HeartPulse,
  Moon,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Wind,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  ErrorBanner,
  SectionHeader,
  Skeleton,
  StatCard,
  StatCardSkeleton,
  TableSkeleton,
  useToast,
  type TableColumn,
} from '../components/ui';
import { QuickLogVitalsDialog, type QuickVitalMode } from '../components/QuickLogVitalsDialog';
import { WellnessGauge } from '../components/WellnessGauge';
import { HeartRate7DayChart, Hydration7DayChart } from '../components/WeeklyCharts';
import {
  activityService,
  aiService,
  sleepHydrationService,
  vitalsService,
} from '../services';
import { useAuthStore } from '../store/AuthContext';
import type { ActivitySession } from '../types/activity';
import type { VitalsSummaryPreview } from '../types/auth';
import type { HydrationResponse, VitalReadingItem } from '../types/vitals';
import { getTodayDateString } from '../utils/env';
import { getDynamicGreeting } from '../utils/healthEvaluators';
import { extractApiError, getDisplayName } from '../utils/helpers';

function buildLiveOverviewSummary(
  s: VitalsSummaryPreview['summary'] | undefined,
  hydration: HydrationResponse['hydration'] | null | undefined,
  fallbackGoalSteps = 8000,
  fallbackGoalWater = 2000
): string {
  const parts: string[] = [];
  if (s?.heart_rate?.has_data) {
    parts.push(`Heart rate is ${s.heart_rate.bpm} BPM (${s.heart_rate.status}).`);
  }
  if (s?.spo2?.has_data) {
    parts.push(`SpO2 is ${s.spo2.percentage}% (${s.spo2.status}).`);
  }
  if (s?.blood_pressure?.has_data) {
    parts.push(`Blood pressure is ${s.blood_pressure.text} (${s.blood_pressure.status}).`);
  }
  const steps = s?.steps?.current ?? 0;
  const stepGoal = s?.steps?.goal || fallbackGoalSteps;
  parts.push(`Daily steps: ${steps.toLocaleString()} / ${stepGoal.toLocaleString()} steps.`);

  const water = hydration?.consumed_ml ?? s?.hydration?.consumed_ml ?? 0;
  const waterGoal = hydration?.target_ml ?? s?.hydration?.target_ml ?? fallbackGoalWater;
  parts.push(`Hydration: ${water.toLocaleString()} / ${waterGoal.toLocaleString()} ml.`);

  if (!s?.heart_rate?.has_data && !s?.spo2?.has_data && !s?.blood_pressure?.has_data) {
    parts.push("Click '+ Log Vital' to record today's Heart Rate, SpO2, or Blood Pressure.");
  }
  return parts.join(' ');
}

function isOverviewSyncedWithVitals(
  summaryText: string | undefined,
  s: VitalsSummaryPreview['summary'] | undefined
): boolean {
  if (!summaryText || !s) return Boolean(summaryText);
  if (!s.spo2?.has_data && /(?:spo2|oxygen)[^.]{0,35}?\d{2,3}\s*%/i.test(summaryText)) return false;
  if (s.spo2?.has_data) {
    const mSp = summaryText.match(/(?:spo2|oxygen)[^.]{0,35}?(\d{2,3})\s*%/i);
    if (mSp && Number(mSp[1]) !== s.spo2.percentage) return false;
  }
  if (!s.heart_rate?.has_data && /\b\d{2,3}\s*bpm\b/i.test(summaryText)) return false;
  if (s.heart_rate?.has_data) {
    const mHr = summaryText.match(/(\d{2,3})\s*bpm\b/i);
    if (mHr && Number(mHr[1]) !== s.heart_rate.bpm) return false;
  }
  if (!s.blood_pressure?.has_data && /\b\d{2,3}\s*\/\s*\d{2,3}\s*mmhg\b/i.test(summaryText)) return false;
  const mSteps = summaryText.match(/([\d,]+)\s*(?:of|\/)\s*([\d,]+)\s*(?:daily\s+)?step/i);
  if (mSteps) {
    const citedSteps = Number(mSteps[1].replace(/,/g, ''));
    if (citedSteps !== (s.steps?.current ?? 0)) return false;
  }
  return true;
}

export function DashboardHomePage() {
  const { user, healthGoals, appSettings } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [logMode, setLogMode] = useState<QuickVitalMode | null>(null);
  const [loggingWater, setLoggingWater] = useState(false);

  const [vitalsSummary, setVitalsSummary] = useState<VitalsSummaryPreview | null>(null);
  const [activitySummary, setActivitySummary] = useState<{
    steps?: { current: number; goal: number; progress_percent: number };
    distance_km: number;
    calories_burned_kcal: { current: number; goal: number };
    active_minutes: { current: number; goal: number };
    sessions_count: number;
  } | null>(null);
  const [dailyInsight, setDailyInsight] = useState<{
    title: string;
    summary: string;
    actionable_advice?: string;
    actionableAdvice?: string;
  } | null>(null);
  const [insightError, setInsightError] = useState<string | null>(null);
  const [hydration, setHydration] = useState<HydrationResponse['hydration']>(null);
  const [hrTrend, setHrTrend] = useState<Array<{ day: string; bpm?: number | null; has_data: boolean }>>([]);
  const [recentReadings, setRecentReadings] = useState<VitalReadingItem[]>([]);
  const [recentSessions, setRecentSessions] = useState<ActivitySession[]>([]);

  const loadDashboard = useCallback(async (forceRefreshInsight = false) => {
    if (!user?.email) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorBanner(null);
    setInsightError(null);

    const id = { user_id: user.id, email: user.email };
    const today = getTodayDateString();

    const results = await Promise.allSettled([
      vitalsService.getSummary(id, today),
      activityService.getSummary(user.email, today),
      appSettings?.ai_insights !== false && user.id
        ? aiService.getDailyInsight(user.id, forceRefreshInsight)
        : Promise.resolve(null),
      sleepHydrationService.getHydration(id, today),
      vitalsService.getVitalAnalytics({ ...id, timeframe: 'week' }),
      vitalsService.getReadings({ ...id, limit: 8 }),
      activityService.getSessions(user.email, undefined, 5),
    ]);

    const [vRes, aRes, aiRes, hRes, hrTrendRes, rRes, sRes] = results;

    if (vRes.status === 'fulfilled') setVitalsSummary(vRes.value.data);
    else setErrorBanner(extractApiError(vRes.reason, 'Failed to sync vitals summary'));

    if (aRes.status === 'fulfilled') setActivitySummary(aRes.value.data.summary ?? null);

    if (appSettings?.ai_insights === false) {
      setDailyInsight(null);
    } else if (aiRes.status === 'fulfilled' && aiRes.value) {
      if (aiRes.value.data?.success) {
        setDailyInsight(aiRes.value.data.insight ?? null);
      } else {
        const msg = 'Daily AI insight returned an unexpected response.';
        console.warn('[VitalSync Home AI Insight]', msg);
        setInsightError(msg);
      }
    } else if (aiRes.status === 'rejected') {
      const msg = extractApiError(aiRes.reason, 'Unable to load daily AI clinical insight.');
      console.error('[VitalSync Home AI Insight] Error:', msg, aiRes.reason);
      setInsightError(msg);
    }

    if (hRes.status === 'fulfilled') setHydration(hRes.value.data.hydration ?? null);
    if (hrTrendRes.status === 'fulfilled') setHrTrend(hrTrendRes.value.data.data?.trend_days ?? []);
    if (rRes.status === 'fulfilled') setRecentReadings(rRes.value.data.readings ?? []);
    if (sRes.status === 'fulfilled') setRecentSessions(sRes.value.data.sessions ?? []);

    setLoading(false);
  }, [user?.id, user?.email, appSettings?.ai_insights]);

  const lastFetchRef = useRef<number>(0);

  useEffect(() => {
    lastFetchRef.current = Date.now();
    void loadDashboard();
  }, [loadDashboard]);

  // Cleanly resync step & vitals telemetry when returning to the browser tab
  useEffect(() => {
    const refreshIfStale = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastFetchRef.current < 10000) return;
      lastFetchRef.current = Date.now();
      void loadDashboard(false);
    };
    window.addEventListener('focus', refreshIfStale);
    document.addEventListener('visibilitychange', refreshIfStale);
    return () => {
      window.removeEventListener('focus', refreshIfStale);
      document.removeEventListener('visibilitychange', refreshIfStale);
    };
  }, [loadDashboard]);

  const handleQuickWater = async () => {
    if (!user?.email || loggingWater) return;
    setLoggingWater(true);
    try {
      await sleepHydrationService.logWater({
        email: user.email,
        amount_ml: 250,
        date_string: getTodayDateString(),
      });
      showToast({ title: 'Hydration Logged', description: '+250 ml added to today’s intake.', tone: 'success' });
      await loadDashboard(true);
    } catch (err) {
      showToast({ title: 'Unable to log water', description: extractApiError(err), tone: 'error' });
    } finally {
      setLoggingWater(false);
    }
  };

  const handleDeleteReading = async (readingId: number) => {
    if (!user?.email) return;
    try {
      await vitalsService.deleteReading(readingId, { user_id: user.id, email: user.email });
      showToast({ title: 'Reading Deleted', tone: 'info' });
      await loadDashboard(true);
    } catch (err) {
      showToast({ title: 'Delete Failed', description: extractApiError(err), tone: 'error' });
    }
  };

  const s = vitalsSummary?.summary;
  const effectiveSteps = Math.max(s?.steps?.current ?? 0, activitySummary?.steps?.current ?? 0);
  const effectiveStepGoal =
    (s?.steps?.goal && s.steps.goal > 0 ? s.steps.goal : 0) ||
    (activitySummary?.steps?.goal && activitySummary.steps.goal > 0 ? activitySummary.steps.goal : 0) ||
    healthGoals?.target_steps ||
    8000;
  const effectiveStepProgress =
    effectiveStepGoal > 0 ? Math.min(100, Math.floor((effectiveSteps / effectiveStepGoal) * 100)) : 0;
  const effectiveDistanceKm = Math.max(
    activitySummary?.distance_km ?? 0,
    s?.steps?.distance_km ?? 0,
    effectiveSteps > 0 ? Number((effectiveSteps * 0.00076).toFixed(2)) : 0
  );
  const effectiveCaloriesBurned = Math.max(
    activitySummary?.calories_burned_kcal?.current ?? 0,
    s?.steps?.calories_kcal ?? 0,
    effectiveSteps > 0 ? Math.floor(effectiveSteps * 0.04) : 0
  );
  const effectiveActiveMinutes = Math.max(
    activitySummary?.active_minutes?.current ?? 0,
    effectiveSteps > 0 ? Math.floor(effectiveSteps / 100) : 0
  );

  const overviewSynced = isOverviewSyncedWithVitals(dailyInsight?.summary, s);
  const resolvedOverviewText =
    dailyInsight?.summary && overviewSynced
      ? dailyInsight.summary
      : buildLiveOverviewSummary(s, hydration, healthGoals?.target_steps ?? 8000, healthGoals?.target_water_ml ?? 2000);
  const wellnessScore = vitalsSummary?.wellness_score ?? 0;
  const wellnessStatus = vitalsSummary?.wellness_status || 'No data recorded';

  const readingCols: Array<TableColumn<VitalReadingItem>> = [
    {
      key: 'type',
      header: 'Metric',
      render: (r) => <span className="font-semibold capitalize">{r.reading_type.replace('_', ' ')}</span>,
    },
    {
      key: 'value',
      header: 'Value',
      render: (r) => (
        <span className="font-bold tabular-nums text-[var(--vs-primary)]">
          {r.value_text || (r.value_secondary ? `${r.value_numeric}/${r.value_secondary}` : r.value_numeric)}{' '}
          {r.unit || ''}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <Badge tone="optimal">{r.status_label || 'Recorded'}</Badge>,
    },
    {
      key: 'recorded_at',
      header: 'Recorded',
      render: (r) => <span className="text-xs text-[var(--vs-text-muted)]">{r.recorded_at}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => void handleDeleteReading(r.id)}
          className="p-1.5 rounded-lg text-[var(--vs-critical)] hover:bg-[var(--vs-critical-bg)]"
          title="Delete reading"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  const activityCols: Array<TableColumn<ActivitySession>> = [
    {
      key: 'type',
      header: 'Activity',
      render: (r) => <span className="font-semibold capitalize">{r.activity_type.toLowerCase()}</span>,
    },
    {
      key: 'dist',
      header: 'Distance',
      render: (r) => <span className="tabular-nums">{r.distance_km.toFixed(2)} km</span>,
    },
    {
      key: 'dur',
      header: 'Duration',
      render: (r) => <span className="tabular-nums">{r.duration_formatted || `${Math.round(r.duration_seconds / 60)}m`}</span>,
    },
    {
      key: 'cal',
      header: 'Calories',
      align: 'right',
      render: (r) => <span className="font-semibold tabular-nums">{r.calories_burned} kcal</span>,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {getDynamicGreeting()}, {getDisplayName(user)}
          </h1>
          <p className="text-sm text-[var(--vs-text-muted)] mt-0.5">
            Here&apos;s your live health telemetry · Goal: {healthGoals?.primary_goal || user?.primary_goal || 'Improve Fitness'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadDashboard(true)}
          >
            Refresh
          </Button>
          <Button size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => setLogMode('heart_rate')}>
            Log Vital
          </Button>
        </div>
      </div>

      {errorBanner && (
        <ErrorBanner
          message={errorBanner}
          onRetry={() => void loadDashboard()}
          onDismiss={() => setErrorBanner(null)}
        />
      )}

      {/* Hero Row: Wellness Gauge + Daily AI Clinical Insight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div
          onClick={() => navigate('/reports/weekly')}
          className="lg:col-span-5 rounded-3xl p-6 bg-[var(--vs-wellness-bg)] text-white cursor-pointer flex items-center gap-5 shadow-lg hover:opacity-95 transition-opacity"
        >
          <WellnessGauge score={wellnessScore} />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-purple-200">Wellness Score</p>
            <h2 className="text-lg font-bold truncate">{wellnessStatus}</h2>
            <p className="text-xs text-purple-200/90">
              {wellnessScore > 0 ? `Daily score: ${wellnessScore}/100 · View Weekly Report →` : 'Open Weekly Report →'}
            </p>
          </div>
        </div>

        <Card className="lg:col-span-7 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--vs-mint)] text-[var(--vs-primary)] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold">{dailyInsight?.title || 'Daily AI Clinical Insight'}</h3>
                <p className="text-xs text-[var(--vs-text-muted)]">Telemetry-grounded overview</p>
              </div>
            </div>
            <Button size="sm" onClick={() => navigate('/ai/chat')}>
              Ask AI
            </Button>
          </div>

          {loading ? (
            <div className="space-y-2 py-1">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          ) : appSettings?.ai_insights === false ? (
            <p className="text-sm text-[var(--vs-text-secondary)] leading-relaxed">
              Personalized AI insights are disabled in Privacy &amp; Security settings.
            </p>
          ) : insightError && !dailyInsight ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-xs">
              <span className="text-amber-800 dark:text-amber-200">{insightError}</span>
              <Button size="sm" variant="outline" onClick={() => void loadDashboard()}>
                Retry Insight
              </Button>
            </div>
          ) : (
            <p className="text-sm text-[var(--vs-text-secondary)] leading-relaxed">
              {resolvedOverviewText}
            </p>
          )}

          {!loading && (dailyInsight?.actionableAdvice || dailyInsight?.actionable_advice) && (
            <div className="px-3.5 py-2 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] text-xs font-medium text-[var(--vs-primary)]">
              Tip: {dailyInsight?.actionableAdvice || dailyInsight?.actionable_advice}
            </div>
          )}
        </Card>
      </div>

      {/* 4 Core Biometric KPI Cards */}
      <div className="space-y-3">
        <SectionHeader
          title="Your Vitals"
          description="Live biometrics synced with MySQL"
          action={
            <Button variant="ghost" size="sm" onClick={() => navigate('/vitals')}>
              View all →
            </Button>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
          ) : (
            <>
              <StatCard
                label="Heart Rate"
                value={s?.heart_rate?.has_data ? `${s.heart_rate.bpm} BPM` : '-- BPM'}
                badge={s?.heart_rate?.status || 'Tap to log'}
                badgeTone={s?.heart_rate?.has_data ? 'optimal' : 'neutral'}
                icon={<HeartPulse className="w-5 h-5" />}
                actionSlot={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLogMode('heart_rate');
                    }}
                  >
                    + Log
                  </Button>
                }
                onClick={() => navigate('/vitals/heart-rate')}
              />

              <StatCard
                label="Blood Oxygen (SpO2)"
                value={s?.spo2?.has_data ? `${s.spo2.percentage}%` : '--%'}
                badge={s?.spo2?.status || 'Tap to log'}
                badgeTone={s?.spo2?.has_data ? 'optimal' : 'neutral'}
                icon={<Wind className="w-5 h-5" />}
                actionSlot={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLogMode('spo2');
                    }}
                  >
                    + Log
                  </Button>
                }
                onClick={() => navigate('/vitals/spo2')}
              />

              <StatCard
                label="Blood Pressure"
                value={s?.blood_pressure?.has_data ? s.blood_pressure.text : '--/-- mmHg'}
                badge={s?.blood_pressure?.status || 'Tap to log'}
                badgeTone={s?.blood_pressure?.has_data ? 'optimal' : 'neutral'}
                icon={<Activity className="w-5 h-5" />}
                actionSlot={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLogMode('blood_pressure');
                    }}
                  >
                    + Log
                  </Button>
                }
                onClick={() => navigate('/vitals/blood-pressure')}
              />

              <StatCard
                label="Daily Steps"
                value={effectiveSteps.toLocaleString()}
                subtext={`Goal: ${effectiveStepGoal.toLocaleString()} steps`}
                badge={`${effectiveStepProgress}% goal`}
                badgeTone={effectiveStepProgress >= 80 ? 'optimal' : 'info'}
                icon={<Footprints className="w-5 h-5" />}
                onClick={() => navigate('/vitals/steps')}
              />
            </>
          )}
        </div>
      </div>

      {/* Activity, Sleep & Hydration Overview Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card onClick={() => navigate('/activity/start')} className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">Today&apos;s Activity</h3>
            <Activity className="w-4 h-4 text-[var(--vs-primary)]" />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-[var(--vs-surface-alt)]">
              <p className="text-[11px] text-[var(--vs-text-muted)]">Distance</p>
              <p className="font-bold text-sm tabular-nums mt-0.5">{effectiveDistanceKm.toFixed(2)} km</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--vs-surface-alt)]">
              <p className="text-[11px] text-[var(--vs-text-muted)]">Calories</p>
              <p className="font-bold text-sm tabular-nums mt-0.5">{effectiveCaloriesBurned}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--vs-surface-alt)]">
              <p className="text-[11px] text-[var(--vs-text-muted)]">Minutes</p>
              <p className="font-bold text-sm tabular-nums mt-0.5">{effectiveActiveMinutes}m</p>
            </div>
          </div>
          <p className="text-xs font-semibold text-[var(--vs-primary)]">Open Outdoor GPS Tracker →</p>
        </Card>

        <Card onClick={() => navigate('/vitals/sleep')} className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">Sleep Summary</h3>
            <Moon className="w-4 h-4 text-[var(--vs-stage-rem)]" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums">{s?.sleep?.duration_formatted || '--'}</p>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--vs-text-muted)]">
              Score: {s?.sleep?.sleep_score ? `${s.sleep.sleep_score}%` : '--'}
            </span>
            <Badge tone={s?.sleep?.sleep_score ? 'purple' : 'neutral'}>{s?.sleep?.quality || 'No record'}</Badge>
          </div>
        </Card>

        <Card onClick={() => navigate('/vitals/hydration')} className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">Hydration Intake</h3>
            <Button
              size="sm"
              variant="secondary"
              loading={loggingWater}
              onClick={(e) => {
                e.stopPropagation();
                void handleQuickWater();
              }}
            >
              +250 ml
            </Button>
          </div>
          <p className="text-2xl font-extrabold tabular-nums">
            {hydration?.consumed_ml ?? s?.hydration?.consumed_ml ?? 0}{' '}
            <span className="text-xs font-medium text-[var(--vs-text-muted)]">
              / {hydration?.target_ml ?? s?.hydration?.target_ml ?? 2000} ml
            </span>
          </p>
          <div className="h-2 rounded-full bg-[var(--vs-surface-alt)] overflow-hidden">
            <div
              className="h-full bg-sky-500 transition-all duration-300"
              style={{ width: `${Math.min(100, hydration?.progress_percent ?? s?.hydration?.progress_percent ?? 0)}%` }}
            />
          </div>
        </Card>
      </div>

      {/* 7-Day Real-Data Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="space-y-3">
          <SectionHeader
            title="7-Day Heart Rate Trend"
            description="Live readings from vitals_logs & vitals_readings"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/vitals/heart-rate')}>
                Details
              </Button>
            }
          />
          <HeartRate7DayChart data={hrTrend} />
        </Card>

        <Card className="space-y-3">
          <SectionHeader
            title="7-Day Hydration Intake"
            description="Daily volume vs daily water goal"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/vitals/hydration')}>
                Details
              </Button>
            }
          />
          <Hydration7DayChart data={hydration?.weekly_history ?? []} />
        </Card>
      </div>

      {/* Recent Records Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="space-y-3">
          <SectionHeader
            title="Recent Vital Readings"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/vitals')}>
                Manage All
              </Button>
            }
          />
          {loading ? (
            <TableSkeleton rows={4} />
          ) : (
            <DataTable
              columns={readingCols}
              data={recentReadings}
              rowKey={(r) => r.id}
              emptyTitle="No Vital Readings Logged"
              emptyDescription="Click '+ Log Vital' above to record your first heart rate, SpO2, or blood pressure reading."
            />
          )}
        </div>

        <div className="space-y-3">
          <SectionHeader
            title="Recent Activity Sessions"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/activity/history')}>
                History
              </Button>
            }
          />
          {loading ? (
            <TableSkeleton rows={4} />
          ) : (
            <DataTable
              columns={activityCols}
              data={recentSessions}
              rowKey={(r, i) => r.session_uuid || r.id || i}
              emptyTitle="No Outdoor Sessions Recorded"
              emptyDescription="Start a walk, run, ride, or outdoor workout to track GPS distance and pace."
            />
          )}
        </div>
      </div>

      {logMode && user?.email && (
        <QuickLogVitalsDialog
          open
          mode={logMode}
          userId={user.id}
          email={user.email}
          onClose={() => setLogMode(null)}
          onSaved={() => void loadDashboard(true)}
        />
      )}
    </div>
  );
}
