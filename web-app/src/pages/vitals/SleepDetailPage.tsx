import React, { useCallback, useEffect, useState } from 'react';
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
import { Calendar, Clock, Info, Moon, RefreshCw, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  PageHeader,
  SectionHeader,
  StatCard,
  StatCardSkeleton,
  TextInput,
  useToast,
} from '../../components/ui';
import { sleepHydrationService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { SleepDetailResponse } from '../../types/vitals';
import { getTodayDateString } from '../../utils/env';
import { extractApiError } from '../../utils/helpers';

function computeDurationMinutes(bedtime: string, wakeTime: string): number {
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  if (!Number.isFinite(bh) || !Number.isFinite(bm) || !Number.isFinite(wh) || !Number.isFinite(wm)) {
    return 0;
  }
  const start = bh * 60 + bm;
  let end = wh * 60 + wm;
  if (end <= start) end += 24 * 60;
  return end - start;
}

function format12h(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function SleepDetailPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [selectedDate, setSelectedDate] = useState(getTodayDateString());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [bedtime, setBedtime] = useState('22:30');
  const [wakeTime, setWakeTime] = useState('06:30');
  const [sleep, setSleep] = useState<SleepDetailResponse['sleep']>(null);

  const loadSleep = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await sleepHydrationService.getSleep(
        { user_id: user.id, email: user.email },
        selectedDate
      );
      if (res.data.success) {
        setSleep(res.data.sleep ?? null);
      } else {
        setErrorBanner(res.data.message || 'Unable to fetch sleep record.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load sleep detail.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email, selectedDate]);

  useEffect(() => {
    void loadSleep();
  }, [loadSleep]);

  const handleLogSleep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    const durationMinutes = computeDurationMinutes(bedtime, wakeTime);
    if (durationMinutes <= 0 || durationMinutes > 1440) {
      showToast({ title: 'Enter valid bedtime and wake time (1 to 1440 min)', tone: 'error' });
      return;
    }

    const hrs = durationMinutes / 60;
    const score =
      hrs >= 7 && hrs <= 9 ? 88 : hrs >= 6 ? 72 : Math.max(40, Math.round(hrs * 10));
    const quality = hrs >= 7.5 ? 'Optimal' : hrs >= 6 ? 'Fair' : 'Poor';

    setSaving(true);
    try {
      const res = await sleepHydrationService.logSleep({
        user_id: user.id,
        email: user.email,
        date_string: selectedDate,
        bedtime: format12h(bedtime),
        wake_time: format12h(wakeTime),
        duration_minutes: durationMinutes,
        sleep_score: score,
        quality_label: quality,
      });
      if (res.data.success) {
        showToast({ title: 'Sleep session logged successfully', tone: 'success' });
        await loadSleep();
      } else {
        showToast({ title: res.data.message || 'Failed to log sleep', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Failed to save sleep session'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    if (!user?.id) return;
    setResetting(true);
    try {
      const res = await sleepHydrationService.resetSleep(
        { user_id: user.id, email: user.email },
        selectedDate
      );
      if (res.data.success) {
        showToast({ title: `Sleep record cleared for ${selectedDate}`, tone: 'success' });
        setResetOpen(false);
        await loadSleep();
      } else {
        showToast({ title: res.data.message || 'Reset failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Reset failed'), tone: 'error' });
    } finally {
      setResetting(false);
    }
  };

  const stages = sleep?.stages;
  const hasRecord = (sleep?.duration_minutes ?? 0) > 0;
  const historyData = [...(sleep?.recent_history ?? [])]
    .reverse()
    .map((h) => ({
      date: h.date.slice(5),
      hours: Number((h.duration_minutes / 60).toFixed(1)),
      score: h.sleep_score,
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sleep Tracker & Recovery Stages"
        subtitle="Nightly duration, sleep quality score, architecture stages, and 7-day rest consistency"
        onBack={() => navigate('/vitals')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] px-3 py-1.5 text-sm">
              <Calendar className="w-4 h-4 text-[var(--vs-primary)]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-sm outline-none"
                aria-label="Sleep date"
              />
            </div>
            {hasRecord && (
              <Button size="sm" variant="danger" leftIcon={<Trash2 className="w-4 h-4" />} onClick={() => setResetOpen(true)}>
                Reset Night
              </Button>
            )}
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadSleep()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadSleep()}>
            Retry
          </Button>
        </div>
      )}

      <div className="rounded-2xl border border-purple-200 dark:border-purple-900/50 bg-purple-50/70 dark:bg-purple-950/30 p-3.5 flex items-start gap-3 text-xs text-purple-950 dark:text-purple-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-purple-600" />
        <p>
          Background overnight snore/cough acoustic classification runs on Android&apos;s foreground AudioRecord service. The web portal displays all synced durations, scores, and sleep architecture stages and supports full manual sleep logging &amp; reset.
        </p>
      </div>

      {/* Top KPI Cards */}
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
              label="Total Sleep Duration"
              value={hasRecord ? sleep?.duration_formatted || '--' : '0h 0m'}
              subtext={`Record date: ${sleep?.date || selectedDate}`}
              badge={sleep?.quality || 'No record'}
              badgeTone={hasRecord ? 'purple' : 'neutral'}
              icon={<Moon className="w-5 h-5" />}
            />
            <StatCard
              label="Sleep Quality Score"
              value={sleep?.sleep_score ? `${sleep.sleep_score}%` : '--'}
              subtext="Composite recovery index"
              badge={(sleep?.sleep_score ?? 0) >= 75 ? 'Optimal' : hasRecord ? 'Fair' : 'Unlogged'}
              badgeTone={(sleep?.sleep_score ?? 0) >= 75 ? 'optimal' : 'neutral'}
              icon={<Moon className="w-5 h-5" />}
            />
            <StatCard
              label="Sleep Window"
              value={
                sleep?.bedtime && sleep?.wake_time
                  ? `${sleep.bedtime} – ${sleep.wake_time}`
                  : '--'
              }
              subtext="Recorded bedtime to wake"
              badge="Schedule"
              badgeTone="info"
              icon={<Clock className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      {/* Sleep Stages Architecture */}
      <Card className="space-y-4">
        <SectionHeader
          title="Sleep Architecture Stages"
          description="Deep restorative, Light sleep, REM dreaming, and Awake time"
        />
        {!hasRecord || !stages ? (
          <div className="py-6 text-center text-sm text-[var(--vs-text-muted)]">
            No sleep architecture recorded for {selectedDate}. Log a sleep session below to compute sleep stage splits.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-5 w-full rounded-full overflow-hidden flex">
              <div style={{ width: `${stages.deep_sleep_percent}%`, backgroundColor: '#5B21B6' }} title={`Deep ${stages.deep_sleep_minutes}m`} />
              <div style={{ width: `${stages.light_sleep_percent}%`, backgroundColor: '#38BDF8' }} title={`Light ${stages.light_sleep_minutes}m`} />
              <div style={{ width: `${stages.rem_sleep_percent}%`, backgroundColor: '#A855F7' }} title={`REM ${stages.rem_sleep_minutes}m`} />
              <div style={{ width: `${Math.max(2, 100 - stages.deep_sleep_percent - stages.light_sleep_percent - stages.rem_sleep_percent)}%`, backgroundColor: '#F59E0B' }} title={`Awake ${stages.awake_minutes}m`} />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)]">
                <p className="text-xs text-[var(--vs-text-muted)]">Deep Sleep</p>
                <p className="font-bold mt-0.5">{stages.deep_sleep_minutes} min ({stages.deep_sleep_percent}%)</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)]">
                <p className="text-xs text-[var(--vs-text-muted)]">Light Sleep</p>
                <p className="font-bold mt-0.5">{stages.light_sleep_minutes} min ({stages.light_sleep_percent}%)</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)]">
                <p className="text-xs text-[var(--vs-text-muted)]">REM Sleep</p>
                <p className="font-bold mt-0.5">{stages.rem_sleep_minutes} min ({stages.rem_sleep_percent}%)</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)]">
                <p className="text-xs text-[var(--vs-text-muted)]">Awake</p>
                <p className="font-bold mt-0.5">{stages.awake_minutes} min</p>
              </div>
            </div>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Manual Sleep Logger */}
        <Card className="space-y-4">
          <SectionHeader
            title={`Log Sleep (${selectedDate})`}
            description="Computes sleep duration, architecture stages, and quality score"
          />
          <form onSubmit={handleLogSleep} className="space-y-4">
            <TextInput
              label="Bedtime"
              type="time"
              value={bedtime}
              onChange={(e) => setBedtime(e.target.value)}
              required
            />
            <TextInput
              label="Wake Time"
              type="time"
              value={wakeTime}
              onChange={(e) => setWakeTime(e.target.value)}
              required
            />
            <p className="text-xs text-[var(--vs-text-muted)]">
              Estimated duration:{' '}
              <span className="font-bold text-[var(--vs-text-primary)]">
                {Math.floor(computeDurationMinutes(bedtime, wakeTime) / 60)}h{' '}
                {computeDurationMinutes(bedtime, wakeTime) % 60}m
              </span>
            </p>
            <Button type="submit" fullWidth loading={saving}>
              Save Sleep Session
            </Button>
          </form>
        </Card>

        {/* 7-Day Sleep History Chart */}
        <Card className="lg:col-span-2 space-y-3">
          <SectionHeader
            title="Recent Nights Duration (hrs)"
            description="Historical sleep lengths over the past 7 logged nights"
          />
          {historyData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-[var(--vs-text-muted)] text-center px-6">
              No recent sleep history recorded yet. Save a sleep entry on the left to view your nightly trend.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={historyData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} unit="h" />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0} hrs`, 'Sleep Duration']}
                    contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }}
                  />
                  <Bar dataKey="hours" fill="#7C3AED" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Reset sleep record?"
        description={`Clear all sleep logs stored for ${selectedDate}?`}
        confirmLabel="Reset Night"
        danger
        loading={resetting}
        onConfirm={() => void handleConfirmReset()}
        onClose={() => setResetOpen(false)}
      />
    </div>
  );
}
