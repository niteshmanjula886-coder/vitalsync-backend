import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Apple,
  Beef,
  Calendar,
  Coffee,
  Cookie,
  Flame,
  RefreshCw,
  Salad,
  Settings2,
  Trash2,
  Utensils,
  Wheat,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  ErrorBanner,
  PageHeader,
  SectionHeader,
  StatCard,
  StatCardSkeleton,
  TableSkeleton,
  useToast,
  type TableColumn,
} from '../../components/ui';
import { nutritionService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { MealCategory, MealEntryDto, NutritionGoalDto } from '../../types/gymNutrition';
import { getTodayDateString } from '../../utils/env';
import { extractApiError } from '../../utils/helpers';

const MEAL_CATEGORIES: Array<{
  key: MealCategory;
  label: string;
  icon: typeof Coffee;
}> = [
  { key: 'BREAKFAST', label: 'Breakfast', icon: Coffee },
  { key: 'LUNCH', label: 'Lunch', icon: Salad },
  { key: 'DINNER', label: 'Dinner', icon: Utensils },
  { key: 'SNACKS', label: 'Snacks', icon: Cookie },
];

export function NutritionDashboardPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [selectedDate, setSelectedDate] = useState(getTodayDateString());
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [totals, setTotals] = useState<{
    calories: number;
    calorie_goal: number;
    protein: number;
    protein_goal: number;
    carbs: number;
    carbs_goal: number;
    fat: number;
    fat_goal: number;
  } | null>(null);
  const [goals, setGoals] = useState<NutritionGoalDto | null>(null);
  const [meals, setMeals] = useState<MealEntryDto[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<MealEntryDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadNutrition = useCallback(async () => {
    if (!user?.email) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const [mealsRes, goalsRes] = await Promise.allSettled([
        nutritionService.getMeals(user.email, selectedDate),
        nutritionService.getGoals(user.email),
      ]);

      let fails = 0;
      if (mealsRes.status === 'fulfilled' && mealsRes.value.data.success) {
        setTotals(mealsRes.value.data.totals ?? null);
        setMeals(mealsRes.value.data.meals ?? []);
      } else {
        fails++;
      }

      if (goalsRes.status === 'fulfilled' && goalsRes.value.data.success) {
        setGoals(goalsRes.value.data.nutrition_goal ?? null);
      }

      if (fails > 0) {
        setErrorBanner('Unable to load daily nutrition records from backend.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load Nutrition Dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [user?.email, selectedDate]);

  useEffect(() => {
    void loadNutrition();
  }, [loadNutrition]);

  const handleConfirmDelete = async () => {
    if (!user?.email || !deleteTarget) return;
    setDeleting(true);
    try {
      const res = await nutritionService.deleteMeal(user.email, deleteTarget.id);
      if (res.data.success) {
        showToast({ title: 'Meal entry deleted', tone: 'success' });
        setDeleteTarget(null);
        await loadNutrition();
      } else {
        showToast({ title: res.data.message || 'Delete failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Delete failed'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const mealColumns: Array<TableColumn<MealEntryDto>> = [
    {
      key: 'food',
      header: 'Food Item',
      render: (m) => (
        <div>
          <p className="font-semibold">{m.foodItem?.name || 'Food Entry'}</p>
          <p className="text-xs text-[var(--vs-text-muted)]">
            {m.quantity} × {m.foodItem?.servingSizeAmount ?? 1} {m.foodItem?.servingUnit ?? 'serving'}
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Meal Slot',
      render: (m) => <Badge tone="neutral">{m.category}</Badge>,
    },
    {
      key: 'source',
      header: 'Source',
      render: (m) => {
        const src = (m.foodItem?.source || 'USDA').toUpperCase();
        return <Badge tone={src.includes('IFCT') ? 'ifct' : 'usda'}>{src}</Badge>;
      },
    },
    {
      key: 'macros',
      header: 'P / C / F',
      render: (m) => (
        <span className="text-xs tabular-nums text-[var(--vs-text-secondary)]">
          {Math.round(m.calculatedProtein)}g / {Math.round(m.calculatedCarbs)}g / {Math.round(m.calculatedFat)}g
        </span>
      ),
    },
    {
      key: 'calories',
      header: 'Calories',
      align: 'right',
      render: (m) => <span className="font-bold tabular-nums">{Math.round(m.calculatedCalories)} kcal</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (m) => (
        <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(m)} title="Delete meal">
          <Trash2 className="w-4 h-4 text-[var(--vs-danger)]" />
        </Button>
      ),
    },
  ];

  const calGoal = totals?.calorie_goal ?? goals?.dailyCalorieTarget ?? 2000;
  const protGoal = totals?.protein_goal ?? goals?.dailyProteinTarget ?? 120;
  const carbGoal = totals?.carbs_goal ?? goals?.dailyCarbsTarget ?? 240;
  const fatGoal = totals?.fat_goal ?? goals?.dailyFatTarget ?? 65;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nutrition & Macros Hub"
        subtitle="Daily calorie balance, macro targets, and IFCT + USDA meal tracking"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] px-3 py-1.5 text-sm">
              <Calendar className="w-4 h-4 text-[var(--vs-primary)]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-sm outline-none"
                aria-label="Filter nutrition date"
              />
            </div>
            <Button variant="secondary" size="sm" leftIcon={<Settings2 className="w-4 h-4" />} onClick={() => navigate('/nutrition/goals')}>
              Macro Goals
            </Button>
            <Button variant="primary" size="sm" leftIcon={<Apple className="w-4 h-4" />} onClick={() => navigate('/nutrition/search')}>
              Add Food
            </Button>
            <Button variant="outline" size="sm" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadNutrition()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && <ErrorBanner message={errorBanner} onRetry={() => void loadNutrition()} />}

      {/* Daily Macro KPI Cards */}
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
              label="Calories Consumed"
              value={`${Math.round(totals?.calories ?? 0).toLocaleString()} kcal`}
              subtext={`Daily target: ${Math.round(calGoal).toLocaleString()} kcal`}
              badge={`${calGoal > 0 ? Math.round(((totals?.calories ?? 0) / calGoal) * 100) : 0}%`}
              badgeTone="info"
              icon={<Flame className="w-5 h-5" />}
            />
            <StatCard
              label="Protein"
              value={`${Math.round(totals?.protein ?? 0)} g`}
              subtext={`Goal: ${Math.round(protGoal)} g`}
              badge={`${protGoal > 0 ? Math.round(((totals?.protein ?? 0) / protGoal) * 100) : 0}%`}
              badgeTone="optimal"
              icon={<Beef className="w-5 h-5" />}
            />
            <StatCard
              label="Carbohydrates"
              value={`${Math.round(totals?.carbs ?? 0)} g`}
              subtext={`Goal: ${Math.round(carbGoal)} g`}
              badge={`${carbGoal > 0 ? Math.round(((totals?.carbs ?? 0) / carbGoal) * 100) : 0}%`}
              badgeTone="warning"
              icon={<Wheat className="w-5 h-5" />}
            />
            <StatCard
              label="Fats"
              value={`${Math.round(totals?.fat ?? 0)} g`}
              subtext={`Goal: ${Math.round(fatGoal)} g`}
              badge={goals?.dietaryPreference || 'Balanced'}
              badgeTone="purple"
              icon={<Apple className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      {/* 4 Meal Slot Summary Cards */}
      <div>
        <SectionHeader
          title="Meal Breakdown by Category"
          description="Calories and meal counts logged per daily slot"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {MEAL_CATEGORIES.map(({ key, label, icon: Icon }) => {
            const slotMeals = meals.filter((m) => m.category === key);
            const slotCalories = Math.round(
              slotMeals.reduce((sum, m) => sum + (m.calculatedCalories || 0), 0)
            );
            return (
              <Card
                key={key}
                onClick={() => navigate('/nutrition/search')}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--vs-surface-alt)] text-[var(--vs-primary)] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-sm">{label}</p>
                    <p className="text-xs text-[var(--vs-text-muted)]">
                      {slotMeals.length} item{slotMeals.length === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                <p className="font-extrabold text-sm tabular-nums">{slotCalories} kcal</p>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Meals Log DataTable */}
      <div className="space-y-3">
        <SectionHeader
          title={`Logged Meals (${selectedDate})`}
          action={
            <Button size="sm" variant="outline" onClick={() => navigate('/gym/nutrition')}>
              Switch to Gym Nutrition →
            </Button>
          }
        />
        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <DataTable
            columns={mealColumns}
            data={meals}
            rowKey={(m) => m.id}
            emptyTitle="No meals logged for this date"
            emptyDescription="Click 'Add Food' above to search IFCT & USDA foods and log a meal."
          />
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Remove logged meal?"
        description={`Delete "${deleteTarget?.foodItem?.name || 'this meal'}" from ${selectedDate}?`}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
