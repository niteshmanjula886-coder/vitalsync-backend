import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, RefreshCw, Save } from 'lucide-react';
import { Button, Card, PageHeader, StatCardSkeleton, useToast } from '../../components/ui';
import { settingsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { HealthPermissionsDto } from '../../types/aiProfile';
import { extractApiError } from '../../utils/helpers';

export function HealthPermissionsPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [perms, setPerms] = useState<HealthPermissionsDto>({
    vital_signs: true,
    activity: true,
    sleep: true,
    hydration: true,
    write_health_data: true,
  });

  const loadPermissions = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await settingsService.getPermissions({ user_id: user.id, email: user.email });
      if (res.data.success && res.data.permissions) {
        setPerms(res.data.permissions);
      } else {
        setErrorBanner('Could not fetch health data permissions.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load permissions.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadPermissions();
  }, [loadPermissions]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    try {
      const res = await settingsService.updatePermissions({
        user_id: user.id,
        email: user.email,
        ...perms,
      });
      if (res.data.success) {
        showToast({ title: 'Health permissions updated', tone: 'success' });
      } else {
        showToast({ title: res.data.message || 'Save failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Save permissions failed'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const fields: Array<{ key: keyof HealthPermissionsDto; title: string; desc: string }> = [
    { key: 'vital_signs', title: 'Vital Signs Telemetry', desc: 'Read heart rate, SpO2, and blood pressure streams' },
    { key: 'activity', title: 'Physical Activity & Steps', desc: 'Sync outdoor routes, workouts, and daily steps' },
    { key: 'sleep', title: 'Sleep Recovery Stages', desc: 'Read nightly sleep durations and quality metrics' },
    { key: 'hydration', title: 'Hydration Intake Logs', desc: 'Track fluid balance across devices' },
    { key: 'write_health_data', title: 'Write Health Records', desc: 'Allow VitalSync web & mobile to save manual logs' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Health Data Permissions"
        subtitle="Manage read/write consent flags for vitals, activity, sleep, and hydration data"
        onBack={() => navigate('/profile/privacy')}
        actions={
          <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadPermissions()} disabled={loading}>
            Refresh
          </Button>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadPermissions()}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <StatCardSkeleton />
      ) : (
        <Card>
          <form onSubmit={handleSave} className="space-y-4">
            {fields.map((f) => (
              <label
                key={f.key}
                className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-alt)] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Lock className="w-4 h-4 text-[var(--vs-primary)] shrink-0" />
                  <div>
                    <p className="font-bold text-sm">{f.title}</p>
                    <p className="text-xs text-[var(--vs-text-muted)]">{f.desc}</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={perms[f.key]}
                  onChange={(e) => setPerms((p) => ({ ...p, [f.key]: e.target.checked }))}
                  className="rounded border-[var(--vs-border)] text-[var(--vs-primary)] w-4 h-4"
                />
              </label>
            ))}

            <div className="flex justify-end pt-2">
              <Button type="submit" leftIcon={<Save className="w-4 h-4" />} loading={saving}>
                Save Permissions
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
