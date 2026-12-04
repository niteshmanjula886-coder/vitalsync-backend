import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  BatteryCharging,
  Bluetooth,
  BluetoothOff,
  Info,
  Plus,
  RefreshCw,
  Watch,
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
import { vitalsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { ConnectedDeviceItem } from '../../types/vitals';
import { extractApiError } from '../../utils/helpers';

export function ConnectedDevicesPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [devices, setDevices] = useState<ConnectedDeviceItem[]>([]);

  const [pairOpen, setPairOpen] = useState(false);
  const [deviceName, setDeviceName] = useState('');
  const [deviceType, setDeviceType] = useState('Smart Watch');
  const [macAddress, setMacAddress] = useState('');
  const [batteryLevel, setBatteryLevel] = useState('90');
  const [pairing, setPairing] = useState(false);

  // Sync wearable telemetry form
  const [syncHr, setSyncHr] = useState('');
  const [syncSpo2, setSyncSpo2] = useState('');
  const [syncSys, setSyncSys] = useState('');
  const [syncDia, setSyncDia] = useState('');
  const [syncing, setSyncing] = useState(false);

  const webBleSupported =
    typeof navigator !== 'undefined' && 'bluetooth' in navigator;

  const loadDevices = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await vitalsService.getConnectedDevices({
        user_id: user.id,
        email: user.email,
      });
      if (res.data.success) {
        setDevices(res.data.devices ?? []);
      } else {
        setErrorBanner('Unable to load connected devices from server.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load paired wearables.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadDevices();
  }, [loadDevices]);

  const handlePairDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !deviceName.trim()) {
      showToast({ title: 'Device name is required', tone: 'error' });
      return;
    }
    const bat = Number(batteryLevel);
    if (!Number.isFinite(bat) || bat < 0 || bat > 100) {
      showToast({ title: 'Battery level must be 0–100%', tone: 'error' });
      return;
    }

    setPairing(true);
    try {
      await vitalsService.addConnectedDevice({
        user_id: user.id,
        email: user.email,
        device_name: deviceName.trim(),
        device_type: deviceType,
        battery_level: Math.round(bat),
        is_connected: true,
      });

      if (macAddress.trim()) {
        await vitalsService.pairBluetoothDevice({
          user_id: user.id,
          email: user.email,
          device_name: deviceName.trim(),
          mac_address: macAddress.trim().toUpperCase(),
          device_category: deviceType.toLowerCase().includes('bp') ? 'bp_cuff' : 'smartwatch',
          battery_level: Math.round(bat),
        });
      }

      showToast({ title: `${deviceName.trim()} registered successfully`, tone: 'success' });
      setPairOpen(false);
      setDeviceName('');
      setMacAddress('');
      await loadDevices();
    } catch (err) {
      showToast({ title: extractApiError(err, 'Device registration failed'), tone: 'error' });
    } finally {
      setPairing(false);
    }
  };

  const handleSyncVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    const hr = syncHr ? Number(syncHr) : undefined;
    const spo2 = syncSpo2 ? Number(syncSpo2) : undefined;
    const sys = syncSys ? Number(syncSys) : undefined;
    const dia = syncDia ? Number(syncDia) : undefined;

    if (!hr && !spo2 && (!sys || !dia)) {
      showToast({ title: 'Enter at least Heart Rate, SpO2, or Blood Pressure to sync', tone: 'error' });
      return;
    }

    setSyncing(true);
    try {
      const res = await vitalsService.syncBluetoothVitals({
        user_id: user.id,
        email: user.email,
        readings: [
          {
            heart_rate: hr,
            spo2,
            systolic_bp: sys,
            diastolic_bp: dia,
            source: 'Wearable Sync',
          },
        ],
      });
      if (res.data.success) {
        showToast({ title: 'Wearable telemetry synced cleanly', tone: 'success' });
        setSyncHr('');
        setSyncSpo2('');
        setSyncSys('');
        setSyncDia('');
        await loadDevices();
      } else {
        showToast({ title: res.data.message || 'Telemetry sync failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Telemetry sync failed'), tone: 'error' });
    } finally {
      setSyncing(false);
    }
  };

  const connectedCount = devices.filter((d) => d.is_connected).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Connected Devices & Wearable Sync"
        subtitle="Manage paired smartwatches, pulse oximeters, blood pressure cuffs, and telemetry sync"
        onBack={() => navigate('/vitals')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setPairOpen(true)}>
              Register Device
            </Button>
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadDevices()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadDevices()}>
            Retry
          </Button>
        </div>
      )}

      {/* Browser BLE Hardware Notice */}
      <div className="rounded-2xl border border-sky-200 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/30 p-3.5 flex items-start gap-3 text-xs text-sky-900 dark:text-sky-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-600" />
        <p>
          Background Android Bluetooth Low Energy (BLE) GATT scanning runs natively inside the Android app (`BluetoothLeScanner`).{' '}
          {webBleSupported
            ? 'Your browser detects the Web Bluetooth API for foreground interactions, while paired wearable state and synced readings come directly from your VitalSync MySQL account.'
            : 'This browser session does not expose background BLE GATT hardware; manage your paired device registry and sync telemetry payloads directly below.'}
        </p>
      </div>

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
              label="Paired Devices"
              value={String(devices.length)}
              subtext="Registered wearable profiles"
              badge="Registry"
              badgeTone="info"
              icon={<Watch className="w-5 h-5" />}
            />
            <StatCard
              label="Online / Synced"
              value={String(connectedCount)}
              subtext="Currently marked active"
              badge={connectedCount > 0 ? 'Active' : 'Offline'}
              badgeTone={connectedCount > 0 ? 'optimal' : 'neutral'}
              icon={<Bluetooth className="w-5 h-5" />}
            />
            <StatCard
              label="Avg Battery"
              value={
                devices.length > 0
                  ? `${Math.round(devices.reduce((s, d) => s + d.battery_level, 0) / devices.length)}%`
                  : '--'
              }
              subtext="Across registered sensors"
              badge="Power"
              badgeTone="purple"
              icon={<BatteryCharging className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Device List */}
        <div className="lg:col-span-2 space-y-3">
          <SectionHeader
            title="Registered Wearables & Sensors"
            description="Devices synchronized with VitalSync cloud telemetry"
          />
          {devices.length === 0 ? (
            <Card className="py-10 text-center space-y-3">
              <p className="text-sm font-semibold">No wearables registered yet</p>
              <p className="text-xs text-[var(--vs-text-muted)]">
                Pair a device from the VitalSync Android app or register one here to start syncing telemetry.
              </p>
              <div>
                <Button size="sm" variant="primary" onClick={() => setPairOpen(true)}>
                  Register First Device
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {devices.map((dev) => (
                <Card key={dev.id} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[var(--vs-surface-alt)] text-[var(--vs-primary)] flex items-center justify-center shrink-0">
                        {dev.is_connected ? (
                          <Bluetooth className="w-5 h-5" />
                        ) : (
                          <BluetoothOff className="w-5 h-5 text-[var(--vs-text-muted)]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{dev.device_name}</p>
                        <p className="text-xs text-[var(--vs-text-muted)]">{dev.device_type}</p>
                      </div>
                    </div>
                    <Badge tone={dev.is_connected ? 'optimal' : 'neutral'}>
                      {dev.is_connected ? 'Connected' : 'Offline'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[var(--vs-text-secondary)] pt-1 border-t border-[var(--vs-border)]">
                    <span>Battery: {dev.battery_level}%</span>
                    <span>Synced: {dev.last_synced_formatted || dev.last_synced || 'Pending'}</span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Manual Wearable Payload Sync */}
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--vs-primary)]" />
            <h3 className="font-bold text-sm">Sync Wearable Telemetry</h3>
          </div>
          <p className="text-xs text-[var(--vs-text-secondary)]">
            Push a sensor reading batch directly to `api/bluetooth/sync_vitals.php`.
          </p>
          <form onSubmit={handleSyncVitals} className="space-y-3">
            <TextInput
              label="Heart Rate (BPM)"
              type="number"
              min={30}
              max={240}
              value={syncHr}
              onChange={(e) => setSyncHr(e.target.value)}
              placeholder="e.g. 72"
            />
            <TextInput
              label="SpO2 (%)"
              type="number"
              min={50}
              max={100}
              value={syncSpo2}
              onChange={(e) => setSyncSpo2(e.target.value)}
              placeholder="e.g. 98"
            />
            <div className="grid grid-cols-2 gap-2">
              <TextInput
                label="Systolic (mmHg)"
                type="number"
                min={60}
                max={260}
                value={syncSys}
                onChange={(e) => setSyncSys(e.target.value)}
                placeholder="118"
              />
              <TextInput
                label="Diastolic (mmHg)"
                type="number"
                min={30}
                max={160}
                value={syncDia}
                onChange={(e) => setSyncDia(e.target.value)}
                placeholder="76"
              />
            </div>
            <Button type="submit" fullWidth loading={syncing}>
              Sync Telemetry Batch
            </Button>
          </form>
        </Card>
      </div>

      <Dialog
        open={pairOpen}
        title="Register Wearable Device"
        subtitle="Add a health watch, ring, oximeter, or blood pressure monitor to your account"
        onClose={() => setPairOpen(false)}
      >
        <form onSubmit={handlePairDevice} className="space-y-4">
          <TextInput
            label="Device Name"
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            placeholder="e.g. Garmin Vivosmart 5"
            required
          />
          <SelectInput
            label="Device Type"
            value={deviceType}
            onChange={(e) => setDeviceType(e.target.value)}
            options={[
              { value: 'Smart Watch', label: 'Smart Watch' },
              { value: 'Fitness Band', label: 'Fitness Band' },
              { value: 'Pulse Oximeter', label: 'Pulse Oximeter' },
              { value: 'BP Monitor', label: 'Blood Pressure Cuff' },
              { value: 'Smart Ring', label: 'Smart Ring' },
            ]}
          />
          <TextInput
            label="BLE MAC Address (optional)"
            value={macAddress}
            onChange={(e) => setMacAddress(e.target.value)}
            placeholder="AA:BB:CC:DD:EE:FF"
          />
          <TextInput
            label="Battery Level (%)"
            type="number"
            min={0}
            max={100}
            value={batteryLevel}
            onChange={(e) => setBatteryLevel(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPairOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pairing}>
              Register Device
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
