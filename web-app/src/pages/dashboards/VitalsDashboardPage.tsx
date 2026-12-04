import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Bluetooth,
  BluetoothOff,
  Droplets,
  Footprints,
  HeartPulse,
  Moon,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  Watch,
  Wind,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorBanner,
  PageHeader,
  SectionHeader,
  StatCard,
  StatCardSkeleton,
  TableSkeleton,
  useToast,
  type TableColumn,
} from '../../components/ui';
import { QuickLogVitalsDialog, type QuickVitalMode } from '../../components/QuickLogVitalsDialog';
import { vitalsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { VitalsSummaryPreview } from '../../types/auth';
import type { ConnectedDeviceItem, VitalReadingItem } from '../../types/vitals';
import { extractApiError } from '../../utils/helpers';

export function VitalsDashboardPage() {
  const { user, healthGoals } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [logMode, setLogMode] = useState<QuickVitalMode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VitalReadingItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [filterType, setFilterType] = useState<string>('all');

  const [summary, setSummary] = useState<VitalsSummaryPreview['summary'] | null>(null);
  const [bmiData, setBmiData] = useState<{
    value?: number;
    category?: string;
    weight_kg?: number;
    height_cm?: number;
  } | null>(null);
  const [devices, setDevices] = useState<ConnectedDeviceItem[]>([]);
  const [readings, setReadings] = useState<VitalReadingItem[]>([]);

  const loadVitalsHub = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const id = { user_id: user.id, email: user.email };
      const [sumRes, bmiRes, devRes, readRes] = await Promise.allSettled([
        vitalsService.getSummary(id),
        vitalsService.getBmi(id),
        vitalsService.getConnectedDevices(id),
        vitalsService.getReadings({
          ...id,
          reading_type: filterType === 'all' ? undefined : filterType,
          limit: 20,
        }),
      ]);

      let failCount = 0;
      if (sumRes.status === 'fulfilled' && sumRes.value.data.success) {
        setSummary(sumRes.value.data.summary ?? null);
      } else {
        failCount++;
      }

      if (bmiRes.status === 'fulfilled' && bmiRes.value.data.success) {
        setBmiData(bmiRes.value.data.bmi ?? null);
      }

      if (devRes.status === 'fulfilled' && devRes.value.data.success) {
        setDevices(devRes.value.data.devices ?? []);
      }

      if (readRes.status === 'fulfilled' && readRes.value.data.success) {
        setReadings(readRes.value.data.readings ?? []);
      } else {
        failCount++;
      }

      if (failCount >= 2) {
        setErrorBanner('Unable to reach vital signs services. Please verify backend connection.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load vital signs hub.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email, filterType]);

  useEffect(() => {
    void loadVitalsHub();
  }, [loadVitalsHub]);

  const handleConfirmDelete = async () => {
    if (!user?.id || !deleteTarget) return;
    setDeleting(true);
    try {
      const res = await vitalsService.deleteReading(deleteTarget.id, {
        user_id: user.id,
        email: user.email,
      });
      if (res.data.success) {
        showToast({ title: 'Vital reading removed', tone: 'success' });
        setDeleteTarget(null);
        await loadVitalsHub();
      } else {
        showToast({ title: res.data.message || 'Could not delete reading', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Delete failed'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const readingColumns: Array<TableColumn<VitalReadingItem>> = [
    {
      key: 'type',
      header: 'Vital Type',
      render: (r) => (
        <span className="font-semibold capitalize">{r.reading_type.replace(/_/g, ' ')}</span>
      ),
    },
    {
      key: 'value',
      header: 'Measurement',
      render: (r) => (
        <span className="font-bold tabular-nums">
          {r.value_text ||
            (r.value_numeric !== null && r.value_numeric !== undefined
              ? `${r.value_numeric}${r.value_secondary ? `/${r.value_secondary}` : ''} ${r.unit ?? ''}`
              : '--')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge
          tone={
            r.status_label?.toLowerCase().includes('normal') ||
            r.status_label?.toLowerCase().includes('optimal')
              ? 'optimal'
              : r.status_label?.toLowerCase().includes('high') ||
                  r.status_label?.toLowerCase().includes('critical')
                ? 'critical'
                : 'info'
          }
        >
          {r.status_label || 'Logged'}
        </Badge>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      render: (r) => <span className="text-xs text-[var(--vs-text-secondary)]">{r.source || 'Manual'}</span>,
    },
    {
      key: 'recorded',
      header: 'Recorded At',
      render: (r) => <span className="text-xs text-[var(--vs-text-secondary)]">{r.recorded_at}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setDeleteTarget(r)}
          title="Delete reading"
        >
          <Trash2 className="w-4 h-4 text-[var(--vs-danger)]" />
        </Button>
      ),
    },
  ];

  const s = summary;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vital Signs & Trackers Hub"
        subtitle="Real-time clinical metrics, paired wearables, sleep recovery, hydration, and historical logs"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setLogMode('heart_rate')}>
              Log HR
            </Button>
            <Button variant="secondary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setLogMode('spo2')}>
              Log SpO2
            </Button>
            <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setLogMode('blood_pressure')}>
              Log BP
            </Button>
            <Button variant="outline" size="sm" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadVitalsHub()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && <ErrorBanner message={errorBanner} onRetry={() => void loadVitalsHub()} />}

      {/* 8 Tracker KPI Cards */}
      <div>
        <SectionHeader
          title="Biometric & Wellness Trackers"
          description="Click any metric card to inspect dedicated clinical guidance or tracker details"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {loading ? (
            <>
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </>
          ) : (
            <>
              <StatCard
                label="Heart Rate"
                value={s?.heart_rate?.has_data ? `${s.heart_rate.bpm} BPM` : '-- BPM'}
                badge={s?.heart_rate?.status || 'No data'}
                badgeTone={s?.heart_rate?.has_data ? 'optimal' : 'neutral'}
                icon={<HeartPulse className="w-5 h-5" />}
                onClick={() => navigate('/vitals/heart-rate')}
              />
              <StatCard
                label="Blood Oxygen (SpO2)"
                value={s?.spo2?.has_data ? `${s.spo2.percentage}%` : '--%'}
                badge={s?.spo2?.status || 'No data'}
                badgeTone={s?.spo2?.has_data ? 'info' : 'neutral'}
                icon={<Wind className="w-5 h-5" />}
                onClick={() => navigate('/vitals/spo2')}
              />
              <StatCard
                label="Blood Pressure"
                value={s?.blood_pressure?.has_data ? s.blood_pressure.text : '--/-- mmHg'}
                badge={s?.blood_pressure?.status || 'No data'}
                badgeTone={s?.blood_pressure?.has_data ? 'optimal' : 'neutral'}
                icon={<Activity className="w-5 h-5" />}
                onClick={() => navigate('/vitals/blood-pressure')}
              />
              <StatCard
                label="Daily Steps"
                value={(s?.steps?.current ?? 0).toLocaleString()}
                subtext={`Goal: ${(s?.steps?.goal ?? healthGoals?.target_steps ?? 8000).toLocaleString()}`}
                badge={`${s?.steps?.progress_percent ?? 0}% goal`}
                badgeTone={(s?.steps?.progress_percent ?? 0) >= 80 ? 'optimal' : 'info'}
                icon={<Footprints className="w-5 h-5" />}
                onClick={() => navigate('/vitals/steps')}
              />
              <StatCard
                label="Sleep Recovery"
                value={s?.sleep?.duration_formatted || '--'}
                subtext={s?.sleep?.sleep_score ? `Quality score: ${s.sleep.sleep_score}%` : 'No record today'}
                badge={s?.sleep?.quality || 'Log sleep'}
                badgeTone={s?.sleep?.sleep_score ? 'purple' : 'neutral'}
                icon={<Moon className="w-5 h-5" />}
                onClick={() => navigate('/vitals/sleep')}
              />
              <StatCard
                label="Hydration"
                value={`${(s?.hydration?.consumed_ml ?? 0).toLocaleString()} ml`}
                subtext={`Target: ${(s?.hydration?.target_ml ?? healthGoals?.target_water_ml ?? 2500).toLocaleString()} ml`}
                badge={`${s?.hydration?.progress_percent ?? 0}%`}
                badgeTone="info"
                icon={<Droplets className="w-5 h-5" />}
                onClick={() => navigate('/vitals/hydration')}
              />
              <StatCard
                label="Body Mass Index"
                value={bmiData?.value ? bmiData.value.toFixed(1) : '--'}
                subtext={
                  bmiData?.weight_kg && bmiData?.height_cm
                    ? `${bmiData.weight_kg} kg • ${bmiData.height_cm} cm`
                    : 'Update profile height & weight'
                }
                badge={bmiData?.category || 'Unset'}
                badgeTone="neutral"
                icon={<Scale className="w-5 h-5" />}
                onClick={() => navigate('/vitals/bmi')}
              />
              <StatCard
                label="Connected Wearables"
                value={`${devices.filter((d) => d.is_connected).length} Active`}
                subtext={`${devices.length} total paired device${devices.length === 1 ? '' : 's'}`}
                badge={devices.some((d) => d.is_connected) ? 'Synced' : 'Manage'}
                badgeTone={devices.some((d) => d.is_connected) ? 'optimal' : 'neutral'}
                icon={<Watch className="w-5 h-5" />}
                onClick={() => navigate('/vitals/devices')}
              />
            </>
          )}
        </div>
      </div>

      {/* Connected Devices Strip */}
      <Card className="space-y-4">
        <SectionHeader
          title="Paired Devices & Sensors"
          description="Live telemetry sources linked to your VitalSync account"
          action={
            <Button size="sm" variant="outline" onClick={() => navigate('/vitals/devices')}>
              Manage Devices →
            </Button>
          }
        />
        {devices.length === 0 ? (
          <EmptyState
            compact
            icon={<Watch className="w-5 h-5" />}
            title="No wearable devices paired"
            description="Register a smartwatch, pulse oximeter, or blood pressure cuff to start syncing telemetry."
            actionLabel="Manage Devices"
            onAction={() => navigate('/vitals/devices')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {devices.map((dev) => (
              <div
                key={dev.id}
                className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-alt)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-[var(--vs-surface)] text-[var(--vs-primary)] shrink-0">
                    {dev.is_connected ? <Bluetooth className="w-4 h-4" /> : <BluetoothOff className="w-4 h-4 text-[var(--vs-text-muted)]" />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{dev.device_name}</p>
                    <p className="text-xs text-[var(--vs-text-muted)]">
                      {dev.device_type} • Battery {dev.battery_level}%
                    </p>
                  </div>
                </div>
                <Badge tone={dev.is_connected ? 'optimal' : 'neutral'}>
                  {dev.is_connected ? 'Connected' : 'Offline'}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Readings History DataTable */}
      <div className="space-y-3">
        <SectionHeader
          title="Vital Signs History"
          description="Filter and review every manual or synced reading stored in MySQL"
          action={
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', label: 'All' },
                { key: 'heart_rate', label: 'Heart Rate' },
                { key: 'spo2', label: 'SpO2' },
                { key: 'blood_pressure', label: 'Blood Pressure' },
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
            columns={readingColumns}
            data={readings}
            rowKey={(r) => r.id}
            emptyTitle="No vital readings found"
            emptyDescription="Use the + Log buttons above to record Heart Rate, SpO2, or Blood Pressure."
          />
        )}
      </div>

      {logMode && user?.email && (
        <QuickLogVitalsDialog
          open
          mode={logMode}
          userId={user.id}
          email={user.email}
          onClose={() => setLogMode(null)}
          onSaved={() => void loadVitalsHub()}
        />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete vital reading?"
        description={`Remove this ${deleteTarget?.reading_type.replace(/_/g, ' ') || 'vital'} record permanently?`}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
