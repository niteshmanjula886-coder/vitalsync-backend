import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Save, Target } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  SectionHeader,
  StatCardSkeleton,
  TextInput,
  useToast,
} from '../../components/ui';
import { profileService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import { extractApiError } from '../../utils/helpers';

export function HealthGoalsPage() {
  const { user, refreshUserBundle } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [availableGoals, setAvailableGoals] = useState<
    Array<{ id: string; title: string; badge: string; description: string; icon_type: string }>
  >([]);
  const [selectedGoal, setSelectedGoal] = useState('Stay Healthy & Fit');
  const [targetSteps, setTargetSteps] = useState('8000');
  const [targetSleepHours, setTargetSleepHours] = useState('8');
  const [targetWaterMl, setTargetWaterMl] = useState('2500');
  const [targetCalories, setTargetCalories] = useState('2100');
  const [targetWeightKg, setTargetWeightKg] = useState('');

  const loadGoals = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await profileService.getHealthGoals({ user_id: user.id, email: user.email });
      if (res.data.success) {
        setAvailableGoals(res.data.available_goals ?? []);
        const g = res.data.goals;
        setSelectedGoal(g?.primary_goal || res.data.primary_goal || 'Stay Healthy & Fit');
        setTargetSteps(String(g?.target_steps ?? res.data.step_goal ?? 8000));
        setTargetSleepHours(String(g?.target_sleep_hours ?? 8));
        setTargetWaterMl(String(g?.target_water_ml ?? 2500));
        setTargetCalories(String(g?.target_calories ?? 2100));
        setTargetWeightKg(g?.target_weight_kg ? String(g.target_weight_kg) : '');
      } else {
        setErrorBanner('Could not fetch health goals.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to fetch health goals.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadGoals();
  }, [loadGoals]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    try {
      const res = await profileService.saveHealthGoals({
        user_id: user.id,
        email: user.email,
        primary_goal: selectedGoal,
        goal_title: selectedGoal,
        step_goal: Number(targetSteps) || 8000,
        target_steps: Number(targetSteps) || 8000,
        target_sleep_hours: Number(targetSleepHours) || 8,
        target_water_ml: Number(targetWaterMl) || 2500,
        target_calories: Number(targetCalories) || 2100,
        target_weight_kg: targetWeightKg ? Number(targetWeightKg) : null,
      });
      if (res.data.success) {
        showToast({ title: 'Health goals updated successfully', tone: 'success' });
        await refreshUserBundle();
      } else {
        showToast({ title: res.data.message || 'Save failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Could not save health goals'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Health Goals & Targets"
        subtitle="Set your primary wellness objective alongside daily step, sleep, hydration, and calorie goals"
        onBack={() => navigate('/profile')}
        actions={
          <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadGoals()} disabled={loading}>
            Refresh
          </Button>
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
        <form onSubmit={handleSave} className="space-y-6">
          {availableGoals.length > 0 && (
            <div className="space-y-3">
              <SectionHeader title="Primary Focus" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {availableGoals.map((goal) => {
                  const active = selectedGoal === goal.title;
                  return (
                    <Card
                      key={goal.id}
                      onClick={() => setSelectedGoal(goal.title)}
                      className={`space-y-2 ${active ? 'ring-2 ring-[var(--vs-primary)] border-[var(--vs-primary)]' : ''}`}
                    >
                      <div className="flex items-center justify-between">
                        <Target className="w-4 h-4 text-[var(--vs-primary)]" />
                        <Badge tone={active ? 'optimal' : 'neutral'}>{goal.badge}</Badge>
                      </div>
                      <h3 className="font-bold text-sm">{goal.title}</h3>
                      <p className="text-xs text-[var(--vs-text-muted)]">{goal.description}</p>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          <Card className="space-y-4">
            <SectionHeader title="Daily Quantitative Targets" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <TextInput
                label="Primary Goal Label"
                value={selectedGoal}
                onChange={(e) => setSelectedGoal(e.target.value)}
                required
              />
              <TextInput
                label="Daily Step Goal"
                type="number"
                min={1000}
                max={100000}
                value={targetSteps}
                onChange={(e) => setTargetSteps(e.target.value)}
                required
              />
              <TextInput
                label="Target Sleep (hours)"
                type="number"
                min={4}
                max={14}
                step="0.5"
                value={targetSleepHours}
                onChange={(e) => setTargetSleepHours(e.target.value)}
                required
              />
              <TextInput
                label="Daily Water Goal (ml)"
                type="number"
                min={500}
                max={10000}
                step={100}
                value={targetWaterMl}
                onChange={(e) => setTargetWaterMl(e.target.value)}
                required
              />
              <TextInput
                label="Daily Calorie Goal (kcal)"
                type="number"
                min={1000}
                max={7000}
                value={targetCalories}
                onChange={(e) => setTargetCalories(e.target.value)}
                required
              />
              <TextInput
                label="Target Weight (kg, optional)"
                type="number"
                min={25}
                max={300}
                step="0.1"
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(e.target.value)}
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" leftIcon={<Save className="w-4 h-4" />} loading={saving}>
                Save Health Goals
              </Button>
            </div>
          </Card>
        </form>
      )}
    </div>
  );
}
