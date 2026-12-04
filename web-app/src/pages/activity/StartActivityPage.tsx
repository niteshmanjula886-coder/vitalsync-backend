import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Bike,
  Clock,
  Flame,
  Footprints,
  History,
  MapPin,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  PageHeader,
  SectionHeader,
  SelectInput,
  StatCard,
  StatCardSkeleton,
  TextInput,
  useToast,
} from '../../components/ui';
import { activityService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { ActivitySession } from '../../types/activity';
import { extractApiError } from '../../utils/helpers';

type TrackMode = 'walking' | 'running' | 'cycling';

const MODES: Array<{
  key: TrackMode;
  title: string;
  subtitle: string;
  defaultPaceHint: string;
  icon: typeof Footprints;
}> = [
  {
    key: 'walking',
    title: 'Walking',
    subtitle: 'Low-impact outdoor stride & step tracking',
    defaultPaceHint: '9:30 – 12:00 /km',
    icon: Footprints,
  },
  {
    key: 'running',
    title: 'Running',
    subtitle: 'Aerobic cardio pace & distance sessions',
    defaultPaceHint: '4:30 – 7:00 /km',
    icon: Activity,
  },
  {
    key: 'cycling',
    title: 'Cycling',
    subtitle: 'GPS speed, route distance & calorie burn',
    defaultPaceHint: '2:15 – 4:00 /km',
    icon: Bike,
  },
];

function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ws-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function StartActivityPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [selectedMode, setSelectedMode] = useState<TrackMode>('walking');
  const [goalType, setGoalType] = useState<'time' | 'distance'>('time');
  const [targetValue, setTargetValue] = useState('30');

  const [summary, setSummary] = useState<{
    distance_km: number;
    calories_burned_kcal: { current: number; goal: number; progress_percent: number };
    active_minutes: { current: number; goal: number; progress_percent: number };
    sessions_count: number;
  } | null>(null);
  const [sessions, setSessions] = useState<ActivitySession[]>([]);

  // Manual session modal
  const [manualOpen, setManualOpen] = useState(false);
  const [manualType, setManualType] = useState<TrackMode>('walking');
  const [manualMinutes, setManualMinutes] = useState('30');
  const [manualDistance, setManualDistance] = useState('2.5');
  const [manualSaving, setManualSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!user?.email) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const [sumRes, sessRes] = await Promise.allSettled([
        activityService.getSummary(user.email),
        activityService.getSessions(user.email, undefined, 25),
      ]);

      if (sumRes.status === 'fulfilled' && sumRes.value.data.success) {
        setSummary(sumRes.value.data.summary ?? null);
      } else {
        setErrorBanner('Unable to load daily outdoor activity summary.');
      }

      if (sessRes.status === 'fulfilled' && sessRes.value.data.success) {
        setSessions(sessRes.value.data.sessions ?? []);
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load outdoor activity hub.'));
    } finally {
      setLoading(false);
    }
  }, [user?.email]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleLaunchTracker = () => {
    const val = Math.max(1, Number(targetValue) || (goalType === 'time' ? 30 : 5));
    navigate(`/activity/track/${selectedMode}?goalType=${goalType}&goalValue=${val}`);
  };

  const handleManualLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    const mins = Number(manualMinutes);
    const dist = Number(manualDistance);
    if (!Number.isFinite(mins) || mins <= 0 || mins > 600) {
      showToast({ title: 'Duration must be between 1 and 600 minutes', tone: 'error' });
      return;
    }
    if (!Number.isFinite(dist) || dist < 0 || dist > 300) {
      showToast({ title: 'Distance must be between 0 and 300 km', tone: 'error' });
      return;
    }

    const durationSec = Math.round(mins * 60);
    const weightKg = user.weight && user.weight > 0 ? user.weight : 70;
    const met = manualType === 'running' ? 8.8 : manualType === 'cycling' ? 7.2 : 3.8;
    const calories = Math.round(met * weightKg * (mins / 60));
    const paceMinPerKm = dist > 0 ? mins / dist : 0;
    const paceStr =
      paceMinPerKm > 0
        ? `${Math.floor(paceMinPerKm)}:${String(Math.round((paceMinPerKm % 1) * 60)).padStart(2, '0')} /km`
        : '--';
    const steps =
      manualType === 'cycling' ? 0 : Math.round(dist * (manualType === 'running' ? 1150 : 1320));

    setManualSaving(true);
    try {
      const res = await activityService.recordSession({
        email: user.email,
        session_uuid: createUuid(),
        activity_type: manualType,
        duration_seconds: durationSec,
        target_type: 'time',
        target_value: Math.round(mins),
        distance_km: Number(dist.toFixed(2)),
        calories_burned: calories,
        avg_pace: paceStr,
        steps,
        tracking_source: 'manual_web',
      });
      if (res.data.success) {
        showToast({ title: 'Outdoor workout session recorded', tone: 'success' });
        setManualOpen(false);
        await loadData();
      } else {
        showToast({ title: res.data.message || 'Could not record session', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Recording session failed'), tone: 'error' });
    } finally {
      setManualSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outdoor Activity & GPS Routes"
        subtitle="Start real-time OpenStreetMap activity tracking or review your outdoor training load"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setManualOpen(true)}>
              Log Manual Session
            </Button>
            <Button size="sm" variant="outline" leftIcon={<History className="w-4 h-4" />} onClick={() => navigate('/activity/history')}>
              Activity History
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadData()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadData()}>
            Retry
          </Button>
        </div>
      )}

      {/* Daily Activity Summary KPIs */}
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
              label="Today Distance"
              value={`${(summary?.distance_km ?? 0).toFixed(2)} km`}
              subtext="Cumulative outdoor routes today"
              badge="GPS / Logged"
              badgeTone="info"
              icon={<MapPin className="w-5 h-5" />}
            />
            <StatCard
              label="Active Calories"
              value={`${summary?.calories_burned_kcal?.current ?? 0} kcal`}
              subtext={`Goal: ${summary?.calories_burned_kcal?.goal ?? 500} kcal`}
              badge={`${summary?.calories_burned_kcal?.progress_percent ?? 0}%`}
              badgeTone={(summary?.calories_burned_kcal?.progress_percent ?? 0) >= 80 ? 'optimal' : 'warning'}
              icon={<Flame className="w-5 h-5" />}
            />
            <StatCard
              label="Active Minutes"
              value={`${summary?.active_minutes?.current ?? 0} min`}
              subtext={`Goal: ${summary?.active_minutes?.goal ?? 45} min`}
              badge={`${summary?.active_minutes?.progress_percent ?? 0}%`}
              badgeTone="purple"
              icon={<Clock className="w-5 h-5" />}
            />
            <StatCard
              label="Sessions Logged"
              value={String(summary?.sessions_count ?? 0)}
              subtext="Today outdoor sessions"
              badge={`${sessions.length} total`}
              badgeTone="optimal"
              icon={<Activity className="w-5 h-5" />}
              onClick={() => navigate('/activity/history')}
            />
          </>
        )}
      </div>

      {/* Mode Selector + Goal Launch Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {MODES.map((m) => {
            const Icon = m.icon;
            const modeSessions = sessions.filter(
              (s) => s.activity_type.toUpperCase() === m.key.toUpperCase()
            );
            const totalKm = modeSessions.reduce((acc, s) => acc + (s.distance_km || 0), 0);
            const active = selectedMode === m.key;

            return (
              <Card
                key={m.key}
                onClick={() => setSelectedMode(m.key)}
                className={`space-y-3 transition-all ${
                  active ? 'ring-2 ring-[var(--vs-primary)] border-[var(--vs-primary)]' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[var(--vs-surface-alt)] text-[var(--vs-primary)] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  {active && <Badge tone="optimal">Selected</Badge>}
                </div>
                <div>
                  <h3 className="font-bold text-base">{m.title}</h3>
                  <p className="text-xs text-[var(--vs-text-muted)] mt-0.5">{m.subtitle}</p>
                </div>
                <div className="pt-2 border-t border-[var(--vs-border)] text-xs flex justify-between text-[var(--vs-text-secondary)]">
                  <span>{modeSessions.length} logged</span>
                  <span className="font-bold tabular-nums">{totalKm.toFixed(1)} km</span>
                </div>
              </Card>
            );
          })}
        </div>

        <Card className="space-y-4">
          <SectionHeader
            title={`Configure ${selectedMode.charAt(0).toUpperCase() + selectedMode.slice(1)}`}
            description="Set an optional session target before opening OpenStreetMap tracker"
          />

          <div className="flex gap-2">
            <Button
              size="sm"
              variant={goalType === 'time' ? 'primary' : 'outline'}
              onClick={() => {
                setGoalType('time');
                setTargetValue('30');
              }}
              fullWidth
            >
              Time Target
            </Button>
            <Button
              size="sm"
              variant={goalType === 'distance' ? 'primary' : 'outline'}
              onClick={() => {
                setGoalType('distance');
                setTargetValue('5');
              }}
              fullWidth
            >
              Distance Target
            </Button>
          </div>

          <TextInput
            label={goalType === 'time' ? 'Target Duration (minutes)' : 'Target Distance (km)'}
            type="number"
            min={1}
            step={goalType === 'time' ? 5 : 0.5}
            value={targetValue}
            onChange={(e) => setTargetValue(e.target.value)}
          />

          <Button
            size="md"
            fullWidth
            leftIcon={<Play className="w-4 h-4" />}
            onClick={handleLaunchTracker}
          >
            Start {selectedMode.charAt(0).toUpperCase() + selectedMode.slice(1)} with Map
          </Button>
        </Card>
      </div>

      <Dialog
        open={manualOpen}
        title="Log Manual Outdoor Session"
        subtitle="Record an outdoor session directly when not tracking live GPS in a browser"
        onClose={() => setManualOpen(false)}
      >
        <form onSubmit={handleManualLog} className="space-y-4">
          <SelectInput
            label="Activity Type"
            value={manualType}
            onChange={(e) => setManualType(e.target.value as TrackMode)}
            options={[
              { value: 'walking', label: 'Walking' },
              { value: 'running', label: 'Running' },
              { value: 'cycling', label: 'Cycling' },
            ]}
          />
          <TextInput
            label="Duration (minutes)"
            type="number"
            min={1}
            max={600}
            value={manualMinutes}
            onChange={(e) => setManualMinutes(e.target.value)}
            required
          />
          <TextInput
            label="Distance Covered (km)"
            type="number"
            min={0}
            max={300}
            step="0.01"
            value={manualDistance}
            onChange={(e) => setManualDistance(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setManualOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={manualSaving}>
              Save Session
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
