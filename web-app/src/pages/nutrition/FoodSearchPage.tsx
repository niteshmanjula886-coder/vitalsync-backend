import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Apple, Plus, RefreshCw, Search } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  PageHeader,
  SelectInput,
  StatCardSkeleton,
  TextInput,
  useToast,
} from '../../components/ui';
import { nutritionService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { FoodCategory, FoodItem } from '../../types/gymNutrition';
import { extractApiError } from '../../utils/helpers';

export function FoodSearchPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const requestSeqRef = useRef(0);

  // Add custom food dialog
  const [addOpen, setAddOpen] = useState(false);
  const [foodName, setFoodName] = useState('');
  const [foodCategory, setFoodCategory] = useState<FoodCategory>('VEG');
  const [servingAmount, setServingAmount] = useState('100');
  const [servingUnit, setServingUnit] = useState('g');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [saving, setSaving] = useState(false);

  const searchFoods = useCallback(async () => {
    if (!user?.email) return;
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await nutritionService.getFoods(
        user.email,
        query.trim() || undefined,
        category || undefined
      );
      if (seq !== requestSeqRef.current) return;
      if (res.data.success) {
        setFoods(res.data.foods ?? []);
      } else {
        setErrorBanner('Unable to search IFCT / USDA food catalog.');
      }
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setErrorBanner(extractApiError(err, 'Food search failed.'));
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [user?.email, query, category]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void searchFoods();
    }, 250);
    return () => window.clearTimeout(id);
  }, [searchFoods]);

  const handleAddCustomFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !foodName.trim()) {
      showToast({ title: 'Food name is required', tone: 'error' });
      return;
    }

    const srv = Math.max(1, Number(servingAmount) || 100);
    const cal = Math.max(0, Number(calories) || 0);
    const p = Math.max(0, Number(protein) || 0);
    const c = Math.max(0, Number(carbs) || 0);
    const f = Math.max(0, Number(fat) || 0);

    setSaving(true);
    try {
      const res = await nutritionService.addCustomFood({
        email: user.email,
        name: foodName.trim(),
        category: foodCategory,
        servingSizeAmount: srv,
        servingUnit: servingUnit.trim() || 'g',
        calories: Math.round(cal),
        proteinGrams: Number(p.toFixed(1)),
        carbsGrams: Number(c.toFixed(1)),
        fatGrams: Number(f.toFixed(1)),
      });
      if (res.data.success) {
        showToast({ title: `${foodName.trim()} added to catalog`, tone: 'success' });
        setAddOpen(false);
        setFoodName('');
        setCalories('');
        setProtein('');
        setCarbs('');
        setFat('');
        await searchFoods();
      } else {
        showToast({ title: res.data.message || 'Could not add food', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Failed to add custom food'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="IFCT + USDA Food Search"
        subtitle="Indian regional IFCT-first priority with USDA fallback, alias matching, and macro breakdown"
        onBack={() => navigate('/nutrition')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setAddOpen(true)}>
              Add Custom Food
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void searchFoods()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void searchFoods()}>
            Retry
          </Button>
        </div>
      )}

      <Card className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--vs-text-muted)] absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search IFCT & USDA foods (e.g. idli, chapati, paneer, chicken breast, oats)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] text-sm outline-none focus:ring-2 focus:ring-[var(--vs-primary)]/30"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: '', label: 'All Foods' },
            { key: 'VEG', label: 'Veg' },
            { key: 'NON_VEG', label: 'Non-Veg' },
            { key: 'EGG', label: 'Egg' },
            { key: 'VEGAN', label: 'Vegan' },
          ].map((tab) => (
            <Button
              key={tab.key || 'all'}
              size="sm"
              variant={category === tab.key ? 'primary' : 'outline'}
              onClick={() => setCategory(tab.key)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : foods.length === 0 ? (
        <Card className="py-12 text-center space-y-3">
          <p className="font-bold text-sm">No matching food items</p>
          <p className="text-xs text-[var(--vs-text-muted)]">
            Try a different spelling or add this food manually as a custom entry.
          </p>
          <div>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              Add Custom Food
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {foods.map((food) => {
            const src = (food.source || 'IFCT').toUpperCase();
            return (
              <Card
                key={food.id}
                onClick={() =>
                  navigate(`/nutrition/foods/${encodeURIComponent(food.id)}`, {
                    state: { food, initialQuery: query },
                  })
                }
                className="flex flex-col justify-between gap-3 hover:border-[var(--vs-primary)] transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[var(--vs-surface-alt)] text-[var(--vs-primary)] flex items-center justify-center shrink-0">
                        <Apple className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm truncate">{food.name}</h3>
                        <p className="text-xs text-[var(--vs-text-muted)]">
                          Per {food.servingSizeAmount} {food.servingUnit}
                        </p>
                      </div>
                    </div>
                    <Badge tone={src.includes('IFCT') ? 'ifct' : src.includes('CUSTOM') ? 'purple' : 'usda'}>
                      {src}
                    </Badge>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--vs-border)] text-xs">
                  <span className="text-[var(--vs-text-secondary)] tabular-nums">
                    P {food.proteinGrams}g • C {food.carbsGrams}g • F {food.fatGrams}g
                  </span>
                  <span className="font-bold tabular-nums text-[var(--vs-primary)]">
                    {food.calories} kcal →
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={addOpen}
        title="Add Custom Food Item"
        subtitle="Save a personal recipe or regional food with its reference serving macros"
        onClose={() => setAddOpen(false)}
      >
        <form onSubmit={handleAddCustomFood} className="space-y-3">
          <TextInput
            label="Food Name"
            value={foodName}
            onChange={(e) => setFoodName(e.target.value)}
            placeholder="e.g. Homemade Ragi Dosa"
            required
          />
          <SelectInput
            label="Dietary Category"
            value={foodCategory}
            onChange={(e) => setFoodCategory(e.target.value as FoodCategory)}
            options={[
              { value: 'VEG', label: 'Vegetarian' },
              { value: 'VEGAN', label: 'Vegan' },
              { value: 'EGG', label: 'Egg' },
              { value: 'NON_VEG', label: 'Non-Vegetarian' },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextInput
              label="Serving Size Amount"
              type="number"
              min={1}
              step="0.5"
              value={servingAmount}
              onChange={(e) => setServingAmount(e.target.value)}
              required
            />
            <TextInput
              label="Serving Unit"
              value={servingUnit}
              onChange={(e) => setServingUnit(e.target.value)}
              placeholder="g / ml / piece / cup"
              required
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <TextInput label="Calories" type="number" min={0} value={calories} onChange={(e) => setCalories(e.target.value)} required />
            <TextInput label="Protein (g)" type="number" min={0} step="0.1" value={protein} onChange={(e) => setProtein(e.target.value)} required />
            <TextInput label="Carbs (g)" type="number" min={0} step="0.1" value={carbs} onChange={(e) => setCarbs(e.target.value)} required />
            <TextInput label="Fat (g)" type="number" min={0} step="0.1" value={fat} onChange={(e) => setFat(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Food Item
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
