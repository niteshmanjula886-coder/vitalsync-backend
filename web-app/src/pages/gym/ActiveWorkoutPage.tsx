import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Dumbbell,
  Flame,
  Pause,
  Play,
  Plus,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  PageHeader,
  SectionHeader,
  useToast,
} from '../../components/ui';
import { gymService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { ExerciseDto, WorkoutExerciseDto } from '../../types/gymNutrition';
import { extractApiError } from '../../utils/helpers';

function matchSplitMuscles(splitName: string): string[] {
  const s = splitName.toLowerCase();
  if (s.includes('push')) return ['chest', 'shoulder', 'tricep', 'arm'];
  if (s.includes('pull')) return ['back', 'bicep', 'lat', 'delt', 'arm'];
  if (s.includes('leg') || s.includes('lower')) return ['leg', 'quad', 'hamstring', 'glute', 'calf'];
  if (s.includes('upper')) return ['chest', 'back', 'shoulder', 'arm'];
  return [];
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ActiveWorkoutPage() {
  const [searchParams] = useSearchParams();
  const initialSplit = searchParams.get('split') || 'Push';
  const preselectedExerciseId = searchParams.get('exerciseId');

  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [splitName, setSplitName] = useState(initialSplit);
  const [running, setRunning] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restSec, setRestSec] = useState(0);

  const [library, setLibrary] = useState<ExerciseDto[]>([]);
  const [workoutExercises, setWorkoutExercises] = useState<WorkoutExerciseDto[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadLibrary = useCallback(async () => {
    if (!user?.email) return;
    try {
      const res = await gymService.getExercises(user.email);
      if (res.data.success) {
        const list = res.data.exercises ?? [];
        setLibrary(list);

        setWorkoutExercises((prev) => {
          if (prev.length > 0) return prev;
          if (preselectedExerciseId) {
            const picked = list.find((e) => e.id === preselectedExerciseId);
            if (picked) {
              return [
                {
                  exercise: picked,
                  sets: [
                    {
                      setNumber: 1,
                      weightKg: picked.defaultWeightKg,
                      reps: picked.defaultReps,
                      isCompleted: false,
                    },
                  ],
                },
              ];
            }
          }
          const targets = matchSplitMuscles(initialSplit);
          const filtered =
            targets.length > 0
              ? list.filter((e) =>
                  targets.some((t) => e.targetMuscle.toLowerCase().includes(t))
                )
              : list;
          return (filtered.length > 0 ? filtered : list).slice(0, 4).map((ex) => ({
            exercise: ex,
            sets: [
              { setNumber: 1, weightKg: ex.defaultWeightKg, reps: ex.defaultReps, isCompleted: false },
              { setNumber: 2, weightKg: ex.defaultWeightKg, reps: ex.defaultReps, isCompleted: false },
              { setNumber: 3, weightKg: ex.defaultWeightKg, reps: ex.defaultReps, isCompleted: false },
            ],
          }));
        });
      }
    } catch {
      // ignore initial error
    }
  }, [user?.email, initialSplit, preselectedExerciseId]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setElapsedSec((p) => p + 1);
      setRestSec((r) => (r > 0 ? r - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const completedSetsCount = useMemo(
    () =>
      workoutExercises.reduce(
        (sum, ex) => sum + ex.sets.filter((s) => s.isCompleted).length,
        0
      ),
    [workoutExercises]
  );

  const totalVolumeKg = useMemo(
    () =>
      workoutExercises.reduce(
        (sum, ex) =>
          sum +
          ex.sets.reduce(
            (sSum, st) => (st.isCompleted ? sSum + st.weightKg * st.reps : sSum),
            0
          ),
        0
      ),
    [workoutExercises]
  );

  const estCalories = Math.round(((user?.weight && user.weight > 0 ? user.weight : 70) * 6.0 * Math.max(1, elapsedSec)) / 3600);

  const toggleSet = (exIdx: number, setIdx: number) => {
    setWorkoutExercises((prev) =>
      prev.map((item, idx) =>
        idx !== exIdx
          ? item
          : {
              ...item,
              sets: item.sets.map((s, sIdx) => {
                if (sIdx !== setIdx) return s;
                const nextDone = !s.isCompleted;
                if (nextDone) setRestSec(60);
                return { ...s, isCompleted: nextDone };
              }),
            }
      )
    );
  };

  const updateSetField = (exIdx: number, setIdx: number, field: 'weightKg' | 'reps', val: number) => {
    setWorkoutExercises((prev) =>
      prev.map((item, idx) =>
        idx !== exIdx
          ? item
          : {
              ...item,
              sets: item.sets.map((s, sIdx) =>
                sIdx === setIdx ? { ...s, [field]: Math.max(0, val) } : s
              ),
            }
      )
    );
  };

  const addSet = (exIdx: number) => {
    setWorkoutExercises((prev) =>
      prev.map((item, idx) => {
        if (idx !== exIdx) return item;
        const last = item.sets[item.sets.length - 1];
        return {
          ...item,
          sets: [
            ...item.sets,
            {
              setNumber: item.sets.length + 1,
              weightKg: last?.weightKg ?? item.exercise.defaultWeightKg,
              reps: last?.reps ?? item.exercise.defaultReps,
              isCompleted: false,
            },
          ],
        };
      })
    );
  };

  const removeExercise = (exIdx: number) => {
    setWorkoutExercises((prev) => prev.filter((_, i) => i !== exIdx));
  };

  const addExerciseToSession = (ex: ExerciseDto) => {
    setWorkoutExercises((prev) => [
      ...prev,
      {
        exercise: ex,
        sets: [
          { setNumber: 1, weightKg: ex.defaultWeightKg, reps: ex.defaultReps, isCompleted: false },
        ],
      },
    ]);
    setPickerOpen(false);
  };

  const handleFinishWorkout = async () => {
    if (!user?.id) return;
    if (completedSetsCount === 0) {
      showToast({ title: 'Check at least one completed set before saving', tone: 'warning' });
      return;
    }

    setSaving(true);
    try {
      const durationMinutes = Math.max(1, Math.round(elapsedSec / 60));
      const res = await gymService.saveGymWorkout({
        user_id: user.id,
        email: user.email,
        split_name: splitName,
        duration_minutes: durationMinutes,
        total_volume_kg: Number(totalVolumeKg.toFixed(1)),
        total_sets: completedSetsCount,
        calories_burned: estCalories,
        exercises: workoutExercises,
      });
      if (res.data.success) {
        showToast({ title: 'Workout saved to Gym History!', tone: 'success' });
        navigate('/gym/history');
      } else {
        showToast({ title: res.data.message || 'Could not save workout', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Save workout failed'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Active Workout • ${splitName}`}
        subtitle="Log completed sets, weights, and reps in real time"
        onBack={() => navigate('/gym/splits')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={running ? 'secondary' : 'primary'}
              leftIcon={running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              onClick={() => setRunning((r) => !r)}
            >
              {running ? 'Pause' : 'Resume'}
            </Button>
            <Button size="sm" variant="outline" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setPickerOpen(true)}>
              Add Exercise
            </Button>
            <Button size="sm" variant="primary" leftIcon={<CheckCircle2 className="w-4 h-4" />} loading={saving} onClick={() => void handleFinishWorkout()}>
              Finish & Save
            </Button>
          </div>
        }
      />

      {/* Telemetry Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="flex items-center gap-3">
          <Timer className="w-5 h-5 text-[var(--vs-primary)]" />
          <div>
            <p className="text-xs text-[var(--vs-text-muted)]">Elapsed</p>
            <p className="text-xl font-extrabold tabular-nums">{formatClock(elapsedSec)}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3">
          <Dumbbell className="w-5 h-5 text-[var(--vs-primary)]" />
          <div>
            <p className="text-xs text-[var(--vs-text-muted)]">Completed Volume</p>
            <p className="text-xl font-extrabold tabular-nums">{totalVolumeKg.toLocaleString()} kg</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3">
          <Check className="w-5 h-5 text-emerald-600" />
          <div>
            <p className="text-xs text-[var(--vs-text-muted)]">Sets Done</p>
            <p className="text-xl font-extrabold tabular-nums">{completedSetsCount}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3">
          <Flame className="w-5 h-5 text-orange-500" />
          <div>
            <p className="text-xs text-[var(--vs-text-muted)]">
              {restSec > 0 ? 'Rest Countdown' : 'Est. Burn'}
            </p>
            <p className="text-xl font-extrabold tabular-nums">
              {restSec > 0 ? `${restSec}s` : `${estCalories} kcal`}
            </p>
          </div>
        </Card>
      </div>

      {/* Split Name Override */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[var(--vs-text-muted)]">Split Label:</span>
        <input
          type="text"
          value={splitName}
          onChange={(e) => setSplitName(e.target.value)}
          className="px-3 py-1 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface)] text-sm font-semibold"
        />
      </div>

      {/* Exercise Cards */}
      {workoutExercises.length === 0 ? (
        <Card className="py-10 text-center space-y-3">
          <p className="text-sm font-bold">No exercises in session yet</p>
          <Button size="sm" onClick={() => setPickerOpen(true)}>
            Add Exercise from Library
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {workoutExercises.map((item, exIdx) => (
            <Card key={`${item.exercise.id}-${exIdx}`} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-base">{item.exercise.name}</h3>
                  <Badge tone="neutral">{item.exercise.targetMuscle}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => addSet(exIdx)}>
                    Add Set
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => removeExercise(exIdx)}>
                    <Trash2 className="w-4 h-4 text-[var(--vs-danger)]" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-12 text-[11px] font-semibold text-[var(--vs-text-muted)] px-2">
                  <span className="col-span-2">Set</span>
                  <span className="col-span-4">Weight (kg)</span>
                  <span className="col-span-4">Reps</span>
                  <span className="col-span-2 text-right">Done</span>
                </div>
                {item.sets.map((st, sIdx) => (
                  <div
                    key={sIdx}
                    className={`grid grid-cols-12 items-center gap-2 p-2 rounded-xl border ${
                      st.isCompleted
                        ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30'
                        : 'border-[var(--vs-border)] bg-[var(--vs-surface-alt)]'
                    }`}
                  >
                    <span className="col-span-2 font-bold text-sm">#{st.setNumber}</span>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={st.weightKg}
                      onChange={(e) => updateSetField(exIdx, sIdx, 'weightKg', Number(e.target.value))}
                      className="col-span-4 px-2.5 py-1.5 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface)] text-sm tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      value={st.reps}
                      onChange={(e) => updateSetField(exIdx, sIdx, 'reps', Number(e.target.value))}
                      className="col-span-4 px-2.5 py-1.5 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface)] text-sm tabular-nums"
                    />
                    <div className="col-span-2 flex justify-end">
                      <Button
                        size="sm"
                        variant={st.isCompleted ? 'primary' : 'outline'}
                        onClick={() => toggleSet(exIdx, sIdx)}
                      >
                        <Check className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={pickerOpen}
        title="Add Exercise to Active Session"
        subtitle="Select a movement from your VitalSync exercise library"
        onClose={() => setPickerOpen(false)}
      >
        <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
          <SectionHeader title={`${library.length} Available Exercises`} />
          {library.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => addExerciseToSession(ex)}
              className="w-full text-left flex items-center justify-between p-3 rounded-xl border border-[var(--vs-border)] hover:border-[var(--vs-primary)] bg-[var(--vs-surface-alt)] transition-colors"
            >
              <div>
                <p className="font-semibold text-sm">{ex.name}</p>
                <p className="text-xs text-[var(--vs-text-muted)]">{ex.targetMuscle}</p>
              </div>
              <Plus className="w-4 h-4 text-[var(--vs-primary)]" />
            </button>
          ))}
        </div>
      </Dialog>
    </div>
  );
}
