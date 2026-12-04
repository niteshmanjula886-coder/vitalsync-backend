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
  Bot,
  Cpu,
  Database,
  Droplets,
  FileBarChart2,
  HeartPulse,
  MessageSquare,
  Moon,
  RefreshCw,
  Sparkles,
  Wind,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ChartSkeleton,
  DataTable,
  EmptyState,
  ErrorBanner,
  PageHeader,
  SectionHeader,
  Skeleton,
  StatCard,
  StatCardSkeleton,
  TableSkeleton,
  type TableColumn,
} from '../../components/ui';
import { WellnessGauge } from '../../components/WellnessGauge';
import { aiService, gymService, nutritionService, vitalsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { AiChatSessionDto, ContextualMetricEval, WeeklyReportDto } from '../../types/aiProfile';
import { VS_AXIS_TICK, VS_TOOLTIP_STYLE } from '../../utils/chartTheme';
import { getTodayDateString, resolveApiBaseUrl } from '../../utils/env';
import { extractApiError } from '../../utils/helpers';

interface WeeklyDayPoint {
  date: string;
  day_label: string;
  steps_total: number;
  hydration_ml: number;
  sleep_minutes: number;
  sleep_hours: number;
  daily_score: number;
}

interface ExtendedWeeklyReport extends WeeklyReportDto {
  scores?: {
    heart_rate: number;
    blood_pressure: number;
    spo2: number;
    sleep: number;
    hydration: number;
    activity: number;
  };
  daily_breakdown?: WeeklyDayPoint[];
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

interface LifestyleContextSnapshot {
  caloriesIn: number | null;
  calorieGoal: number;
  proteinGrams: number | null;
  mealsLogged: number;
  workoutsToday: number | null;
  workoutsThisWeek: number;
}

export function AiDashboardPage() {
  const { user, healthGoals, appSettings } = useAuthStore();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [refreshingInsight, setRefreshingInsight] = useState(false);
  const [loadingContextual, setLoadingContextual] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [dailyError, setDailyError] = useState<string | null>(null);
  const [contextualError, setContextualError] = useState<string | null>(null);
  const [lifestyle, setLifestyle] = useState<LifestyleContextSnapshot>({
    caloriesIn: null,
    calorieGoal: 2200,
    proteinGrams: null,
    mealsLogged: 0,
    workoutsToday: null,
    workoutsThisWeek: 0,
  });

  const [report, setReport] = useState<ExtendedWeeklyReport | null>(null);
  const [dailyInsight, setDailyInsight] = useState<{
    title: string;
    summary: string;
    actionable_advice?: string;
    actionableAdvice?: string;
    wellness_score?: number;
    wellnessScore?: number;
    modelUsed?: string;
    date: string;
  } | null>(null);
  const [contextualInsight, setContextualInsight] = useState<{
    score: number;
    status_headline?: string;
    status_title?: string;
    overall_tier?: string;
    summary: string;
    action_tip?: string;
    metric_evaluations?: ContextualMetricEval[];
    model_used?: string;
  } | null>(null);
  const [sessions, setSessions] = useState<AiChatSessionDto[]>([]);

  const loadAiHub = useCallback(
    async (refresh = false) => {
      if (!user?.id) {
        setLoading(false);
        return;
      }
      if (refresh) {
        setRefreshingInsight(true);
      } else {
        setLoading(true);
      }
      setErrorBanner(null);
      setDailyError(null);
      setContextualError(null);

      try {
        const id = { user_id: user.id, email: user.email };
        const today = getTodayDateString();
        const aiEnabled = appSettings?.ai_insights !== false;

        const [repRes, insRes, sessRes, sumRes, devRes, mealsRes, gymRes] = await Promise.allSettled([
          aiService.getWeeklyReport(id),
          aiEnabled ? aiService.getDailyInsight(user.id, refresh) : Promise.resolve(null),
          aiService.getSessions(id),
          vitalsService.getSummary(id),
          vitalsService.getConnectedDevices(id),
          nutritionService.getMeals(user.email, today),
          gymService.getGymAnalytics({ ...id, date: today }),
        ]);

        const failedServices: string[] = [];
        let weeklyReportData: ExtendedWeeklyReport | null = null;

        if (repRes.status === 'fulfilled' && repRes.value.data?.success) {
          weeklyReportData = (repRes.value.data.data as ExtendedWeeklyReport) ?? null;
          setReport(weeklyReportData);
        } else {
          const msg =
            repRes.status === 'rejected'
              ? extractApiError(repRes.reason, 'Weekly report endpoint unavailable')
              : 'Weekly report returned an invalid response';
          console.error('[VitalSync AI Insights] Weekly report load error:', msg);
          failedServices.push(`Weekly Report (${msg})`);
        }

        if (!aiEnabled) {
          setDailyInsight(null);
        } else if (insRes.status === 'fulfilled' && insRes.value && insRes.value.data?.success) {
          setDailyInsight(insRes.value.data.insight ?? null);
        } else {
          const msg =
            insRes.status === 'rejected'
              ? extractApiError(insRes.reason, 'Daily AI insight unavailable')
              : 'Daily AI insight returned an empty response';
          console.error('[VitalSync AI Insights] Daily insight error:', msg);
          setDailyError(msg);
          failedServices.push(`Daily Insight (${msg})`);
        }

        if (sessRes.status === 'fulfilled' && sessRes.value.data?.success) {
          setSessions(Array.isArray(sessRes.value.data.sessions) ? sessRes.value.data.sessions : []);
        } else {
          const msg =
            sessRes.status === 'rejected'
              ? extractApiError(sessRes.reason, 'AI chat sessions unavailable')
              : 'Unable to parse AI sessions list';
          console.warn('[VitalSync AI Insights] Sessions warning:', msg);
        }

        const mealTotals = mealsRes.status === 'fulfilled' && mealsRes.value.data?.success ? mealsRes.value.data.totals : null;
        const mealsCount =
          mealsRes.status === 'fulfilled' && mealsRes.value.data?.success && Array.isArray(mealsRes.value.data.meals)
            ? mealsRes.value.data.meals.length
            : 0;
        const gymAnalytics =
          gymRes.status === 'fulfilled' && gymRes.value.data?.success
            ? (gymRes.value.data.data as { daily_workouts_count?: number } | undefined)
            : null;

        setLifestyle({
          caloriesIn: mealTotals && Number.isFinite(Number(mealTotals.calories)) ? Number(mealTotals.calories) : null,
          calorieGoal: Number(mealTotals?.calorie_goal ?? healthGoals?.target_calories ?? 2200) || 2200,
          proteinGrams: mealTotals && Number.isFinite(Number(mealTotals.protein)) ? Number(mealTotals.protein) : null,
          mealsLogged: mealsCount,
          workoutsToday:
            gymAnalytics && Number.isFinite(Number(gymAnalytics.daily_workouts_count))
              ? Number(gymAnalytics.daily_workouts_count)
              : null,
          workoutsThisWeek: Number(weeklyReportData?.metrics?.workout_count ?? 0) || 0,
        });

        const vs = sumRes.status === 'fulfilled' && sumRes.value.data?.success ? sumRes.value.data.summary : null;
        // Browser runtime safely reads server-synced device state without requiring native Bluetooth hardware
        const btConnected =
          devRes.status === 'fulfilled' &&
          devRes.value.data?.success &&
          Array.isArray(devRes.value.data.devices) &&
          devRes.value.data.devices.some((d) => Boolean(d?.is_connected));

        if (aiEnabled) {
          setLoadingContextual(true);
          try {
            const ctxRes = await aiService.getContextualInsight({
              user_id: user.id,
              is_bt_connected: btConnected,
              hydration_ml: vs?.hydration?.consumed_ml,
              sleep_text: vs?.sleep?.duration_formatted,
              sleep_score: vs?.sleep?.sleep_score,
              steps: vs?.steps?.current,
              step_goal: vs?.steps?.goal ?? healthGoals?.target_steps ?? 8000,
              target_water_ml: vs?.hydration?.target_ml ?? healthGoals?.target_water_ml ?? 2500,
            });
            if (ctxRes.data?.success) {
              setContextualInsight(ctxRes.data);
            } else {
              const msg = 'Contextual AI engine returned an unsuccessful payload.';
              console.error('[VitalSync AI Insights] Contextual evaluation failed:', ctxRes.data);
              setContextualError(msg);
            }
          } catch (ctxErr) {
            const msg = extractApiError(ctxErr, 'Contextual AI analysis service is currently unreachable.');
            console.error('[VitalSync AI Insights] Contextual insight error:', {
              endpoint: `${resolveApiBaseUrl()}/ai/get_ai_insights.php`,
              message: msg,
              err: ctxErr,
            });
            setContextualError(msg);
          } finally {
            setLoadingContextual(false);
          }
        } else {
          setContextualInsight(null);
        }

        if (failedServices.length > 0) {
          setErrorBanner(
            `Some AI services could not load from ${resolveApiBaseUrl()}: ${failedServices[0]}`
          );
        }
      } catch (err) {
        const msg = extractApiError(err, 'Failed to load AI Analytics Hub.');
        console.error('[VitalSync AI Insights] Unexpected hub error:', msg, err);
        setErrorBanner(msg);
      } finally {
        setLoading(false);
        setRefreshingInsight(false);
      }
    },
    [user?.id, user?.email, appSettings?.ai_insights, healthGoals?.target_calories, healthGoals?.target_steps, healthGoals?.target_water_ml]
  );

  useEffect(() => {
    void loadAiHub(false);
  }, [loadAiHub]);

  const sessionColumns: Array<TableColumn<AiChatSessionDto>> = [
    {
      key: 'title',
      header: 'Conversation Thread',
      render: (row) => (
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[var(--vs-primary)] shrink-0" />
          <span className="font-semibold">{row.title || 'Health Consultation'}</span>
        </div>
      ),
    },
    {
      key: 'preview',
      header: 'Last Message',
      render: (row) => (
        <span className="text-xs text-[var(--vs-text-secondary)] line-clamp-1 max-w-md">
          {row.last_message || 'No messages yet'}
        </span>
      ),
    },
    {
      key: 'count',
      header: 'Messages',
      align: 'right',
      render: (row) => <Badge tone="neutral">{row.message_count ?? 0}</Badge>,
    },
    {
      key: 'updated',
      header: 'Last Activity',
      render: (row) => (
        <span className="text-xs text-[var(--vs-text-muted)]">
          {row.updated_at || row.created_at || '--'}
        </span>
      ),
    },
  ];

  const breakdown = Array.isArray(report?.daily_breakdown)
    ? report.daily_breakdown.map((d) => ({
        date: d?.date ?? '',
        day_label: d?.day_label ?? '--',
        steps_total: Number(d?.steps_total ?? 0) || 0,
        hydration_ml: Number(d?.hydration_ml ?? 0) || 0,
        sleep_minutes: Number(d?.sleep_minutes ?? 0) || 0,
        sleep_hours: Number(d?.sleep_hours ?? 0) || 0,
        daily_score: Number(d?.daily_score ?? 0) || 0,
      }))
    : [];
  const hasSleepChartData = breakdown.some((d) => d.sleep_hours > 0);
  const hasScoreChartData = breakdown.some((d) => d.daily_score > 0);

  const adviceText = dailyInsight?.actionableAdvice || dailyInsight?.actionable_advice;
  const recommendations = Array.isArray(report?.executive_summary?.recommendations)
    ? report.executive_summary.recommendations
    : [];
  const metricEvaluations = Array.isArray(contextualInsight?.metric_evaluations)
    ? contextualInsight.metric_evaluations
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Analytics & Weekly Trends"
        subtitle={
          report
            ? `Clinical report window: ${report.week_start_date} to ${report.week_end_date}`
            : '7-day wellness synthesis, contextual clinical guidance, and VitalSync SLM + RAG assistant'
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className={`w-4 h-4 ${refreshingInsight ? 'animate-spin' : ''}`} />}
              onClick={() => void loadAiHub(true)}
              disabled={refreshingInsight}
            >
              Regenerate Insight
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<FileBarChart2 className="w-4 h-4" />}
              onClick={() => navigate('/reports/weekly')}
            >
              Full Weekly Report
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Bot className="w-4 h-4" />}
              onClick={() => navigate('/ai/chat')}
            >
              Open AI Chat
            </Button>
          </div>
        }
      />

      {errorBanner && <ErrorBanner message={errorBanner} onRetry={() => void loadAiHub(false)} />}

      {/* Backend SLM + RAG Pipeline Info Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-alt)] px-4 py-3 flex items-center gap-3">
          <Cpu className="w-4 h-4 text-[var(--vs-primary)] shrink-0" />
          <p className="text-[var(--vs-text-secondary)]">
            <strong className="text-[var(--vs-text-primary)]">SLM Engine:</strong> Local Ollama{' '}
            <code>qwen2.5:1.5b</code> + deterministic clinical fallback hosted strictly on the PHP server.
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-alt)] px-4 py-3 flex items-center gap-3">
          <Database className="w-4 h-4 text-[var(--vs-primary)] shrink-0" />
          <p className="text-[var(--vs-text-secondary)]">
            <strong className="text-[var(--vs-text-primary)]">RAG Pipeline:</strong> Live MySQL telemetry grounding +{' '}
            <code>ai_knowledge_base</code> FULLTEXT &amp; REGEXP keyword retrieval.
          </p>
        </div>
      </div>

      {/* Top Row: Weekly Wellness Score + AI Daily Insight */}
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
                <WellnessGauge
                  score={report?.wellness_score ?? dailyInsight?.wellnessScore ?? dailyInsight?.wellness_score ?? 0}
                />
                <Badge tone="purple">{report?.category_label || 'Weekly Index'}</Badge>
              </div>
              <div>
                <h3 className="font-bold text-sm">7-Day Wellness Index</h3>
                <p className="text-xs text-[var(--vs-text-secondary)] mt-0.5">
                  {report?.logged_sleep_days ?? 0} sleep nights · {lifestyle.workoutsThisWeek} workouts logged
                </p>
              </div>
            </>
          )}
        </Card>

        <Card className="lg:col-span-2 flex flex-col justify-between gap-4">
          {loading || refreshingInsight ? (
            <div className="space-y-3 py-2">
              <div className="flex items-center gap-2">
                <Skeleton className="w-9 h-9 rounded-xl" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          ) : appSettings?.ai_insights === false ? (
            <EmptyState
              compact
              icon={<Sparkles className="w-5 h-5" />}
              title="AI Insights Disabled"
              description="Personalized AI insights are disabled in your Privacy & Security settings."
              actionLabel="Review Privacy Settings"
              onAction={() => navigate('/profile/privacy')}
            />
          ) : dailyError && !dailyInsight ? (
            <div className="space-y-3">
              <ErrorBanner
                message={`Daily AI Insight unavailable: ${dailyError}`}
                onRetry={() => void loadAiHub(true)}
              />
              {report?.executive_summary?.summary && (
                <p className="text-xs text-[var(--vs-text-secondary)] leading-relaxed">
                  <strong>Weekly fallback overview:</strong> {report.executive_summary.summary}
                </p>
              )}
            </div>
          ) : !dailyInsight && !report?.executive_summary?.summary && !report?.summary_text ? (
            <EmptyState
              compact
              icon={<Sparkles className="w-5 h-5" />}
              title="No AI Daily Insight Yet"
              description="Log meals, sleep, workouts, or vitals — then tap Generate to synthesize today’s insight."
              actionLabel="Generate Daily Insight"
              onAction={() => void loadAiHub(true)}
            />
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[var(--vs-primary)] flex items-center justify-center">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base">
                        {dailyInsight?.title || 'AI Clinical Health Insight'}
                      </h3>
                      <p className="text-xs text-[var(--vs-text-muted)]">
                        {dailyInsight?.date || 'Today'}
                        {dailyInsight?.modelUsed ? ` • ${dailyInsight.modelUsed}` : ''}
                      </p>
                    </div>
                  </div>
                  <Badge tone="info">VitalSync AI</Badge>
                </div>
                <p className="text-sm text-[var(--vs-text-secondary)] leading-relaxed">
                  {dailyInsight?.summary ||
                    report?.executive_summary?.summary ||
                    report?.summary_text ||
                    'Log vitals, activity, sleep, or nutrition to generate personalized AI clinical guidance.'}
                </p>
                {adviceText && (
                  <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] text-xs text-[var(--vs-text-primary)]">
                    <span className="font-bold text-[var(--vs-primary)]">Recommended Action: </span>
                    {adviceText}
                  </div>
                )}
              </div>
              {recommendations.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {recommendations.slice(0, 3).map((rec, i) => (
                    <Badge key={i} tone="neutral">
                      {rec}
                    </Badge>
                  ))}
                </div>
              )}
            </>
          )}
        </Card>
      </div>

      {/* Safe Daily Nutrition, Sleep & Workout Telemetry Context */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div
          onClick={() => navigate('/nutrition')}
          className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] px-4 py-3 cursor-pointer hover:border-[var(--vs-primary)]/40 transition-colors"
        >
          <p className="text-[var(--vs-text-muted)] font-semibold uppercase tracking-wide">Today&apos;s Nutrition</p>
          <p className="text-sm font-bold mt-1 tabular-nums">
            {lifestyle.caloriesIn !== null && lifestyle.mealsLogged > 0
              ? `${Math.round(lifestyle.caloriesIn).toLocaleString()} / ${lifestyle.calorieGoal.toLocaleString()} kcal`
              : 'Not logged today'}
          </p>
          <p className="text-[var(--vs-text-secondary)] mt-0.5">
            {lifestyle.proteinGrams !== null && lifestyle.mealsLogged > 0
              ? `${Math.round(lifestyle.proteinGrams)}g protein · ${lifestyle.mealsLogged} meal(s)`
              : 'Optional — log meals to enrich AI diet advice'}
          </p>
        </div>
        <div
          onClick={() => navigate('/vitals/sleep')}
          className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] px-4 py-3 cursor-pointer hover:border-[var(--vs-primary)]/40 transition-colors"
        >
          <p className="text-[var(--vs-text-muted)] font-semibold uppercase tracking-wide">Weekly Sleep</p>
          <p className="text-sm font-bold mt-1">{report?.metrics?.sleep_quality || 'No sleep logged'}</p>
          <p className="text-[var(--vs-text-secondary)] mt-0.5">
            {report?.logged_sleep_days ? `${report.logged_sleep_days} nights in current 7-day window` : 'Log sleep hours for recovery scoring'}
          </p>
        </div>
        <div
          onClick={() => navigate('/gym')}
          className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] px-4 py-3 cursor-pointer hover:border-[var(--vs-primary)]/40 transition-colors"
        >
          <p className="text-[var(--vs-text-muted)] font-semibold uppercase tracking-wide">Strength & Workouts</p>
          <p className="text-sm font-bold mt-1 tabular-nums">
            {lifestyle.workoutsToday !== null && lifestyle.workoutsToday > 0
              ? `${lifestyle.workoutsToday} session(s) today`
              : `${lifestyle.workoutsThisWeek} session(s) this week`}
          </p>
          <p className="text-[var(--vs-text-secondary)] mt-0.5">
            {lifestyle.workoutsThisWeek > 0 ? 'Synced with Gym & Activity modules' : 'No workout sessions logged yet'}
          </p>
        </div>
      </div>

      {/* Live Contextual Multi-Metric Clinical Evaluation (ai/get_ai_insights.php) */}
      {(loading || loadingContextual) ? (
        <Card className="space-y-3">
          <Skeleton className="h-5 w-60" />
          <Skeleton className="h-4 w-full" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        </Card>
      ) : contextualError ? (
        <ErrorBanner
          message={`Live Contextual AI Evaluation failed: ${contextualError}`}
          onRetry={() => void loadAiHub(false)}
        />
      ) : contextualInsight ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-base">
                {contextualInsight.status_headline || contextualInsight.status_title || 'Live Contextual AI Evaluation'}
              </h3>
              <p className="text-xs text-[var(--vs-text-muted)]">
                Score: {Number(contextualInsight.score ?? 0)}/100
                {contextualInsight.model_used ? ` • Engine: ${contextualInsight.model_used}` : ''}
              </p>
            </div>
            {contextualInsight.overall_tier && (
              <Badge
                tone={
                  contextualInsight.overall_tier === 'OPTIMAL'
                    ? 'optimal'
                    : contextualInsight.overall_tier === 'CRITICAL' || contextualInsight.overall_tier === 'ALERT'
                      ? 'critical'
                      : 'warning'
                }
              >
                {contextualInsight.overall_tier}
              </Badge>
            )}
          </div>

          <p className="text-sm text-[var(--vs-text-secondary)] leading-relaxed">
            {contextualInsight.summary || 'No detailed contextual evaluation text returned yet.'}
          </p>

          {metricEvaluations.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {metricEvaluations.map((ev, i) => (
                <div
                  key={`${ev.metric || 'metric'}-${i}`}
                  className="p-3 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-alt)] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--vs-text-muted)]">{ev.metric || 'Metric'}</span>
                    <Badge
                      tone={
                        (ev.severity ?? 0) >= 3
                          ? 'critical'
                          : (ev.severity ?? 0) === 2
                            ? 'warning'
                            : 'optimal'
                      }
                    >
                      {ev.status || 'Evaluated'}
                    </Badge>
                  </div>
                  <p className="font-bold text-sm">{ev.value || '--'}</p>
                </div>
              ))}
            </div>
          )}

          {contextualInsight.action_tip && (
            <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 text-xs">
              <span className="font-bold text-[var(--vs-primary)]">Clinical Focus Tip: </span>
              {contextualInsight.action_tip}
            </div>
          )}
        </Card>
      ) : appSettings?.ai_insights !== false ? (
        <EmptyState
          compact
          icon={<Bot className="w-5 h-5" />}
          title="Contextual AI Evaluation Ready"
          description="Record steps, water, sleep, or manual vitals to view multi-metric clinical scoring."
          actionLabel="Refresh Analysis"
          onAction={() => void loadAiHub(false)}
        />
      ) : null}

      {/* 6 Clinical Pillar Cards */}
      <div>
        <SectionHeader
          title="7-Day Clinical Pillar Averages"
          description="Computed weekly aggregates across cardiovascular, respiratory, recovery, and lifestyle pillars"
        />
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
                label="Heart Rate (7-Day Avg)"
                value={report?.metrics?.heart_rate_avg || '-- BPM'}
                badge={report?.metrics?.heart_rate_status || 'No Data'}
                badgeTone={(report?.scores?.heart_rate ?? 0) >= 80 ? 'optimal' : 'neutral'}
                icon={<HeartPulse className="w-5 h-5" />}
                onClick={() => navigate('/vitals/heart-rate')}
              />
              <StatCard
                label="Blood Pressure (7-Day Avg)"
                value={report?.metrics?.bp_avg || '--/--'}
                badge={report?.metrics?.bp_status || 'No Data'}
                badgeTone={(report?.scores?.blood_pressure ?? 0) >= 80 ? 'optimal' : 'neutral'}
                icon={<Activity className="w-5 h-5" />}
                onClick={() => navigate('/vitals/blood-pressure')}
              />
              <StatCard
                label="SpO2 (7-Day Avg)"
                value={report?.metrics?.spo2_avg || '--%'}
                badge={report?.metrics?.spo2_status || 'No Data'}
                badgeTone={(report?.scores?.spo2 ?? 0) >= 80 ? 'info' : 'neutral'}
                icon={<Wind className="w-5 h-5" />}
                onClick={() => navigate('/vitals/spo2')}
              />
              <StatCard
                label="Sleep Quality"
                value={report?.metrics?.sleep_quality || '--'}
                subtext={report?.metrics?.sleep_status}
                badge={`Score: ${report?.scores?.sleep ?? 0}%`}
                badgeTone={(report?.scores?.sleep ?? 0) >= 75 ? 'purple' : 'neutral'}
                icon={<Moon className="w-5 h-5" />}
                onClick={() => navigate('/vitals/sleep')}
              />
              <StatCard
                label="Weekly Hydration"
                value={report?.metrics?.hydration_total || '0 ml'}
                badge={report?.metrics?.hydration_status || '0% of goal'}
                badgeTone={(report?.scores?.hydration ?? 0) >= 75 ? 'info' : 'neutral'}
                icon={<Droplets className="w-5 h-5" />}
                onClick={() => navigate('/vitals/hydration')}
              />
              <StatCard
                label="Weekly Activity"
                value={report?.metrics?.activity_steps || '0 steps'}
                badge={report?.metrics?.activity_status || '0% of goal'}
                badgeTone={(report?.scores?.activity ?? 0) >= 75 ? 'optimal' : 'neutral'}
                icon={<Activity className="w-5 h-5" />}
                onClick={() => navigate('/vitals/steps')}
              />
            </>
          )}
        </div>
      </div>

      {/* 7-Day Sleep & Daily Score Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <SectionHeader
            title="7-Day Sleep Duration Trend"
            description="Nightly sleep hours recorded across the current 7-day window"
          />
          {loading ? (
            <ChartSkeleton />
          ) : !hasSleepChartData ? (
            <EmptyState
              compact
              icon={<Moon className="w-5 h-5" />}
              title="No 7-day sleep logs yet"
              description="Log nightly sleep durations to inspect restorative hours across the week."
              actionLabel="Log Sleep"
              onAction={() => navigate('/vitals/sleep')}
            />
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdown} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--vs-border)" vertical={false} />
                  <XAxis dataKey="day_label" tick={VS_AXIS_TICK} axisLine={false} tickLine={false} />
                  <YAxis tick={VS_AXIS_TICK} axisLine={false} tickLine={false} unit="h" />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0} hrs`, 'Sleep']}
                    contentStyle={VS_TOOLTIP_STYLE}
                  />
                  <Bar dataKey="sleep_hours" fill="#7C3AED" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <SectionHeader
            title="7-Day Daily Wellness Score"
            description="Composite daily score computed from steps, hydration, and sleep adherence"
          />
          {loading ? (
            <ChartSkeleton />
          ) : !hasScoreChartData ? (
            <EmptyState
              compact
              icon={<Sparkles className="w-5 h-5" />}
              title="No daily wellness scores yet"
              description="Track daily steps and water intake to plot your 7-day wellness curve."
            />
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdown} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--vs-border)" vertical={false} />
                  <XAxis dataKey="day_label" tick={VS_AXIS_TICK} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={VS_AXIS_TICK} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0}/100`, 'Daily Score']}
                    contentStyle={VS_TOOLTIP_STYLE}
                  />
                  <Bar dataKey="daily_score" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* AI Chat Sessions Table */}
      <div className="space-y-3">
        <SectionHeader
          title="Recent AI Health Conversations"
          description="Continue an existing clinical conversation or start a fresh thread"
          action={
            <Button size="sm" variant="primary" onClick={() => navigate('/ai/chat')}>
              Open AI Assistant →
            </Button>
          }
        />
        {loading ? (
          <TableSkeleton rows={4} />
        ) : (
          <DataTable
            columns={sessionColumns}
            data={sessions.slice(0, 8)}
            rowKey={(s) => s.id}
            onRowClick={() => navigate('/ai/chat')}
            emptyTitle="No AI conversations yet"
            emptyDescription="Start an interactive AI Health Assistant chat to ask questions about your vitals or trends."
          />
        )}
      </div>
    </div>
  );
}
