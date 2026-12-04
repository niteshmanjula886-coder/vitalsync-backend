import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, TextInput } from '../../components/ui';
import { AuthLayout } from '../../layouts/AuthLayout';
import { authService } from '../../services/authService';
import { useAuthStore } from '../../store/AuthContext';
import { extractApiError, getDisplayName } from '../../utils/helpers';

const GENDERS = ['Male', 'Female', 'Non-Binary', 'Prefer Not to Say'];
const ACTIVITY_LEVELS = ['Sedentary', 'Lightly Active', 'Moderately Active', 'Very Active'];
const GOALS = ['Improve Fitness', 'Weight Loss', 'Build Muscle', 'Better Sleep', 'Stress Reduction'];

export function ProfileSetupPage() {
  const { user, refreshUserBundle } = useAuthStore();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(getDisplayName(user));
  const [age, setAge] = useState(user?.age ? String(user.age) : '26');
  const [height, setHeight] = useState(user?.height ? String(user.height) : '172');
  const [weight, setWeight] = useState(user?.weight ? String(user.weight) : '70');
  const [gender, setGender] = useState(user?.gender || 'Male');
  const [activityLevel, setActivityLevel] = useState(user?.activity_level || 'Moderately Active');
  const [primaryGoal, setPrimaryGoal] = useState(user?.primary_goal || 'Improve Fitness');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    setSaving(true);
    setError(null);
    try {
      await authService.updateProfile({
        user_id: user.id,
        email: user.email,
        name: fullName.trim(),
        full_name: fullName.trim(),
        age: Number(age) || undefined,
        height: Number(height) || undefined,
        weight: Number(weight) || undefined,
        gender,
        activity_level: activityLevel,
        primary_goal: primaryGoal,
      });
      await authService.saveHealthGoals({
        user_id: user.id,
        email: user.email,
        primary_goal: primaryGoal,
      });
      await refreshUserBundle();
      navigate('/welcome', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Failed to save profile details'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthLayout maxCardWidth="max-w-xl">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Complete Your Profile</h2>
          <p className="text-sm text-[var(--vs-text-muted)] mt-1">
            Personalize your baseline biometrics and wellness targets
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextInput label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            <TextInput label="Age" type="number" min={10} max={120} value={age} onChange={(e) => setAge(e.target.value)} required />
            <TextInput label="Height (cm)" type="number" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} required />
            <TextInput label="Weight (kg)" type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} required />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--vs-text-secondary)]">Gender</label>
            <div className="flex flex-wrap gap-2">
              {GENDERS.map((g) => (
                <Button key={g} size="sm" variant={gender === g ? 'primary' : 'outline'} onClick={() => setGender(g)}>
                  {g}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--vs-text-secondary)]">Activity Level</label>
            <div className="grid grid-cols-2 gap-2">
              {ACTIVITY_LEVELS.map((lvl) => (
                <Button
                  key={lvl}
                  size="sm"
                  variant={activityLevel === lvl ? 'primary' : 'outline'}
                  onClick={() => setActivityLevel(lvl)}
                  className="justify-start"
                >
                  {lvl}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--vs-text-secondary)]">Primary Goal</label>
            <div className="flex flex-wrap gap-2">
              {GOALS.map((goal) => (
                <Button key={goal} size="sm" variant={primaryGoal === goal ? 'primary' : 'outline'} onClick={() => setPrimaryGoal(goal)}>
                  {goal}
                </Button>
              ))}
            </div>
          </div>

          {error && <p className="text-xs font-medium text-[var(--vs-critical)]">{error}</p>}

          <Button type="submit" size="lg" fullWidth loading={saving}>
            Save &amp; Continue
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
