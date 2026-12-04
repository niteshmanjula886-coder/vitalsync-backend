import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Flame, Footprints, Info, MapPin, RefreshCw, Target, Timer } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  SectionHeader,
  StatCard,
  StatCardSkeleton,
  TextInput,
  useToast,
} from '../../components/ui';
import { activityService, aiService, vitalsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import { extractApiError } from '../../utils/helpers';

interface WeeklyDaySteps {
  day_label: string;
  steps_total: number;
}

export function StepCountDetailPage() {
  const { user, refreshUserBundle } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [savingGoal, setSavingGoal] = useState(false);
  const [syncingSteps, setSyncingSteps] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [currentSteps, setCurrentSteps] = useState(0);
  const [stepGoal, setStepGoal] = useState(8000);
  const [goalInput, setGoalInput] = useState('8000');
  const [stepsInput, setStepsInput] = useState('');
  const [weeklySteps, setWeeklySteps] = useState<WeeklyDaySteps[]>([]);

  const loadSteps = useCallback(async () => {
    if (!user?.email) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const [goalRes, sumRes, repRes] = await Promise.allSettled([
        activityService.getStepGoal(user.email),
        vitalsService.getSummary({ user_id: user.id, email: user.email }),
        aiService.getWeeklyReport({ user_id: user.id, email: user.email }),
      ]);

      let activeGoal = 8000;
      if (goalRes.status === 'fulfilled' && goalRes.value.data.success) {
        activeGoal = goalRes.value.data.daily_step_goal || 8000;
        setStepGoal(activeGoal);
        setGoalInput(String(activeGoal));
      }

      if (sumRes.status === 'fulfilled' && sumRes.value.data.success) {
        const s = sumRes.value.data.summary.steps;
        setCurrentSteps(s.current ?? 0);
        if (s.goal > 0 && goalRes.status !== 'fulfilled') {
          setStepGoal(s.goal);
          setGoalInput(String(s.goal));
        }
      }

      if (repRes.status === 'fulfilled' && repRes.value.data.success) {
        const data = repRes.value.data.data as { daily_breakdown?: WeeklyDaySteps[] } | undefined;
        setWeeklySteps(data?.daily_breakdown ?? []);
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load step tracking metrics.'));
    } finally {
      setLoading(false);
    }
  }, [user?.email, user?.id]);

  useEffect(() => {
    void loadSteps();
  }, [loadSteps]);

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    const goal = Number(goalInput);
    if (!Number.isInteger(goal) || goal < 1000 || goal > 100000) {
      showToast({ title: 'Step goal must be between 1,000 and 100,000 steps', tone: 'error' });
      return;
    }
    setSavingGoal(true);
    try {
      const res = await activityService.updateStepGoal({
        email: user.email,
        daily_step_goal: goal,
      });
      if (res.data.success) {
        setStepGoal(goal);
        showToast({ title: `Daily step goal set to ${goal.toLocaleString()}`, tone: 'success' });
        await Promise.all([loadSteps(), refreshUserBundle()]);
      } else {
        showToast({ title: 'Could not update step goal', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Step goal update failed'), tone: 'error' });
    } finally {
      setSavingGoal(false);
    }
  };

  const handleSyncSteps = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    const count = Number(stepsInput);
    if (!Number.isInteger(count) || count < 0 || count > 200000) {
      showToast({ title: 'Enter a valid step count between 0 and 200,000', tone: 'error' });
      return;
    }
    setSyncingSteps(true);
    try {
      const distanceKm = Number((count * 0.00078).toFixed(2));
      const caloriesKcal = Math.round(count * 0.045);
      const activeMins = Math.round(count / 100);
      const res = await activityService.syncDailySteps({
        email: user.email,
        step_count: count,
        target_steps: stepGoal,
        distance_km: distanceKm,
        calories_kcal: caloriesKcal,
        active_minutes: activeMins,
      });
      if (res.data.success) {
        showToast({ title: 'Daily steps synced to MySQL', tone: 'success' });
        setStepsInput('');
        await loadSteps();
      } else {
        showToast({ title: res.data.message || 'Step sync failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Step sync failed'), tone: 'error' });
    } finally {
      setSyncingSteps(false);
    }
  };

  const progressPct = stepGoal > 0 ? Math.min(100, Math.round((currentSteps / stepGoal) * 100)) : 0;
  const estDistance = (currentSteps * 0.00078).toFixed(2);
  const estCalories = Math.round(currentSteps * 0.045);
  const estMinutes = Math.round(currentSteps / 100);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Step Count & Daily Target"
        subtitle="Daily ambulatory progress, step goal configuration, and 7-day movement volume"
        onBack={() => navigate('/vitals')}
        actions={
          <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadSteps()} disabled={loading}>
            Refresh
          </Button>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadSteps()}>
            Retry
          </Button>
        </div>
      )}

      {/* Browser Sensor Notice */}
      <div className="rounded-2xl border border-sky-200 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/30 p-3.5 flex items-start gap-3 text-xs text-sky-900 dark:text-sky-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-600" />
        <p>
          Desktop and mobile web browsers do not expose Android&apos;s background hardware pedometer (`TYPE_STEP_COUNTER`). Steps synced from your VitalSync Android app appear automatically below, and you can log or update daily step totals manually here.
        </p>
      </div>

      {/* KPI Cards */}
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
              label="Today Steps"
              value={currentSteps.toLocaleString()}
              subtext={`Target: ${stepGoal.toLocaleString()} steps`}
              badge={`${progressPct}% goal`}
              badgeTone={progressPct >= 80 ? 'optimal' : 'info'}
              icon={<Footprints className="w-5 h-5" />}
            />
            <StatCard
              label="Est. Distance"
              value={`${estDistance} km`}
              subtext="Computed at 0.78 m stride"
              badge="Walking"
              badgeTone="neutral"
              icon={<MapPin className="w-5 h-5" />}
            />
            <StatCard
              label="Active Burn"
              value={`${estCalories} kcal`}
              subtext="Step-based energy burn"
              badge="Expenditure"
              badgeTone="warning"
              icon={<Flame className="w-5 h-5" />}
            />
            <StatCard
              label="Active Minutes"
              value={`${estMinutes} min`}
              subtext="Cadence estimate (~100 spm)"
              badge="Duration"
              badgeTone="purple"
              icon={<Timer className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      {/* Goal Progress Bar */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm">Daily Goal Progress</h3>
            <p className="text-xs text-[var(--vs-text-muted)]">
              {currentSteps.toLocaleString()} of {stepGoal.toLocaleString()} steps completed
            </p>
          </div>
          <Badge tone={progressPct >= 100 ? 'optimal' : 'info'}>{progressPct}%</Badge>
        </div>
        <div className="h-3.5 rounded-full bg-[var(--vs-surface-alt)] overflow-hidden">
          <div
            className="h-full bg-[var(--vs-primary)] rounded-full transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </Card>

      {/* Controls & Weekly Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-[var(--vs-primary)]" />
              <h3 className="font-bold text-sm">Edit Daily Step Goal</h3>
            </div>
            <form onSubmit={handleSaveGoal} className="space-y-3">
              <TextInput
                label="Daily Target (steps)"
                type="number"
                min={1000}
                max={100000}
                step={500}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                required
              />
              <Button type="submit" fullWidth loading={savingGoal}>
                Save Step Goal
              </Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <Footprints className="w-4 h-4 text-[var(--vs-primary)]" />
              <h3 className="font-bold text-sm">Sync Daily Steps</h3>
            </div>
            <form onSubmit={handleSyncSteps} className="space-y-3">
              <TextInput
                label="Today's Step Count"
                type="number"
                min={0}
                max={200000}
                value={stepsInput}
                onChange={(e) => setStepsInput(e.target.value)}
                placeholder="e.g. 6500"
                required
              />
              <Button type="submit" variant="secondary" fullWidth loading={syncingSteps}>
                Sync Steps to Backend
              </Button>
            </form>
          </Card>
        </div>

        <Card className="lg:col-span-2 space-y-3">
          <SectionHeader
            title="7-Day Step History"
            description="Daily ambulatory totals with dashed target goal line"
          />
          {weeklySteps.every((d) => d.steps_total === 0) ? (
            <div className="h-64 flex items-center justify-center text-sm text-[var(--vs-text-muted)] text-center px-6">
              No weekly step counts logged yet. Sync steps from your Android app or log today&apos;s count to populate this chart.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklySteps} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="day_label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${Number(val ?? 0).toLocaleString()} steps`, 'Steps']}
                    contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }}
                  />
                  <ReferenceLine y={stepGoal} stroke="#0F766E" strokeDasharray="4 4" />
                  <Bar dataKey="steps_total" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
