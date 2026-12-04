import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Apple, CheckCircle2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  SectionHeader,
  SelectInput,
  StatCardSkeleton,
  TextInput,
  useToast,
} from '../../components/ui';
import { nutritionService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { FoodItem, MealCategory } from '../../types/gymNutrition';
import { getTodayDateString } from '../../utils/env';
import { extractApiError } from '../../utils/helpers';

export function FoodDetailPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const stateFood = (location.state as { food?: FoodItem } | null)?.food ?? null;

  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [food, setFood] = useState<FoodItem | null>(stateFood);
  const [loading, setLoading] = useState(!stateFood);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [servings, setServings] = useState('1');
  const [mealCategory, setMealCategory] = useState<MealCategory>('LUNCH');
  const [dateString, setDateString] = useState(getTodayDateString());
  const [logging, setLogging] = useState(false);

  const resolveFood = useCallback(async () => {
    if (food || !user?.email || !id) return;
    setLoading(true);
    try {
      const res = await nutritionService.getFoods(user.email);
      if (res.data.success) {
        const match = (res.data.foods ?? []).find(
          (f) => String(f.id) === decodeURIComponent(id) || String(f.db_id) === id
        );
        if (match) setFood(match);
        else setErrorBanner('Food entry not found in IFCT / USDA catalog.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Could not load food details.'));
    } finally {
      setLoading(false);
    }
  }, [food, user?.email, id]);

  useEffect(() => {
    void resolveFood();
  }, [resolveFood]);

  const multiplier = Math.max(0.1, Number(servings) || 1);
  const scaledCalories = food ? Math.round(food.calories * multiplier) : 0;
  const scaledProtein = food ? Number((food.proteinGrams * multiplier).toFixed(1)) : 0;
  const scaledCarbs = food ? Number((food.carbsGrams * multiplier).toFixed(1)) : 0;
  const scaledFat = food ? Number((food.fatGrams * multiplier).toFixed(1)) : 0;

  const handleLogMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !food) return;

    setLogging(true);
    try {
      const res = await nutritionService.logMeal({
        email: user.email,
        foodId: food.id,
        category: mealCategory,
        quantity: multiplier,
        calculatedCalories: scaledCalories,
        calculatedProtein: scaledProtein,
        calculatedCarbs: scaledCarbs,
        calculatedFat: scaledFat,
        dateString,
      });
      if (res.data.success) {
        showToast({ title: `Logged ${food.name} to ${mealCategory}`, tone: 'success' });
        navigate('/nutrition');
      } else {
        showToast({ title: res.data.message || 'Could not log meal', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Meal logging failed'), tone: 'error' });
    } finally {
      setLogging(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Food Macro Details" onBack={() => navigate('/nutrition/search')} />
        <StatCardSkeleton />
      </div>
    );
  }

  if (errorBanner || !food) {
    return (
      <div className="space-y-4">
        <PageHeader title="Food Macro Details" onBack={() => navigate('/nutrition/search')} />
        <Card className="p-6 text-center space-y-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">
            {errorBanner || 'Food item unavailable.'}
          </p>
          <Button size="sm" onClick={() => navigate('/nutrition/search')}>
            Back to Food Search
          </Button>
        </Card>
      </div>
    );
  }

  const src = (food.source || 'IFCT').toUpperCase();

  return (
    <div className="space-y-6">
      <PageHeader
        title={food.name}
        subtitle={`Reference basis: ${food.servingSizeAmount} ${food.servingUnit} • Dietary: ${food.category}`}
        onBack={() => navigate('/nutrition/search')}
        actions={
          <Badge tone={src.includes('IFCT') ? 'ifct' : src.includes('CUSTOM') ? 'purple' : 'usda'}>
            {src}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 space-y-5">
          <SectionHeader
            title="Scaled Macronutrient Preview"
            description={`Showing values for ${multiplier} × (${food.servingSizeAmount} ${food.servingUnit})`}
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-4 rounded-2xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)]">
              <p className="text-xs text-[var(--vs-text-muted)]">Calories</p>
              <p className="text-2xl font-extrabold tabular-nums mt-1">{scaledCalories}</p>
              <p className="text-[11px] text-[var(--vs-text-muted)]">kcal</p>
            </div>
            <div className="p-4 rounded-2xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)]">
              <p className="text-xs text-[var(--vs-text-muted)]">Protein</p>
              <p className="text-2xl font-extrabold tabular-nums mt-1 text-emerald-600">{scaledProtein}g</p>
              <p className="text-[11px] text-[var(--vs-text-muted)]">grams</p>
            </div>
            <div className="p-4 rounded-2xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)]">
              <p className="text-xs text-[var(--vs-text-muted)]">Carbs</p>
              <p className="text-2xl font-extrabold tabular-nums mt-1 text-amber-600">{scaledCarbs}g</p>
              <p className="text-[11px] text-[var(--vs-text-muted)]">grams</p>
            </div>
            <div className="p-4 rounded-2xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)]">
              <p className="text-xs text-[var(--vs-text-muted)]">Fats</p>
              <p className="text-2xl font-extrabold tabular-nums mt-1 text-purple-600">{scaledFat}g</p>
              <p className="text-[11px] text-[var(--vs-text-muted)]">grams</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {[0.5, 1, 1.5, 2, 3].map((preset) => (
              <Button
                key={preset}
                type="button"
                size="sm"
                variant={Number(servings) === preset ? 'primary' : 'outline'}
                onClick={() => setServings(String(preset))}
              >
                {preset}× serving
              </Button>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Apple className="w-4 h-4 text-[var(--vs-primary)]" />
            <h3 className="font-bold text-sm">Log Portion to Meal</h3>
          </div>
          <form onSubmit={handleLogMeal} className="space-y-4">
            <TextInput
              label={`Servings (${food.servingSizeAmount} ${food.servingUnit} each)`}
              type="number"
              min={0.1}
              max={20}
              step="0.1"
              value={servings}
              onChange={(e) => setServings(e.target.value)}
              required
            />
            <SelectInput
              label="Meal Slot"
              value={mealCategory}
              onChange={(e) => setMealCategory(e.target.value as MealCategory)}
              options={[
                { value: 'BREAKFAST', label: 'Breakfast' },
                { value: 'LUNCH', label: 'Lunch' },
                { value: 'DINNER', label: 'Dinner' },
                { value: 'SNACKS', label: 'Snacks' },
              ]}
            />
            <TextInput
              label="Date"
              type="date"
              value={dateString}
              onChange={(e) => setDateString(e.target.value)}
              required
            />
            <Button type="submit" fullWidth leftIcon={<CheckCircle2 className="w-4 h-4" />} loading={logging}>
              Log to {mealCategory}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
