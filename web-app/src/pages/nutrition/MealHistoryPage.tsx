import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Apple, Calendar, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  PageHeader,
  SectionHeader,
  TableSkeleton,
  useToast,
  type TableColumn,
} from '../../components/ui';
import { nutritionService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { MealEntryDto } from '../../types/gymNutrition';
import { getTodayDateString } from '../../utils/env';
import { extractApiError } from '../../utils/helpers';

export function MealHistoryPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [selectedDate, setSelectedDate] = useState(getTodayDateString());
  const [slotFilter, setSlotFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [meals, setMeals] = useState<MealEntryDto[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<MealEntryDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadMeals = useCallback(async () => {
    if (!user?.email) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await nutritionService.getMeals(user.email, selectedDate);
      if (res.data.success) {
        setMeals(res.data.meals ?? []);
      } else {
        setErrorBanner('Could not fetch daily meal history.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load meal history.'));
    } finally {
      setLoading(false);
    }
  }, [user?.email, selectedDate]);

  useEffect(() => {
    void loadMeals();
  }, [loadMeals]);

  const handleConfirmDelete = async () => {
    if (!user?.email || !deleteTarget) return;
    setDeleting(true);
    try {
      const res = await nutritionService.deleteMeal(user.email, deleteTarget.id);
      if (res.data.success) {
        showToast({ title: 'Meal entry deleted', tone: 'success' });
        setDeleteTarget(null);
        await loadMeals();
      } else {
        showToast({ title: res.data.message || 'Delete failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Delete failed'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const filtered =
    slotFilter === 'ALL' ? meals : meals.filter((m) => m.category === slotFilter);

  const columns: Array<TableColumn<MealEntryDto>> = [
    {
      key: 'food',
      header: 'Food Entry',
      render: (m) => (
        <div className="flex items-center gap-2">
          <Apple className="w-4 h-4 text-[var(--vs-primary)] shrink-0" />
          <div>
            <p className="font-semibold">{m.foodItem?.name || 'Food Entry'}</p>
            <p className="text-xs text-[var(--vs-text-muted)]">{m.quantity} serving(s)</p>
          </div>
        </div>
      ),
    },
    {
      key: 'slot',
      header: 'Category',
      render: (m) => <Badge tone="neutral">{m.category}</Badge>,
    },
    {
      key: 'source',
      header: 'Source',
      render: (m) => {
        const src = (m.foodItem?.source || 'IFCT').toUpperCase();
        return <Badge tone={src.includes('IFCT') ? 'ifct' : 'usda'}>{src}</Badge>;
      },
    },
    {
      key: 'macros',
      header: 'P / C / F',
      render: (m) => (
        <span className="text-xs tabular-nums">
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
        <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(m)}>
          <Trash2 className="w-4 h-4 text-[var(--vs-danger)]" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Meal History"
        subtitle="Inspect or edit logged foods across Breakfast, Lunch, Dinner, and Snacks"
        onBack={() => navigate('/nutrition')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] px-3 py-1.5 text-sm">
              <Calendar className="w-4 h-4 text-[var(--vs-primary)]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-sm outline-none"
                aria-label="Meal history date"
              />
            </div>
            <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => navigate('/nutrition/search')}>
              Log Food
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadMeals()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadMeals()}>
            Retry
          </Button>
        </div>
      )}

      <div className="space-y-3">
        <SectionHeader
          title={`Entries for ${selectedDate}`}
          action={
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'BREAKFAST', 'LUNCH', 'DINNER', 'SNACKS'].map((slot) => (
                <Button
                  key={slot}
                  size="sm"
                  variant={slotFilter === slot ? 'primary' : 'outline'}
                  onClick={() => setSlotFilter(slot)}
                >
                  {slot}
                </Button>
              ))}
            </div>
          }
        />

        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <DataTable
            columns={columns}
            data={filtered}
            rowKey={(m) => m.id}
            emptyTitle="No meals recorded for this date & filter"
            emptyDescription="Search IFCT & USDA foods to log meals for this day."
          />
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete logged meal?"
        description={`Remove "${deleteTarget?.foodItem?.name || 'meal'}" from ${selectedDate}?`}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
