import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calculator, RefreshCw, Save } from 'lucide-react';
import {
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
import { extractApiError } from '../../utils/helpers';

export function NutritionGoalsPage() {
  const { user, refreshUserBundle } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [age, setAge] = useState('28');
  const [weightKg, setWeightKg] = useState('70');
  const [heightCm, setHeightCm] = useState('172');
  const [activityLevel, setActivityLevel] = useState('Moderate');
  const [fitnessGoal, setFitnessGoal] = useState('Maintain');
  const [dietaryPreference, setDietaryPreference] = useState('Veg');
  const [calTarget, setCalTarget] = useState('2100');
  const [proteinTarget, setProteinTarget] = useState('120');
  const [carbsTarget, setCarbsTarget] = useState('240');
  const [fatTarget, setFatTarget] = useState('65');

  const loadGoals = useCallback(async () => {
    if (!user?.email) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await nutritionService.getGoals(user.email);
      if (res.data.success && res.data.nutrition_goal) {
        const g = res.data.nutrition_goal;
        if (g.age) setAge(String(g.age));
        if (g.weightKg) setWeightKg(String(g.weightKg));
        if (g.heightCm) setHeightCm(String(g.heightCm));
        if (g.activityLevel) setActivityLevel(g.activityLevel);
        if (g.fitnessGoal) setFitnessGoal(g.fitnessGoal);
        if (g.dietaryPreference) setDietaryPreference(g.dietaryPreference);
        if (g.dailyCalorieTarget) setCalTarget(String(g.dailyCalorieTarget));
        if (g.dailyProteinTarget) setProteinTarget(String(g.dailyProteinTarget));
        if (g.dailyCarbsTarget) setCarbsTarget(String(g.dailyCarbsTarget));
        if (g.dailyFatTarget) setFatTarget(String(g.dailyFatTarget));
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to fetch nutrition goals.'));
    } finally {
      setLoading(false);
    }
  }, [user?.email]);

  useEffect(() => {
    void loadGoals();
  }, [loadGoals]);

  const handleAutoCalculate = () => {
    const a = Number(age) || 28;
    const w = Number(weightKg) || 70;
    const h = Number(heightCm) || 170;
    const bmr = 10 * w + 6.25 * h - 5 * a + (user?.gender?.toLowerCase() === 'female' ? -161 : 5);
    const mult =
      activityLevel === 'Sedentary'
        ? 1.2
        : activityLevel === 'Light'
          ? 1.375
          : activityLevel === 'Active'
            ? 1.725
            : 1.55;
    let tdee = bmr * mult;
    if (fitnessGoal.toLowerCase().includes('lose')) tdee -= 450;
    else if (fitnessGoal.toLowerCase().includes('gain')) tdee += 350;

    const finalCal = Math.max(1200, Math.round(tdee));
    const prot = Math.round((finalCal * 0.28) / 4);
    const fats = Math.round((finalCal * 0.25) / 9);
    const carbs = Math.max(50, Math.round((finalCal - prot * 4 - fats * 9) / 4));

    setCalTarget(String(finalCal));
    setProteinTarget(String(prot));
    setCarbsTarget(String(carbs));
    setFatTarget(String(fats));
    showToast({ title: 'Recalculated macro targets from BMR & TDEE', tone: 'info' });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;

    setSaving(true);
    try {
      const res = await nutritionService.saveGoals({
        email: user.email,
        age: Number(age) || 28,
        weightKg: Number(weightKg) || 70,
        heightCm: Number(heightCm) || 170,
        activityLevel,
        fitnessGoal,
        dietaryPreference,
        dailyCalorieTarget: Number(calTarget) || 2000,
        dailyProteinTarget: Number(proteinTarget) || 120,
        dailyCarbsTarget: Number(carbsTarget) || 240,
        dailyFatTarget: Number(fatTarget) || 65,
      });
      if (res.data.success) {
        showToast({ title: 'Nutrition goals saved successfully', tone: 'success' });
        await refreshUserBundle();
      } else {
        showToast({ title: res.data.message || 'Could not save goals', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Save goals failed'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nutrition Macro Goals"
        subtitle="Configure TDEE calorie targets, protein/carb/fat split, and dietary preference"
        onBack={() => navigate('/nutrition')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" leftIcon={<Calculator className="w-4 h-4" />} onClick={handleAutoCalculate}>
              Auto-Calculate Macros
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadGoals()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadGoals()}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <StatCardSkeleton />
      ) : (
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <SectionHeader title="Biometrics & Activity Profile" description="Used by the Mifflin-St Jeor TDEE estimator" />
            <div className="grid grid-cols-3 gap-3">
              <TextInput label="Age" type="number" min={13} max={110} value={age} onChange={(e) => setAge(e.target.value)} required />
              <TextInput label="Weight (kg)" type="number" min={25} max={350} step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} required />
              <TextInput label="Height (cm)" type="number" min={80} max={250} step="0.1" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} required />
            </div>
            <SelectInput
              label="Activity Level"
              value={activityLevel}
              onChange={(e) => setActivityLevel(e.target.value)}
              options={[
                { value: 'Sedentary', label: 'Sedentary (Desk / Minimal)' },
                { value: 'Light', label: 'Light (1–3 days/week)' },
                { value: 'Moderate', label: 'Moderate (3–5 days/week)' },
                { value: 'Active', label: 'Very Active (6–7 days/week)' },
              ]}
            />
            <SelectInput
              label="Fitness Objective"
              value={fitnessGoal}
              onChange={(e) => setFitnessGoal(e.target.value)}
              options={[
                { value: 'Lose Weight', label: 'Fat Loss (-450 kcal deficit)' },
                { value: 'Maintain', label: 'Maintenance' },
                { value: 'Gain Muscle', label: 'Lean Muscle Gain (+350 kcal surplus)' },
              ]}
            />
            <SelectInput
              label="Dietary Preference"
              value={dietaryPreference}
              onChange={(e) => setDietaryPreference(e.target.value)}
              options={[
                { value: 'Veg', label: 'Vegetarian' },
                { value: 'Vegan', label: 'Vegan' },
                { value: 'Egg', label: 'Eggetarian' },
                { value: 'Non-Veg', label: 'Non-Vegetarian' },
                { value: 'All', label: 'Balanced / All Foods' },
              ]}
            />
          </Card>

          <Card className="space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <SectionHeader title="Daily Targets" description="Customize exact kcal and macronutrient goals" />
              <TextInput label="Daily Calorie Target (kcal)" type="number" min={1000} max={8000} value={calTarget} onChange={(e) => setCalTarget(e.target.value)} required />
              <div className="grid grid-cols-3 gap-3">
                <TextInput label="Protein (g)" type="number" min={20} max={500} value={proteinTarget} onChange={(e) => setProteinTarget(e.target.value)} required />
                <TextInput label="Carbs (g)" type="number" min={20} max={800} value={carbsTarget} onChange={(e) => setCarbsTarget(e.target.value)} required />
                <TextInput label="Fats (g)" type="number" min={10} max={300} value={fatTarget} onChange={(e) => setFatTarget(e.target.value)} required />
              </div>
            </div>

            <Button type="submit" fullWidth leftIcon={<Save className="w-4 h-4" />} loading={saving}>
              Save Nutrition Goals
            </Button>
          </Card>
        </form>
      )}
    </div>
  );
}
