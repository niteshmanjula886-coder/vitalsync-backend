import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Dumbbell, ListChecks, Play, RefreshCw } from 'lucide-react';
import { Button, Card, PageHeader, SectionHeader, StatCardSkeleton } from '../../components/ui';
import { gymService } from '../../services';
import { extractApiError } from '../../utils/helpers';

export function GymSplitsPage() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [splits, setSplits] = useState<Array<{ split: string; displayName: string; description: string }>>([]);

  const loadSplits = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await gymService.getSplits();
      if (res.data.success) {
        setSplits(res.data.splits ?? []);
      } else {
        setErrorBanner('Could not load workout splits.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load workout splits.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSplits();
  }, [loadSplits]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workout Split Selection"
        subtitle="Choose a structured strength split or custom session to launch your live workout tracker"
        onBack={() => navigate('/gym')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" leftIcon={<ListChecks className="w-4 h-4" />} onClick={() => navigate('/gym/exercises')}>
              Exercise Library
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadSplits()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadSplits()}>
            Retry
          </Button>
        </div>
      )}

      <SectionHeader
        title="Available Training Splits"
        description="Automatically pre-loads relevant exercises when launching the Active Workout tracker"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          splits.map((sp) => (
            <Card
              key={sp.split}
              onClick={() => navigate(`/gym/active-workout?split=${encodeURIComponent(sp.displayName)}`)}
              className="flex flex-col justify-between gap-4 hover:border-[var(--vs-primary)] transition-colors"
            >
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-[var(--vs-surface-alt)] text-[var(--vs-primary)] flex items-center justify-center">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-base">{sp.displayName}</h3>
                <p className="text-xs text-[var(--vs-text-secondary)]">{sp.description}</p>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--vs-primary)] pt-2 border-t border-[var(--vs-border)]">
                <span className="flex items-center gap-1.5">
                  <Play className="w-3.5 h-3.5" /> Start Session
                </span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
