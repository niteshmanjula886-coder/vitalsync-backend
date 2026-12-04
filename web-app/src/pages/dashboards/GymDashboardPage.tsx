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
  Apple,
  Calendar,
  Dumbbell,
  Flame,
  History,
  ListChecks,
  RefreshCw,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ChartSkeleton,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorBanner,
  PageHeader,
  SectionHeader,
  StatCard,
  StatCardSkeleton,
  TableSkeleton,
  useToast,
  type TableColumn,
} from '../../components/ui';
import { gymService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { GymNutritionLogDto, WorkoutSessionDto } from '../../types/gymNutrition';
import { VS_AXIS_TICK, VS_TOOLTIP_STYLE } from '../../utils/chartTheme';
import { getTodayDateString } from '../../utils/env';
import { extractApiError } from '../../utils/helpers';

interface GymDayComparison {
  date: string;
  day_label: string;
  date_formatted: string;
  workouts_count: number;
  splits_trained: string;
  volume_kg: number;
  calories_burned: number;
  calories_in: number;
  protein_g: number;
  net_calories: number;
}

interface GymAnalyticsPayload {
  daily_workouts_count?: number;
  daily_splits_trained?: string;
  daily_volume_kg?: number;
  daily_sets?: number;
  daily_duration_mins?: number;
  daily_calories_burned?: number;
  daily_calories_in?: number;
  daily_protein_g?: number;
  daily_net_energy?: number;
  current_streak_days?: number;
  last_7_days_comparison?: GymDayComparison[];
}

export function GymDashboardPage() {
  const { user, healthGoals } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [selectedDate, setSelectedDate] = useState(getTodayDateString());
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<GymAnalyticsPayload | null>(null);
  const [workouts, setWorkouts] = useState<WorkoutSessionDto[]>([]);
  const [gymMeals, setGymMeals] = useState<GymNutritionLogDto[]>([]);

  const [deleteItem, setDeleteItem] = useState<{
    kind: 'workout' | 'meal';
    id: number;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadGymDashboard = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const id = { user_id: user.id, email: user.email, date: selectedDate };
      const [anRes, wkRes, nutRes] = await Promise.allSettled([
        gymService.getGymAnalytics(id),
        gymService.getGymWorkouts(id),
        gymService.getGymNutrition({
          ...id,
          target_calories: healthGoals?.target_calories ?? 2200,
        }),
      ]);

      let fails = 0;
      if (anRes.status === 'fulfilled' && anRes.value.data.success) {
        setAnalytics((anRes.value.data.data as GymAnalyticsPayload) ?? null);
      } else {
        fails++;
      }

      if (wkRes.status === 'fulfilled' && wkRes.value.data.success) {
        setWorkouts(wkRes.value.data.workout_sessions ?? []);
      } else {
        fails++;
      }

      if (nutRes.status === 'fulfilled' && nutRes.value.data.success) {
        setGymMeals(nutRes.value.data.meals ?? []);
      } else {
        fails++;
      }

      if (fails >= 3) {
        setErrorBanner('Unable to reach Gym & Fitness backend endpoints.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load Gym Dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email, selectedDate, healthGoals?.target_calories]);

  useEffect(() => {
    void loadGymDashboard();
  }, [loadGymDashboard]);

  const handleConfirmDelete = async () => {
    if (!user?.id || !deleteItem) return;
    setDeleting(true);
    try {
      const payload = { user_id: user.id, email: user.email, id: deleteItem.id };
      const res =
        deleteItem.kind === 'workout'
          ? await gymService.deleteGymWorkout(payload)
          : await gymService.deleteGymNutrition(payload);

      if (res.data.success) {
        showToast({ title: `${deleteItem.kind === 'workout' ? 'Workout' : 'Nutrition entry'} deleted`, tone: 'success' });
        setDeleteItem(null);
        await loadGymDashboard();
      } else {
        showToast({ title: res.data.message || 'Delete failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Delete failed'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const workoutColumns: Array<TableColumn<WorkoutSessionDto>> = [
    {
      key: 'name',
      header: 'Session / Split',
      render: (w) => (
        <div>
          <p className="font-semibold">{w.name || w.split}</p>
          <p className="text-xs text-[var(--vs-text-muted)]">{w.split}</p>
        </div>
      ),
    },
    {
      key: 'duration',
      header: 'Duration',
      align: 'right',
      render: (w) => <span className="tabular-nums">{w.durationMinutes} min</span>,
    },
    {
      key: 'volume',
      header: 'Total Volume',
      align: 'right',
      render: (w) => <span className="font-bold tabular-nums">{w.totalVolumeKg.toLocaleString()} kg</span>,
    },
    {
      key: 'burn',
      header: 'Burned',
      align: 'right',
      render: (w) => <span className="tabular-nums">{w.estimatedCaloriesBurned} kcal</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (w) => {
        const numericId = Number(w.id);
        return Number.isFinite(numericId) ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              setDeleteItem({ kind: 'workout', id: numericId, label: w.name || w.split })
            }
            title="Delete workout"
          >
            <Trash2 className="w-4 h-4 text-[var(--vs-danger)]" />
          </Button>
        ) : null;
      },
    },
  ];

  const mealColumns: Array<TableColumn<GymNutritionLogDto>> = [
    {
      key: 'food',
      header: 'Food Description',
      render: (m) => (
        <div>
          <p className="font-semibold">{m.food_description}</p>
          <p className="text-xs text-[var(--vs-text-muted)] capitalize">{m.meal_type}</p>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      render: (m) => {
        const src = (m.source || 'USDA').toUpperCase();
        return <Badge tone={src.includes('IFCT') ? 'ifct' : 'usda'}>{src}</Badge>;
      },
    },
    {
      key: 'macros',
      header: 'Macros (P / C / F)',
      render: (m) => (
        <span className="text-xs tabular-nums text-[var(--vs-text-secondary)]">
          {m.protein_g}g • {m.carbs_g}g • {m.fats_g}g
        </span>
      ),
    },
    {
      key: 'kcal',
      header: 'Calories',
      align: 'right',
      render: (m) => <span className="font-bold tabular-nums">{m.calories} kcal</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (m) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            setDeleteItem({ kind: 'meal', id: m.id, label: m.food_description })
          }
          title="Delete nutrition entry"
        >
          <Trash2 className="w-4 h-4 text-[var(--vs-danger)]" />
        </Button>
      ),
    },
  ];

  const trendDays = analytics?.last_7_days_comparison ?? [];
  const hasTrendVolume = trendDays.some((d) => d.volume_kg > 0 || d.calories_in > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gym & Strength Training Hub"
        subtitle="Track workout volume, streaks, calorie expenditure, and IFCT/USDA gym nutrition logs"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] px-3 py-1.5 text-sm">
              <Calendar className="w-4 h-4 text-[var(--vs-primary)]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-sm outline-none"
                aria-label="Filter gym date"
              />
            </div>
            <Button variant="secondary" size="sm" leftIcon={<ListChecks className="w-4 h-4" />} onClick={() => navigate('/gym/exercises')}>
              Exercise Library
            </Button>
            <Button variant="secondary" size="sm" leftIcon={<Apple className="w-4 h-4" />} onClick={() => navigate('/gym/nutrition')}>
              Gym Nutrition
            </Button>
            <Button variant="primary" size="sm" leftIcon={<Dumbbell className="w-4 h-4" />} onClick={() => navigate('/gym/splits')}>
              Workout Splits
            </Button>
            <Button variant="outline" size="sm" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadGymDashboard()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && <ErrorBanner message={errorBanner} onRetry={() => void loadGymDashboard()} />}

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
              label="Total Volume"
              value={`${(analytics?.daily_volume_kg ?? 0).toLocaleString()} kg`}
              subtext={`${analytics?.daily_workouts_count ?? workouts.length} session(s) • ${analytics?.daily_sets ?? 0} sets`}
              badge={analytics?.daily_splits_trained || 'Rest Day'}
              badgeTone={(analytics?.daily_volume_kg ?? 0) > 0 ? 'optimal' : 'neutral'}
              icon={<Dumbbell className="w-5 h-5" />}
            />
            <StatCard
              label="Calories Burned"
              value={`${(analytics?.daily_calories_burned ?? 0).toLocaleString()} kcal`}
              subtext={`Active time: ${analytics?.daily_duration_mins ?? 0} mins`}
              badge="Workout Output"
              badgeTone={(analytics?.daily_calories_burned ?? 0) > 0 ? 'warning' : 'neutral'}
              icon={<Flame className="w-5 h-5" />}
            />
            <StatCard
              label="Calories Intake"
              value={`${(analytics?.daily_calories_in ?? 0).toLocaleString()} kcal`}
              subtext={`Protein: ${analytics?.daily_protein_g ?? 0}g • Net: ${analytics?.daily_net_energy ?? 0} kcal`}
              badge="Gym Nutrition"
              badgeTone={(analytics?.daily_calories_in ?? 0) > 0 ? 'info' : 'neutral'}
              icon={<Zap className="w-5 h-5" />}
              onClick={() => navigate('/gym/nutrition')}
            />
            <StatCard
              label="Active Gym Streak"
              value={`${analytics?.current_streak_days ?? 0} Days`}
              subtext="Consecutive active training days"
              badge={(analytics?.current_streak_days ?? 0) >= 3 ? 'On Fire' : 'Consistency'}
              badgeTone={(analytics?.current_streak_days ?? 0) >= 3 ? 'optimal' : 'neutral'}
              icon={<Trophy className="w-5 h-5" />}
              onClick={() => navigate('/gym/history')}
            />
          </>
        )}
      </div>

      {/* 7-Day Gym Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <SectionHeader
            title="7-Day Training Volume (kg)"
            description="Daily resistance tonnage across the past 7 calendar days"
          />
          {loading ? (
            <ChartSkeleton />
          ) : !hasTrendVolume ? (
            <EmptyState
              compact
              icon={<Dumbbell className="w-5 h-5" />}
              title="No workout volume recorded"
              description="Launch a workout split to track resistance tonnage across the week."
              actionLabel="Choose Split"
              onAction={() => navigate('/gym/splits')}
            />
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendDays} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--vs-border)" vertical={false} />
                  <XAxis dataKey="day_label" tick={VS_AXIS_TICK} axisLine={false} tickLine={false} />
                  <YAxis tick={VS_AXIS_TICK} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0} kg`, 'Volume']}
                    contentStyle={VS_TOOLTIP_STYLE}
                  />
                  <Bar dataKey="volume_kg" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <SectionHeader
            title="7-Day Intake vs Burn (kcal)"
            description="Gym calorie intake vs workout energy expenditure"
          />
          {loading ? (
            <ChartSkeleton />
          ) : !hasTrendVolume ? (
            <EmptyState
              compact
              icon={<Flame className="w-5 h-5" />}
              title="No calorie comparison yet"
              description="Log meals or workouts to compare energy intake against calories burned."
              actionLabel="Log Gym Meal"
              onAction={() => navigate('/gym/nutrition')}
            />
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendDays} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--vs-border)" vertical={false} />
                  <XAxis dataKey="day_label" tick={VS_AXIS_TICK} axisLine={false} tickLine={false} />
                  <YAxis tick={VS_AXIS_TICK} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={VS_TOOLTIP_STYLE} />
                  <Bar dataKey="calories_in" name="Calories In" fill="#0284C7" radius={[6, 6, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="calories_burned" name="Burned" fill="#F97316" radius={[6, 6, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Logged Workouts & Gym Meals Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="space-y-3">
          <SectionHeader
            title={`Workouts on ${selectedDate}`}
            action={
              <Button size="sm" variant="outline" leftIcon={<History className="w-4 h-4" />} onClick={() => navigate('/gym/history')}>
                Full History →
              </Button>
            }
          />
          {loading ? (
            <TableSkeleton rows={4} />
          ) : (
            <DataTable
              columns={workoutColumns}
              data={workouts}
              rowKey={(w) => w.id}
              emptyTitle="No workouts logged on this date"
              emptyDescription="Select a date above or launch a workout split to begin logging sets and tonnage."
            />
          )}
        </div>

        <div className="space-y-3">
          <SectionHeader
            title={`Gym Meals on ${selectedDate}`}
            action={
              <Button size="sm" variant="outline" onClick={() => navigate('/gym/nutrition')}>
                Log IFCT / USDA Food →
              </Button>
            }
          />
          {loading ? (
            <TableSkeleton rows={4} />
          ) : (
            <DataTable
              columns={mealColumns}
              data={gymMeals}
              rowKey={(m) => m.id}
              emptyTitle="No gym nutrition entries on this date"
              emptyDescription="Analyze meals using VitalSync's IFCT-first + USDA macro classifier."
            />
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleteItem !== null}
        title={`Delete ${deleteItem?.kind === 'workout' ? 'workout' : 'nutrition entry'}?`}
        description={`Remove "${deleteItem?.label || ''}" from your records?`}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeleteItem(null)}
      />
    </div>
  );
}
