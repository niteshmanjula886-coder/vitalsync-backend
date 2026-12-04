import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dumbbell, Plus, RefreshCw, Search } from 'lucide-react';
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
import { gymService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { ExerciseDto } from '../../types/gymNutrition';
import { extractApiError } from '../../utils/helpers';

export function ExerciseLibraryPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [exercises, setExercises] = useState<ExerciseDto[]>([]);
  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState('All');

  // Add custom exercise dialog
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [targetMuscle, setTargetMuscle] = useState('Chest');
  const [defaultWeight, setDefaultWeight] = useState('20');
  const [defaultReps, setDefaultReps] = useState('10');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadExercises = useCallback(async () => {
    if (!user?.email) return;
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await gymService.getExercises(user.email);
      if (res.data.success) {
        setExercises(res.data.exercises ?? []);
      } else {
        setErrorBanner('Could not fetch exercise library.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load exercises.'));
    } finally {
      setLoading(false);
    }
  }, [user?.email]);

  useEffect(() => {
    void loadExercises();
  }, [loadExercises]);

  const muscles = useMemo(() => {
    const set = new Set<string>(['All']);
    exercises.forEach((ex) => {
      if (ex.targetMuscle) set.add(ex.targetMuscle);
    });
    return Array.from(set);
  }, [exercises]);

  const deferredQuery = useDeferredValue(query);

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return exercises.filter((ex) => {
      const matchesMuscle =
        muscleFilter === 'All' || ex.targetMuscle.toLowerCase() === muscleFilter.toLowerCase();
      const matchesQuery =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.targetMuscle.toLowerCase().includes(q);
      return matchesMuscle && matchesQuery;
    });
  }, [exercises, deferredQuery, muscleFilter]);

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !name.trim()) {
      showToast({ title: 'Exercise name is required', tone: 'error' });
      return;
    }
    const w = Number(defaultWeight);
    const r = Number(defaultReps);
    if (!Number.isFinite(w) || w < 0 || w > 500) {
      showToast({ title: 'Default weight must be between 0 and 500 kg', tone: 'error' });
      return;
    }
    if (!Number.isInteger(r) || r < 1 || r > 100) {
      showToast({ title: 'Default reps must be between 1 and 100', tone: 'error' });
      return;
    }

    setSaving(true);
    try {
      const res = await gymService.addCustomExercise({
        email: user.email,
        name: name.trim(),
        target_muscle: targetMuscle,
        default_weight_kg: w,
        default_reps: r,
        notes: notes.trim() || undefined,
      });
      if (res.data.success) {
        showToast({ title: 'Custom exercise added to library', tone: 'success' });
        setAddOpen(false);
        setName('');
        setNotes('');
        await loadExercises();
      } else {
        showToast({ title: res.data.message || 'Could not add exercise', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Failed to add custom exercise'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exercise Library"
        subtitle="Browse strength exercises by target muscle group or add custom movements"
        onBack={() => navigate('/gym')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setAddOpen(true)}>
              Add Custom Exercise
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadExercises()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadExercises()}>
            Retry
          </Button>
        </div>
      )}

      {/* Search & Filter */}
      <Card className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--vs-text-muted)] absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercises or muscles (e.g. Bench Press, Squat, Lat Pulldown)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] text-sm outline-none focus:ring-2 focus:ring-[var(--vs-primary)]/30"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {muscles.map((m) => (
            <Button
              key={m}
              size="sm"
              variant={muscleFilter === m ? 'primary' : 'outline'}
              onClick={() => setMuscleFilter(m)}
            >
              {m}
            </Button>
          ))}
        </div>
      </Card>

      {/* Exercise Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : filtered.length === 0 ? (
        <Card className="py-12 text-center space-y-3">
          <p className="font-bold text-sm">No matching exercises found</p>
          <p className="text-xs text-[var(--vs-text-muted)]">
            Try clearing filters or click &quot;Add Custom Exercise&quot; to create this movement.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((ex) => (
            <Card key={ex.id} className="flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-[var(--vs-surface-alt)] text-[var(--vs-primary)] flex items-center justify-center shrink-0">
                      <Dumbbell className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">{ex.name}</h3>
                      <p className="text-xs text-[var(--vs-text-muted)]">{ex.targetMuscle}</p>
                    </div>
                  </div>
                  {ex.isCustom && <Badge tone="purple">Custom</Badge>}
                </div>
                {ex.notes && (
                  <p className="text-xs text-[var(--vs-text-secondary)] line-clamp-2">{ex.notes}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--vs-border)] text-xs">
                <span className="text-[var(--vs-text-secondary)] tabular-nums">
                  Default: {ex.defaultWeightKg} kg × {ex.defaultReps} reps
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => navigate(`/gym/active-workout?split=Custom&exerciseId=${encodeURIComponent(ex.id)}`)}
                >
                  Use →
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={addOpen}
        title="Add Custom Exercise"
        subtitle="Save a new exercise template to your personal gym library"
        onClose={() => setAddOpen(false)}
      >
        <form onSubmit={handleAddCustom} className="space-y-4">
          <TextInput
            label="Exercise Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Bulgarian Split Squat"
            required
          />
          <SelectInput
            label="Target Muscle Group"
            value={targetMuscle}
            onChange={(e) => setTargetMuscle(e.target.value)}
            options={[
              { value: 'Chest', label: 'Chest' },
              { value: 'Back', label: 'Back' },
              { value: 'Legs', label: 'Legs' },
              { value: 'Shoulders', label: 'Shoulders' },
              { value: 'Arms', label: 'Arms' },
              { value: 'Core', label: 'Core' },
              { value: 'Full Body', label: 'Full Body' },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextInput
              label="Default Weight (kg)"
              type="number"
              min={0}
              max={500}
              step="0.5"
              value={defaultWeight}
              onChange={(e) => setDefaultWeight(e.target.value)}
              required
            />
            <TextInput
              label="Default Reps"
              type="number"
              min={1}
              max={100}
              value={defaultReps}
              onChange={(e) => setDefaultReps(e.target.value)}
              required
            />
          </div>
          <TextInput
            label="Coaching Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Control eccentric 2 seconds"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Exercise
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
