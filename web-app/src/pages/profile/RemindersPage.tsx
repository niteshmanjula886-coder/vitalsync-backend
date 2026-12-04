import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  PageHeader,
  SelectInput,
  StatCardSkeleton,
  TextInput,
  useToast,
} from '../../components/ui';
import { settingsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { ReminderItem } from '../../types/aiProfile';
import { extractApiError } from '../../utils/helpers';

export function RemindersPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);

  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [reminderType, setReminderType] = useState('Hydration');
  const [time, setTime] = useState('09:00');
  const [frequency, setFrequency] = useState('Daily');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ReminderItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadReminders = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await settingsService.getReminders({ user_id: user.id, email: user.email });
      if (res.data.success) {
        setReminders(res.data.reminders ?? []);
      } else {
        setErrorBanner('Could not fetch reminders.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load reminders.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadReminders();
  }, [loadReminders]);

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !title.trim()) {
      showToast({ title: 'Reminder title is required', tone: 'error' });
      return;
    }

    setSaving(true);
    try {
      const res = await settingsService.addReminder({
        user_id: user.id,
        email: user.email,
        title: title.trim(),
        reminder_type: reminderType,
        time,
        frequency,
        sound_vibration: true,
        is_enabled: true,
        notes: notes.trim() || undefined,
      });
      if (res.data.success) {
        showToast({ title: 'Reminder created', tone: 'success' });
        setAddOpen(false);
        setTitle('');
        setNotes('');
        await loadReminders();
      } else {
        showToast({ title: res.data.message || 'Could not create reminder', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Create reminder failed'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (rem: ReminderItem) => {
    if (!user?.id) return;
    try {
      const res = await settingsService.updateReminder({
        user_id: user.id,
        email: user.email,
        id: rem.id,
        is_enabled: !rem.is_enabled,
      });
      if (res.data.success) {
        showToast({
          title: !rem.is_enabled ? 'Reminder enabled' : 'Reminder paused',
          tone: 'info',
        });
        await loadReminders();
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Update failed'), tone: 'error' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!user?.id || !deleteTarget) return;
    setDeleting(true);
    try {
      const res = await settingsService.deleteReminder(deleteTarget.id, user.id);
      if (res.data.success) {
        showToast({ title: 'Reminder deleted', tone: 'success' });
        setDeleteTarget(null);
        await loadReminders();
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Delete failed'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Health Reminders & Schedules"
        subtitle="Manage recurring hydration, medication, sleep, and workout alerts"
        onBack={() => navigate('/profile')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setAddOpen(true)}>
              New Reminder
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadReminders()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadReminders()}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : reminders.length === 0 ? (
        <Card className="py-12 text-center space-y-3">
          <p className="font-bold text-sm">No reminders configured yet</p>
          <p className="text-xs text-[var(--vs-text-muted)]">
            Create recurring alerts for drinking water, checking BP, or evening sleep wind-down.
          </p>
          <div>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              Add First Reminder
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reminders.map((rem) => (
            <Card key={rem.id} className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--vs-surface-alt)] text-[var(--vs-primary)] flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-sm">{rem.title}</h3>
                    {rem.reminder_type && <Badge tone="neutral">{rem.reminder_type}</Badge>}
                  </div>
                  <p className="text-xs text-[var(--vs-text-secondary)]">
                    {rem.time} • {rem.frequency}
                  </p>
                  {rem.notes && <p className="text-xs text-[var(--vs-text-muted)]">{rem.notes}</p>}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={rem.is_enabled ? 'primary' : 'outline'}
                  onClick={() => void handleToggle(rem)}
                >
                  {rem.is_enabled ? 'On' : 'Off'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(rem)}>
                  <Trash2 className="w-4 h-4 text-[var(--vs-danger)]" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={addOpen}
        title="Create Health Reminder"
        subtitle="Saved to your VitalSync account across mobile and web"
        onClose={() => setAddOpen(false)}
      >
        <form onSubmit={handleAddReminder} className="space-y-4">
          <TextInput
            label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Evening Blood Pressure Check"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <SelectInput
              label="Category"
              value={reminderType}
              onChange={(e) => setReminderType(e.target.value)}
              options={[
                { value: 'Hydration', label: 'Hydration' },
                { value: 'Medication', label: 'Medication' },
                { value: 'Vitals', label: 'Vitals Check' },
                { value: 'Workout', label: 'Workout' },
                { value: 'Sleep', label: 'Sleep Wind-down' },
              ]}
            />
            <TextInput label="Time" type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
          </div>
          <SelectInput
            label="Frequency"
            value={frequency}
            onChange={(e) => setFrequency(e.target.value)}
            options={[
              { value: 'Daily', label: 'Daily' },
              { value: 'Weekdays', label: 'Weekdays' },
              { value: 'Weekends', label: 'Weekends' },
              { value: 'Weekly', label: 'Weekly' },
            ]}
          />
          <TextInput label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Reminder
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete reminder?"
        description={`Remove "${deleteTarget?.title || ''}" permanently?`}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
