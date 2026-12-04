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
import { Calendar, Droplets, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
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
  TextInput,
  useToast,
  type TableColumn,
} from '../../components/ui';
import { Hydration7DayChart } from '../../components/WeeklyCharts';
import { sleepHydrationService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { HydrationResponse } from '../../types/vitals';
import { getTodayDateString } from '../../utils/env';
import { extractApiError } from '../../utils/helpers';

export function HydrationDetailPage() {
  const { user, refreshUserBundle } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [selectedDate, setSelectedDate] = useState(getTodayDateString());
  const [loading, setLoading] = useState(true);
  const [logging, setLogging] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [hydration, setHydration] = useState<HydrationResponse['hydration']>(null);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [weeklyAgg, setWeeklyAgg] = useState<
    Array<{ week_label: string; total_volume_ml: number; completion_rate_percent: number }>
  >([]);

  const [customMl, setCustomMl] = useState('');
  const [targetMlInput, setTargetMlInput] = useState('2500');
  const [remindersEnabled, setRemindersEnabled] = useState(true);

  const [deleteLogId, setDeleteLogId] = useState<number | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadHydration = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const id = { user_id: user.id, email: user.email };
      const [dayRes, weekRes] = await Promise.allSettled([
        sleepHydrationService.getHydration(id, selectedDate),
        sleepHydrationService.getWeeklyHydrationHistory(id),
      ]);

      if (dayRes.status === 'fulfilled' && dayRes.value.data.success) {
        const h = dayRes.value.data.hydration ?? null;
        setHydration(h);
        setAiSummary(dayRes.value.data.ai_summary || h?.ai_summary || '');
        if (h?.target_ml) setTargetMlInput(String(h.target_ml));
        if (typeof h?.reminders_enabled === 'boolean') setRemindersEnabled(h.reminders_enabled);
      } else {
        setErrorBanner('Unable to load hydration intake data from backend.');
      }

      if (weekRes.status === 'fulfilled' && weekRes.value.data.success) {
        setWeeklyAgg(weekRes.value.data.data?.weekly_history ?? []);
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load hydration tracker.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email, selectedDate]);

  useEffect(() => {
    void loadHydration();
  }, [loadHydration]);

  const handleAddWater = async (amountMl: number) => {
    if (!user?.email || logging) return;
    if (!Number.isFinite(amountMl) || amountMl <= 0 || amountMl > 5000) {
      showToast({ title: 'Enter water amount between 1 and 5000 ml', tone: 'error' });
      return;
    }

    setLogging(true);
    try {
      const res = await sleepHydrationService.logWater({
        email: user.email,
        amount_ml: Math.round(amountMl),
        date_string: selectedDate,
      });
      if (res.data.success) {
        showToast({ title: `Added +${Math.round(amountMl)} ml water`, tone: 'success' });
        setCustomMl('');
        await loadHydration();
      } else {
        showToast({ title: res.data.message || 'Could not log water', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Water log failed'), tone: 'error' });
    } finally {
      setLogging(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    const goal = Number(targetMlInput);
    if (!Number.isInteger(goal) || goal < 500 || goal > 10000) {
      showToast({ title: 'Target must be between 500 and 10,000 ml', tone: 'error' });
      return;
    }
    setSavingSettings(true);
    try {
      const res = await sleepHydrationService.updateHydrationSettings({
        email: user.email,
        target_ml: goal,
        reminders_enabled: remindersEnabled,
      });
      if (res.data.success) {
        showToast({ title: 'Hydration target & reminders saved', tone: 'success' });
        await Promise.all([loadHydration(), refreshUserBundle()]);
      } else {
        showToast({ title: res.data.message || 'Could not update settings', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Update failed'), tone: 'error' });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!user?.email) return;
    setDeleting(true);
    try {
      if (resetOpen) {
        await sleepHydrationService.resetHydrationDate(user.email, selectedDate);
        showToast({ title: `Hydration cleared for ${selectedDate}`, tone: 'success' });
        setResetOpen(false);
      } else if (deleteLogId !== null) {
        await sleepHydrationService.deleteHydrationLog(user.email, deleteLogId);
        showToast({ title: 'Water log removed', tone: 'success' });
        setDeleteLogId(null);
      }
      await loadHydration();
    } catch (err) {
      showToast({ title: extractApiError(err, 'Delete failed'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const logColumns: Array<
    TableColumn<{ id: number; amount_ml: number; logged_at: string; time_formatted: string }>
  > = [
    {
      key: 'amount',
      header: 'Intake Amount',
      render: (r) => <span className="font-bold tabular-nums">+{r.amount_ml} ml</span>,
    },
    {
      key: 'time',
      header: 'Time Logged',
      render: (r) => <span className="text-xs text-[var(--vs-text-secondary)]">{r.time_formatted || r.logged_at}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => (
        <Button size="sm" variant="ghost" onClick={() => setDeleteLogId(r.id)} title="Remove entry">
          <Trash2 className="w-4 h-4 text-[var(--vs-danger)]" />
        </Button>
      ),
    },
  ];

  const consumed = hydration?.consumed_ml ?? 0;
  const target = hydration?.target_ml ?? 2500;
  const pct = hydration?.progress_percent ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hydration Tracker"
        subtitle="Daily fluid balance, quick bottle/cup presets, 7-day intake consistency, and goal reminders"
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
                aria-label="Hydration date"
              />
            </div>
            {(hydration?.logs?.length ?? 0) > 0 && (
              <Button size="sm" variant="danger" leftIcon={<Trash2 className="w-4 h-4" />} onClick={() => setResetOpen(true)}>
                Clear Day
              </Button>
            )}
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadHydration()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadHydration()}>
            Retry
          </Button>
        </div>
      )}

      {/* KPI Row */}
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
              label="Intake Today"
              value={`${consumed.toLocaleString()} ml`}
              subtext={`Daily target: ${target.toLocaleString()} ml`}
              badge={`${pct}%`}
              badgeTone={pct >= 80 ? 'optimal' : 'info'}
              icon={<Droplets className="w-5 h-5" />}
            />
            <StatCard
              label="Glass Equivalents"
              value={`${hydration?.glass_equivalent ?? Math.round(consumed / 250)} cups`}
              subtext="250 ml standard glass"
              badge="Fluid Volume"
              badgeTone="info"
              icon={<Droplets className="w-5 h-5" />}
            />
            <StatCard
              label="Weekly Cumulative"
              value={`${(hydration?.weekly_total_ml ?? 0).toLocaleString()} ml`}
              subtext="Rolling 7-day hydration sum"
              badge="7-Day Total"
              badgeTone="purple"
              icon={<Droplets className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      {/* Quick Log Strip + AI Tip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionHeader title="Quick Water Intake" description="Log standard cup sizes or enter a custom volume in milliliters" />
            <Badge tone={pct >= 100 ? 'optimal' : 'info'}>{pct}% Completed</Badge>
          </div>

          <div className="h-3 rounded-full bg-[var(--vs-surface-alt)] overflow-hidden">
            <div
              className="h-full bg-sky-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, pct)}%` }}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[150, 250, 500, 750].map((ml) => (
              <Button
                key={ml}
                size="sm"
                variant="secondary"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() => void handleAddWater(ml)}
                disabled={logging}
              >
                +{ml} ml
              </Button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAddWater(Number(customMl));
            }}
            className="flex flex-wrap items-end gap-3 pt-1"
          >
            <div className="w-44">
              <TextInput
                label="Custom Amount (ml)"
                type="number"
                min={1}
                max={5000}
                value={customMl}
                onChange={(e) => setCustomMl(e.target.value)}
                placeholder="e.g. 330"
              />
            </div>
            <Button type="submit" loading={logging}>
              Log Custom Water
            </Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--vs-primary)]" />
            <h3 className="font-bold text-sm">Hydration Goal & Insights</h3>
          </div>
          {aiSummary && (
            <p className="text-xs text-[var(--vs-text-secondary)] bg-[var(--vs-surface-alt)] p-3 rounded-xl border border-[var(--vs-border)] leading-relaxed">
              {aiSummary}
            </p>
          )}
          <form onSubmit={handleSaveSettings} className="space-y-3">
            <TextInput
              label="Daily Target (ml)"
              type="number"
              min={500}
              max={10000}
              step={100}
              value={targetMlInput}
              onChange={(e) => setTargetMlInput(e.target.value)}
              required
            />
            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={remindersEnabled}
                onChange={(e) => setRemindersEnabled(e.target.checked)}
                className="rounded border-[var(--vs-border)] text-[var(--vs-primary)]"
              />
              <span>Enable daily hydration reminder preference</span>
            </label>
            <Button type="submit" size="sm" variant="outline" fullWidth loading={savingSettings}>
              Save Hydration Preferences
            </Button>
          </form>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <SectionHeader title="7-Day Daily Hydration" description="Recent daily fluid intake vs target line" />
          <Hydration7DayChart data={hydration?.weekly_history ?? []} />
        </Card>

        <Card className="space-y-3">
          <SectionHeader title="Multi-Week Volume History" description="Weekly hydration cumulative volumes" />
          {weeklyAgg.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-[var(--vs-text-muted)] text-center px-6">
              Multi-week totals will populate once multiple weeks of hydration data are recorded.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyAgg} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="week_label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${Number(val ?? 0).toLocaleString()} ml`, 'Weekly Total']}
                    contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }}
                  />
                  <Bar dataKey="total_volume_ml" fill="#0284C7" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Logs Table */}
      <div className="space-y-3">
        <SectionHeader title={`Intake Entries on ${selectedDate}`} />
        {loading ? (
          <TableSkeleton rows={4} />
        ) : (
          <DataTable
            columns={logColumns}
            data={hydration?.logs ?? []}
            rowKey={(r) => r.id}
            emptyTitle="No hydration entries logged on this date"
            emptyDescription="Use the quick water buttons above to record your intake."
          />
        )}
      </div>

      <ConfirmDialog
        open={deleteLogId !== null || resetOpen}
        title={resetOpen ? `Clear all water logs on ${selectedDate}?` : 'Delete hydration entry?'}
        description={
          resetOpen
            ? 'All recorded water entries for this date will be permanently deleted.'
            : 'Remove this water log from your daily total?'
        }
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => {
          setDeleteLogId(null);
          setResetOpen(false);
        }}
      />
    </div>
  );
}
