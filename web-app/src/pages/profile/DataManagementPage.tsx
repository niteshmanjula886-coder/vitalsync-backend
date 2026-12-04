import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cloud, Database, Download, HardDrive, RefreshCw } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  SectionHeader,
  StatCard,
  StatCardSkeleton,
  useToast,
} from '../../components/ui';
import { settingsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import { extractApiError } from '../../utils/helpers';

export function DataManagementPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [storage, setStorage] = useState<{
    total_mb: number;
    health_data_mb: number;
    cache_mb: number;
    auto_backup_enabled: boolean;
    last_backup: string;
  } | null>(null);

  const loadStorage = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await settingsService.getStorageInfo({ user_id: user.id, email: user.email });
      if (res.data.success && res.data.storage) {
        setStorage(res.data.storage);
      } else {
        setErrorBanner('Could not fetch storage breakdown.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to fetch data storage info.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadStorage();
  }, [loadStorage]);

  const handleExportJson = async () => {
    if (!user?.id) return;
    setExporting(true);
    try {
      const res = await settingsService.exportHealthData({ user_id: user.id, email: user.email });
      if (res.data.success) {
        const blob = new Blob(
          [JSON.stringify(res.data.export ?? res.data.data ?? res.data, null, 2)],
          { type: 'application/json' }
        );
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vitalsync_export_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast({ title: 'Health archive downloaded (.json)', tone: 'success' });
      } else {
        showToast({ title: 'Export did not return payload', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Health data export failed'), tone: 'error' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Management & Export"
        subtitle="Inspect cloud record footprint and export your complete VitalSync archive"
        onBack={() => navigate('/profile/privacy')}
        actions={
          <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadStorage()} disabled={loading}>
            Refresh
          </Button>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadStorage()}>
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
              label="Total Footprint"
              value={`${storage?.total_mb ?? 0} MB`}
              badge="Cloud Archive"
              badgeTone="info"
              icon={<HardDrive className="w-5 h-5" />}
            />
            <StatCard
              label="Health Telemetry"
              value={`${storage?.health_data_mb ?? 0} MB`}
              subtext="Vitals, workouts, nutrition, sleep"
              badge="Encrypted"
              badgeTone="optimal"
              icon={<Database className="w-5 h-5" />}
            />
            <StatCard
              label="Backup Status"
              value={storage?.auto_backup_enabled ? 'Auto Enabled' : 'Manual'}
              subtext={`Last backup: ${storage?.last_backup || '--'}`}
              badge={`${storage?.cache_mb ?? 0} MB cache`}
              badgeTone="purple"
              icon={<Cloud className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <SectionHeader title="Download Personal Health Archive" />
            <Badge tone="info">JSON Format</Badge>
          </div>
          <p className="text-xs text-[var(--vs-text-secondary)]">
            Generates an offline JSON bundle of your profile, vitals history, sleep logs, workouts, and nutrition records.
          </p>
        </div>
        <Button leftIcon={<Download className="w-4 h-4" />} loading={exporting} onClick={() => void handleExportJson()}>
          Export JSON Archive
        </Button>
      </Card>
    </div>
  );
}
