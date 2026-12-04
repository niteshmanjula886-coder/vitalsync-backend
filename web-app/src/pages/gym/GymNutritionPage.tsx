import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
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
import { Apple, Calendar, Flame, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  PageHeader,
  SectionHeader,
  SelectInput,
  StatCard,
  StatCardSkeleton,
  TableSkeleton,
  TextInput,
  useToast,
  type TableColumn,
} from '../../components/ui';
import { gymService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { GymNutritionLogDto, WeeklyNutritionTrendResponse } from '../../types/gymNutrition';
import { getTodayDateString } from '../../utils/env';
import { extractApiError } from '../../utils/helpers';

type TrendMetric = 'calories' | 'protein_g' | 'carbs_g' | 'fats_g';

export function GymNutritionPage() {
  const { user, healthGoals } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [selectedDate, setSelectedDate] = useState(getTodayDateString());
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [meals, setMeals] = useState<GymNutritionLogDto[]>([]);
  const [dayTotals, setDayTotals] = useState({
    calories: 0,
    protein: 0,
    carbs: 0,
    fats: 0,
    targetCalories: healthGoals?.target_calories ?? 2200,
  });

  const [trend, setTrend] = useState<WeeklyNutritionTrendResponse | null>(null);
  const [metricChip, setMetricChip] = useState<TrendMetric>('calories');
  const [activeTrendDay, setActiveTrendDay] = useState<string | null>(null);

  // Smart IFCT + USDA meal analyzer form
  const [mealType, setMealType] = useState('Breakfast');
  const [foodDesc, setFoodDesc] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<GymNutritionLogDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadGymNutrition = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const targetCal = healthGoals?.target_calories ?? 2200;
      const [dayRes, trendRes] = await Promise.allSettled([
        gymService.getGymNutrition({
          user_id: user.id,
          email: user.email,
          date: selectedDate,
          target_calories: targetCal,
        }),
        gymService.getWeeklyNutritionTrend({
          user_id: user.id,
          email: user.email,
          date: selectedDate,
          target_calories: targetCal,
        }),
      ]);

      if (dayRes.status === 'fulfilled' && dayRes.value.data.success) {
        const d = dayRes.value.data;
        setMeals(d.meals ?? []);
        setDayTotals({
          calories: d.total_calories ?? 0,
          protein: d.total_protein ?? 0,
          carbs: d.total_carbs ?? 0,
          fats: d.total_fats ?? 0,
          targetCalories: d.target_calories ?? targetCal,
        });
      } else {
        setErrorBanner('Unable to load gym nutrition records from backend.');
      }

      if (trendRes.status === 'fulfilled' && trendRes.value.data.success) {
        setTrend(trendRes.value.data);
        const daysList = trendRes.value.data.days;
        if (daysList?.length) {
          const today = daysList.find((x) => x.is_today);
          const fallbackDate = today?.date || daysList[daysList.length - 1].date;
          setActiveTrendDay((prev) => prev || fallbackDate);
        }
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load Gym Nutrition.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email, selectedDate, healthGoals?.target_calories]);

  useEffect(() => {
    void loadGymNutrition();
  }, [loadGymNutrition]);

  const handleAnalyzeAndLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !foodDesc.trim()) {
      showToast({ title: 'Describe foods with quantity (e.g. 2 idli, 150g paneer)', tone: 'error' });
      return;
    }

    setAnalyzing(true);
    try {
      const res = await gymService.analyzeAndLogNutrition({
        user_id: user.id,
        email: user.email,
        meal_type: mealType,
        food_description: foodDesc.trim(),
      });
      if (res.data.success) {
        showToast({ title: 'Meal analyzed via IFCT/USDA engine & logged!', tone: 'success' });
        setFoodDesc('');
        await loadGymNutrition();
      } else {
        showToast({ title: res.data.message || 'Analysis failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Meal classification failed'), tone: 'error' });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!user?.id || !deleteTarget) return;
    setDeleting(true);
    try {
      const res = await gymService.deleteGymNutrition({
        user_id: user.id,
        email: user.email,
        id: deleteTarget.id,
      });
      if (res.data.success) {
        showToast({ title: 'Meal entry removed', tone: 'success' });
        setDeleteTarget(null);
        await loadGymNutrition();
      } else {
        showToast({ title: res.data.message || 'Delete failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Delete failed'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const columns: Array<TableColumn<GymNutritionLogDto>> = [
    {
      key: 'food',
      header: 'Food Description',
      render: (m) => (
        <div>
          <p className="font-semibold">{m.food_description}</p>
          <p className="text-xs text-[var(--vs-text-muted)]">{m.meal_type}</p>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      render: (m) => {
        const src = (m.source || 'IFCT + USDA').toUpperCase();
        return <Badge tone={src.includes('IFCT') ? 'ifct' : 'usda'}>{src}</Badge>;
      },
    },
    {
      key: 'macros',
      header: 'Protein / Carbs / Fats',
      render: (m) => (
        <span className="text-xs tabular-nums">
          {m.protein_g}g P • {m.carbs_g}g C • {m.fats_g}g F
        </span>
      ),
    },
    {
      key: 'calories',
      header: 'Calories',
      align: 'right',
      render: (m) => <span className="font-bold tabular-nums">{m.calories} kcal</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (m) => (
        <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(m)}>
          <Trash2 className="w-4 h-4 text-[var(--vs-danger)]" />
        </Button>
      ),
    },
  ];

  const days = trend?.days ?? [];
  const targetForMetric =
    metricChip === 'calories'
      ? trend?.summary?.target_calories ?? 2200
      : metricChip === 'protein_g'
        ? trend?.summary?.target_protein_g ?? 120
        : metricChip === 'carbs_g'
          ? trend?.summary?.target_carbs_g ?? 240
          : trend?.summary?.target_fats_g ?? 65;

  const chartData = days.map((d) => ({
    ...d,
    axisLabel: `${d.day_short} ${d.date_num}`,
    metricVal: d[metricChip],
  }));

  const selectedDayMeta = days.find((d) => d.date === activeTrendDay) ?? days[days.length - 1];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gym Nutrition & Weekly Meal Trends"
        subtitle="Natural-language IFCT-first + USDA macro analyzer and 7-day intake adherence tracker"
        onBack={() => navigate('/gym')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] px-3 py-1.5 text-sm">
              <Calendar className="w-4 h-4 text-[var(--vs-primary)]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-sm outline-none"
                aria-label="Filter gym nutrition date"
              />
            </div>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadGymNutrition()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadGymNutrition()}>
            Retry
          </Button>
        </div>
      )}

      {/* Daily Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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
              label="Calories Today"
              value={`${dayTotals.calories} kcal`}
              subtext={`Target: ${dayTotals.targetCalories} kcal`}
              badge="Intake"
              badgeTone="info"
              icon={<Flame className="w-5 h-5" />}
            />
            <StatCard
              label="Protein"
              value={`${dayTotals.protein.toFixed(1)} g`}
              badge="IFCT + USDA"
              badgeTone="optimal"
              icon={<Apple className="w-5 h-5" />}
            />
            <StatCard
              label="Carbohydrates"
              value={`${dayTotals.carbs.toFixed(1)} g`}
              badge="Fuel"
              badgeTone="warning"
              icon={<Apple className="w-5 h-5" />}
            />
            <StatCard
              label="Fats"
              value={`${dayTotals.fats.toFixed(1)} g`}
              badge="Lipids"
              badgeTone="purple"
              icon={<Apple className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      {/* Analyzer Form + Weekly Meal Trends Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--vs-primary)]" />
            <h3 className="font-bold text-sm">Smart IFCT / USDA Meal Logger</h3>
          </div>
          <p className="text-xs text-[var(--vs-text-secondary)]">
            Supports regional aliases (&quot;idly&quot;, &quot;chapathi&quot;), portion units (`g`, `ml`, `cup`, `bowl`, `piece`), and comma-separated meals.
          </p>
          <form onSubmit={handleAnalyzeAndLog} className="space-y-3">
            <SelectInput
              label="Meal Type"
              value={mealType}
              onChange={(e) => setMealType(e.target.value)}
              options={[
                { value: 'Breakfast', label: 'Breakfast' },
                { value: 'Lunch', label: 'Lunch' },
                { value: 'Dinner', label: 'Dinner' },
                { value: 'Snacks', label: 'Snacks' },
              ]}
            />
            <TextInput
              label="Food Description & Quantities"
              value={foodDesc}
              onChange={(e) => setFoodDesc(e.target.value)}
              placeholder="e.g. 3 idli, 1 bowl sambar, 150g paneer"
              required
            />
            <Button type="submit" fullWidth leftIcon={<Plus className="w-4 h-4" />} loading={analyzing}>
              Analyze & Log Meal
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionHeader
              title="Weekly Meal Trends"
              description={trend?.summary?.ai_trend_insight || '7-day calorie & macronutrient adherence'}
            />
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'calories', label: 'Calories' },
                  { key: 'protein_g', label: 'Protein' },
                  { key: 'carbs_g', label: 'Carbs' },
                  { key: 'fats_g', label: 'Fats' },
                ] as const
              ).map((chip) => (
                <Button
                  key={chip.key}
                  size="sm"
                  variant={metricChip === chip.key ? 'primary' : 'outline'}
                  onClick={() => setMetricChip(chip.key)}
                >
                  {chip.label}
                </Button>
              ))}
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[var(--vs-text-muted)] text-center px-6">
              No weekly nutrition logs yet. Analyze and log a meal on the left to populate the Weekly Meal Trends chart.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 12, right: 12, left: -12, bottom: 18 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis
                    dataKey="axisLabel"
                    interval={0}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [
                      `${val ?? 0} ${metricChip === 'calories' ? 'kcal' : 'g'}`,
                      metricChip.replace('_g', '').toUpperCase(),
                    ]}
                    contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }}
                  />
                  <ReferenceLine y={targetForMetric} stroke="#0F766E" strokeDasharray="4 4" />
                  <Bar
                    dataKey="metricVal"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    onClick={(entry) => {
                      const rec = entry as unknown as { date?: string };
                      if (rec?.date) setActiveTrendDay(rec.date);
                    }}
                  >
                    {chartData.map((d) => (
                      <Cell
                        key={d.date}
                        cursor="pointer"
                        fill={
                          d.date === activeTrendDay
                            ? '#0F766E'
                            : d.metricVal > targetForMetric * 1.3
                              ? '#F97316'
                              : '#38BDF8'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {selectedDayMeta && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] text-xs">
              <span className="font-bold">
                {selectedDayMeta.day_label} ({selectedDayMeta.date}): {selectedDayMeta.calories} kcal
              </span>
              <span className="text-[var(--vs-text-secondary)]">
                P: {selectedDayMeta.protein_g}g • C: {selectedDayMeta.carbs_g}g • F: {selectedDayMeta.fats_g}g • {selectedDayMeta.meals_count} meal(s)
              </span>
            </div>
          )}
        </Card>
      </div>

      {/* Logged Meals Table */}
      <div className="space-y-3">
        <SectionHeader title={`Meals on ${selectedDate}`} />
        {loading ? (
          <TableSkeleton rows={4} />
        ) : (
          <DataTable
            columns={columns}
            data={meals}
            rowKey={(m) => m.id}
            emptyTitle="No gym nutrition logs on this date"
            emptyDescription="Use the IFCT + USDA meal logger above to record your meals."
          />
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete meal entry?"
        description={`Remove "${deleteTarget?.food_description || 'this entry'}" permanently?`}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
