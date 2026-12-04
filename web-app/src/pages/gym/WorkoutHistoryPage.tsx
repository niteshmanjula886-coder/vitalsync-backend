import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dumbbell, Flame, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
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
import type { WorkoutSessionDto } from '../../types/gymNutrition';
import { extractApiError } from '../../utils/helpers';

export function WorkoutHistoryPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [workouts, setWorkouts] = useState<WorkoutSessionDto[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<WorkoutSessionDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadWorkouts = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await gymService.getGymWorkouts({ user_id: user.id, email: user.email });
      if (res.data.success) {
        setWorkouts(res.data.workout_sessions ?? []);
      } else {
        setErrorBanner('Unable to load workout history from backend.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to fetch workout history.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadWorkouts();
  }, [loadWorkouts]);

  const handleConfirmDelete = async () => {
    if (!user?.id || !deleteTarget) return;
    const numericId = Number(deleteTarget.id);
    if (!Number.isFinite(numericId)) return;

    setDeleting(true);
    try {
      const res = await gymService.deleteGymWorkout({
        user_id: user.id,
        email: user.email,
        id: numericId,
      });
      if (res.data.success) {
        showToast({ title: 'Workout session deleted', tone: 'success' });
        setDeleteTarget(null);
        await loadWorkouts();
      } else {
        showToast({ title: res.data.message || 'Delete failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Delete failed'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const columns: Array<TableColumn<WorkoutSessionDto>> = [
    {
      key: 'name',
      header: 'Workout Session',
      render: (w) => (
        <div>
          <p className="font-semibold">{w.name || w.split}</p>
          <p className="text-xs text-[var(--vs-text-muted)]">{w.split}</p>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (w) => (
        <span className="text-xs text-[var(--vs-text-secondary)]">
          {w.timestampFormatted || w.dateString}
        </span>
      ),
    },
    {
      key: 'sets',
      header: 'Sets',
      align: 'right',
      render: (w) => <Badge tone="neutral">{w.total_sets ?? w.exercises?.length ?? 0}</Badge>,
    },
    {
      key: 'duration',
      header: 'Duration',
      align: 'right',
      render: (w) => <span className="tabular-nums">{w.durationMinutes} min</span>,
    },
    {
      key: 'volume',
      header: 'Volume',
      align: 'right',
      render: (w) => <span className="font-bold tabular-nums">{w.totalVolumeKg.toLocaleString()} kg</span>,
    },
    {
      key: 'calories',
      header: 'Burned',
      align: 'right',
      render: (w) => <span className="tabular-nums">{w.estimatedCaloriesBurned} kcal</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (w) => (
        <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(w)} title="Delete workout">
          <Trash2 className="w-4 h-4 text-[var(--vs-danger)]" />
        </Button>
      ),
    },
  ];

  const totalVolume = workouts.reduce((s, w) => s + (w.totalVolumeKg || 0), 0);
  const totalBurned = workouts.reduce((s, w) => s + (w.estimatedCaloriesBurned || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gym Workout History"
        subtitle="Complete strength training ledger across splits, tonnage, sets, and calories burned"
        onBack={() => navigate('/gym')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => navigate('/gym/splits')}>
              New Workout
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadWorkouts()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadWorkouts()}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {loading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Total Workouts"
              value={String(workouts.length)}
              subtext="Logged gym sessions"
              badge="All Splits"
              badgeTone="info"
              icon={<Dumbbell className="w-5 h-5" />}
            />
            <StatCard
              label="Cumulative Tonnage"
              value={`${totalVolume.toLocaleString()} kg`}
              subtext="Total lifted weight × reps"
              badge="Strength Load"
              badgeTone="optimal"
              icon={<Dumbbell className="w-5 h-5" />}
            />
            <StatCard
              label="Calories Burned"
              value={`${totalBurned.toLocaleString()} kcal`}
              subtext="Combined workout burn"
              badge="Energy"
              badgeTone="warning"
              icon={<Flame className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      <div className="space-y-3">
        <SectionHeader title="Saved Sessions" />
        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <DataTable
            columns={columns}
            data={workouts}
            rowKey={(w) => w.id}
            emptyTitle="No gym workouts logged yet"
            emptyDescription="Pick a split and log completed sets to build your strength training log."
          />
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete workout session?"
        description={`Remove "${deleteTarget?.name || deleteTarget?.split || 'this workout'}" permanently?`}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
