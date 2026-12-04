import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Dumbbell, Flame, RefreshCw, Trophy, Zap } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  PageHeader,
  SectionHeader,
  StatCard,
  StatCardSkeleton,
  type TableColumn,
} from '../../components/ui';
import { gymService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import { getTodayDateString } from '../../utils/env';
import { extractApiError } from '../../utils/helpers';

interface SplitBreakdownRow {
  split_name: string;
  count: number;
  volume_kg: number;
  total_sets: number;
  calories_burned: number;
}

interface ComparisonDay {
  day_label: string;
  volume_kg: number;
  calories_in: number;
  calories_burned: number;
}

export function FitnessProgressPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<{
    daily_volume_kg?: number;
    daily_calories_burned?: number;
    daily_net_energy?: number;
    current_streak_days?: number;
    daily_split_breakdown?: SplitBreakdownRow[];
    last_7_days_comparison?: ComparisonDay[];
  } | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await gymService.getGymAnalytics({
        user_id: user.id,
        email: user.email,
        date: getTodayDateString(),
      });
      if (res.data.success) {
        setAnalytics((res.data.data as typeof analytics) ?? null);
      } else {
        setErrorBanner('Unable to load gym progress analytics.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to fetch fitness analytics.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const splitCols: Array<TableColumn<SplitBreakdownRow>> = [
    {
      key: 'split',
      header: 'Split Trained',
      render: (r) => <span className="font-semibold">{r.split_name}</span>,
    },
    {
      key: 'sessions',
      header: 'Sessions',
      align: 'right',
      render: (r) => <Badge tone="neutral">{r.count}</Badge>,
    },
    {
      key: 'sets',
      header: 'Total Sets',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.total_sets}</span>,
    },
    {
      key: 'vol',
      header: 'Volume (kg)',
      align: 'right',
      render: (r) => <span className="font-bold tabular-nums">{r.volume_kg.toLocaleString()} kg</span>,
    },
    {
      key: 'burn',
      header: 'Calories Burned',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.calories_burned} kcal</span>,
    },
  ];

  const days = analytics?.last_7_days_comparison ?? [];
  const hasChartData = days.some((d) => d.volume_kg > 0 || d.calories_in > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fitness Progress & Training Analytics"
        subtitle="Weekly tonnage progression, net energy balance, and split performance breakdown"
        onBack={() => navigate('/gym')}
        actions={
          <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadAnalytics()} disabled={loading}>
            Refresh
          </Button>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadAnalytics()}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Today Volume"
              value={`${(analytics?.daily_volume_kg ?? 0).toLocaleString()} kg`}
              badge="Tonnage"
              badgeTone="optimal"
              icon={<Dumbbell className="w-5 h-5" />}
            />
            <StatCard
              label="Workout Burn"
              value={`${analytics?.daily_calories_burned ?? 0} kcal`}
              badge="Output"
              badgeTone="warning"
              icon={<Flame className="w-5 h-5" />}
            />
            <StatCard
              label="Net Energy Balance"
              value={`${analytics?.daily_net_energy ?? 0} kcal`}
              subtext="Intake - workout burn"
              badge="Energy"
              badgeTone="info"
              icon={<Zap className="w-5 h-5" />}
            />
            <StatCard
              label="Gym Streak"
              value={`${analytics?.current_streak_days ?? 0} days`}
              badge="Consistency"
              badgeTone="purple"
              icon={<Trophy className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      <Card className="space-y-3">
        <SectionHeader
          title="7-Day Strength Volume & Caloric Balance"
          description="Resistance tonnage across the past 7 days"
        />
        {!hasChartData ? (
          <div className="h-60 flex items-center justify-center text-sm text-[var(--vs-text-muted)] text-center px-6">
            No gym sessions or nutrition data logged in the past 7 days.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={days} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                <XAxis dataKey="day_label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }} />
                <Bar dataKey="volume_kg" name="Volume (kg)" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <div className="space-y-3">
        <SectionHeader title="Today's Split Breakdown" />
        <DataTable
          columns={splitCols}
          data={analytics?.daily_split_breakdown ?? []}
          rowKey={(r) => r.split_name}
          emptyTitle="No splits trained today"
          emptyDescription="Complete an active workout session to analyze volume by split."
        />
      </div>
    </div>
  );
}
