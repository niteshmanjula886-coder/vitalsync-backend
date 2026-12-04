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
import { Activity, Flame, MapPin, Play, RefreshCw, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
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
import { activityService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { ActivitySession } from '../../types/activity';
import { extractApiError } from '../../utils/helpers';

export function ActivityHistoryPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>('all');
  const [sessions, setSessions] = useState<ActivitySession[]>([]);

  const [deleteUuid, setDeleteUuid] = useState<string | null>(null);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user?.email) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await activityService.getSessions(
        user.email,
        filterType === 'all' ? undefined : filterType,
        50
      );
      if (res.data.success) {
        setSessions(res.data.sessions ?? []);
      } else {
        setErrorBanner('Unable to load activity sessions from backend.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load activity history.'));
    } finally {
      setLoading(false);
    }
  }, [user?.email, filterType]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleConfirmDelete = async () => {
    if (!user?.email) return;
    setDeleting(true);
    try {
      if (clearAllOpen) {
        const res = await activityService.clearHistory(user.email);
        if (res.data.success) {
          showToast({ title: 'All outdoor activity history cleared', tone: 'success' });
          setClearAllOpen(false);
        }
      } else if (deleteUuid) {
        const res = await activityService.deleteSession(user.email, deleteUuid);
        if (res.data.success) {
          showToast({ title: 'Session deleted', tone: 'success' });
          setDeleteUuid(null);
        }
      }
      await loadHistory();
    } catch (err) {
      showToast({ title: extractApiError(err, 'Delete operation failed'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const columns: Array<TableColumn<ActivitySession>> = [
    {
      key: 'type',
      header: 'Activity',
      render: (s) => <Badge tone="info">{s.activity_type}</Badge>,
    },
    {
      key: 'duration',
      header: 'Duration',
      render: (s) => (
        <span className="font-semibold tabular-nums">
          {s.duration_formatted || `${Math.round(s.duration_seconds / 60)}m`}
        </span>
      ),
    },
    {
      key: 'distance',
      header: 'Distance',
      align: 'right',
      render: (s) => <span className="font-bold tabular-nums">{s.distance_km.toFixed(2)} km</span>,
    },
    {
      key: 'pace',
      header: 'Avg Pace',
      align: 'right',
      render: (s) => <span className="text-xs tabular-nums">{s.avg_pace || '--'}</span>,
    },
    {
      key: 'calories',
      header: 'Burned',
      align: 'right',
      render: (s) => <span className="tabular-nums">{s.calories_burned} kcal</span>,
    },
    {
      key: 'source',
      header: 'Source',
      render: (s) => (
        <span className="text-xs text-[var(--vs-text-secondary)]">
          {(s.tracking_source || 'gps').replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'start',
      header: 'Started At',
      render: (s) => <span className="text-xs text-[var(--vs-text-muted)]">{s.start_time}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (s) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setDeleteUuid(s.session_uuid || String(s.id))}
          title="Delete session"
        >
          <Trash2 className="w-4 h-4 text-[var(--vs-danger)]" />
        </Button>
      ),
    },
  ];

  const totalDistance = sessions.reduce((acc, s) => acc + (s.distance_km || 0), 0);
  const totalCalories = sessions.reduce((acc, s) => acc + (s.calories_burned || 0), 0);
  const chartData = [...sessions]
    .slice(0, 10)
    .reverse()
    .map((s) => ({
      label: s.start_time.slice(5, 10),
      distance: Number(s.distance_km.toFixed(2)),
      calories: s.calories_burned,
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outdoor Activity History"
        subtitle="Completed walks, runs, and cycling routes synced from Android or web tracker"
        onBack={() => navigate('/activity/start')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" leftIcon={<Play className="w-4 h-4" />} onClick={() => navigate('/activity/start')}>
              New Session
            </Button>
            {sessions.length > 0 && (
              <Button size="sm" variant="danger" leftIcon={<Trash2 className="w-4 h-4" />} onClick={() => setClearAllOpen(true)}>
                Clear History
              </Button>
            )}
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadHistory()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadHistory()}>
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
              label="Total Sessions"
              value={String(sessions.length)}
              subtext="Matching current filter"
              badge="Outdoor Logs"
              badgeTone="info"
              icon={<Activity className="w-5 h-5" />}
            />
            <StatCard
              label="Cumulative Distance"
              value={`${totalDistance.toFixed(2)} km`}
              subtext="Sum across listed workouts"
              badge="Distance"
              badgeTone="optimal"
              icon={<MapPin className="w-5 h-5" />}
            />
            <StatCard
              label="Calories Expended"
              value={`${totalCalories.toLocaleString()} kcal`}
              subtext="Total outdoor energy burn"
              badge="Energy"
              badgeTone="warning"
              icon={<Flame className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      {chartData.length > 0 && (
        <Card className="space-y-3">
          <SectionHeader
            title="Recent Sessions Distance (km)"
            description="Distance progression across your latest 10 recorded sessions"
          />
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} unit="km" />
                <Tooltip
                  formatter={(val) => [`${val ?? 0} km`, 'Distance']}
                  contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }}
                />
                <Bar dataKey="distance" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <div className="space-y-3">
        <SectionHeader
          title="Recorded Sessions"
          action={
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', label: 'All' },
                { key: 'Walking', label: 'Walking' },
                { key: 'Running', label: 'Running' },
                { key: 'Cycling', label: 'Cycling' },
              ].map((tab) => (
                <Button
                  key={tab.key}
                  size="sm"
                  variant={filterType === tab.key ? 'primary' : 'outline'}
                  onClick={() => setFilterType(tab.key)}
                >
                  {tab.label}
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
            data={sessions}
            rowKey={(s, idx) => s.session_uuid || s.id || idx}
            emptyTitle="No outdoor sessions found"
            emptyDescription="Start a walk, run, or cycling session to track GPS distance and pace."
          />
        )}
      </div>

      <ConfirmDialog
        open={deleteUuid !== null || clearAllOpen}
        title={clearAllOpen ? 'Clear entire outdoor activity history?' : 'Delete activity session?'}
        description={
          clearAllOpen
            ? 'This permanently removes all outdoor workout sessions from your account.'
            : 'Remove this session from your outdoor activity history?'
        }
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => {
          setDeleteUuid(null);
          setClearAllOpen(false);
        }}
      />
    </div>
  );
}
