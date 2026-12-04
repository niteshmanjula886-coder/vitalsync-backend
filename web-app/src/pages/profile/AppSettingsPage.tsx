import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, RefreshCw, Save, Sliders } from 'lucide-react';
import {
  Button,
  Card,
  PageHeader,
  SectionHeader,
  SelectInput,
  StatCardSkeleton,
  TextInput,
  useToast,
} from '../../components/ui';
import { authService, settingsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import { useTheme } from '../../store/ThemeContext';
import { extractApiError } from '../../utils/helpers';

export function AppSettingsPage() {
  const { user, appSettings, refreshUserBundle } = useAuthStore();
  const { setThemeMode } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const [pushNotifications, setPushNotifications] = useState(appSettings?.push_notifications ?? true);
  const [vitalAlerts, setVitalAlerts] = useState(appSettings?.vital_alerts ?? true);
  const [dailyReminders, setDailyReminders] = useState(appSettings?.daily_reminders ?? true);
  const [aiInsights, setAiInsights] = useState(appSettings?.ai_insights ?? true);
  const [metricUnits, setMetricUnits] = useState(appSettings?.metric_units || 'metric');
  const [darkMode, setDarkMode] = useState(appSettings?.dark_mode ?? false);
  const [syncInterval, setSyncInterval] = useState(String(appSettings?.data_sync_interval ?? 15));

  // Change password state
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const loadSettings = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const res = await settingsService.getAppSettings({ user_id: user.id, email: user.email });
      if (res.data.success && res.data.settings) {
        const s = res.data.settings;
        setPushNotifications(Boolean(s.push_notifications));
        setVitalAlerts(Boolean(s.vital_alerts));
        setDailyReminders(Boolean(s.daily_reminders));
        setAiInsights(s.ai_insights !== false);
        setMetricUnits(s.metric_units || 'metric');
        setDarkMode(Boolean(s.dark_mode));
        setSyncInterval(String(s.data_sync_interval || 15));
      }
    } catch {
      // keep store values
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSavingSettings(true);
    try {
      const res = await settingsService.updateAppSettings({
        user_id: user.id,
        email: user.email,
        push_notifications: pushNotifications,
        vital_alerts: vitalAlerts,
        daily_reminders: dailyReminders,
        ai_insights: aiInsights,
        metric_units: metricUnits,
        dark_mode: darkMode,
        data_sync_interval: Number(syncInterval) || 15,
      });
      if (res.data.success) {
        setThemeMode(darkMode ? 'dark' : 'light');
        showToast({ title: 'Application settings updated', tone: 'success' });
        await refreshUserBundle();
      } else {
        showToast({ title: res.data.message || 'Could not update settings', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Save settings failed'), tone: 'error' });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    if (newPass.length < 6) {
      showToast({ title: 'New password must be at least 6 characters', tone: 'error' });
      return;
    }
    if (newPass !== confirmPass) {
      showToast({ title: 'New password confirmation does not match', tone: 'error' });
      return;
    }

    setChangingPass(true);
    try {
      const res = await authService.changePassword({
        email: user.email,
        current_password: curPass,
        new_password: newPass,
        confirm_password: confirmPass,
      });
      if (res.data.success) {
        showToast({ title: 'Password updated successfully', tone: 'success' });
        setCurPass('');
        setNewPass('');
        setConfirmPass('');
      } else {
        showToast({ title: res.data.message || 'Password update failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Password change failed'), tone: 'error' });
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="App Settings & Security"
        subtitle="Configure alerts, measurement units, appearance, sync interval, and account password"
        onBack={() => navigate('/profile')}
        actions={
          <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadSettings()} disabled={loading}>
            Refresh
          </Button>
        }
      />

      {loading ? (
        <StatCardSkeleton />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[var(--vs-primary)]" />
              <SectionHeader title="Preferences & Alerts" />
            </div>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="space-y-2.5 text-sm">
                {[
                  { label: 'Push Notifications', val: pushNotifications, set: setPushNotifications },
                  { label: 'Critical Vital Alerts', val: vitalAlerts, set: setVitalAlerts },
                  { label: 'Daily Schedule Reminders', val: dailyReminders, set: setDailyReminders },
                  { label: 'AI Health Insights & Cards', val: aiInsights, set: setAiInsights },
                  { label: 'Dark Theme Mode', val: darkMode, set: setDarkMode },
                ].map((item) => (
                  <label
                    key={item.label}
                    className="flex items-center justify-between p-3 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-alt)] cursor-pointer"
                  >
                    <span className="font-medium">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.val}
                      onChange={(e) => item.set(e.target.checked)}
                      className="rounded border-[var(--vs-border)] text-[var(--vs-primary)] w-4 h-4"
                    />
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <SelectInput
                  label="Unit System"
                  value={metricUnits}
                  onChange={(e) => setMetricUnits(e.target.value)}
                  options={[
                    { value: 'metric', label: 'Metric (kg, cm, km)' },
                    { value: 'imperial', label: 'Imperial (lb, ft, mi)' },
                  ]}
                />
                <SelectInput
                  label="Sync Interval"
                  value={syncInterval}
                  onChange={(e) => setSyncInterval(e.target.value)}
                  options={[
                    { value: '5', label: 'Every 5 minutes' },
                    { value: '15', label: 'Every 15 minutes' },
                    { value: '30', label: 'Every 30 minutes' },
                    { value: '60', label: 'Hourly' },
                  ]}
                />
              </div>

              <Button type="submit" fullWidth leftIcon={<Save className="w-4 h-4" />} loading={savingSettings}>
                Save Preferences
              </Button>
            </form>
          </Card>

          <Card className="space-y-4 h-fit">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[var(--vs-primary)]" />
              <SectionHeader title="Change Account Password" />
            </div>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <TextInput
                label="Current Password"
                type="password"
                value={curPass}
                onChange={(e) => setCurPass(e.target.value)}
                required
              />
              <TextInput
                label="New Password (min 6 chars)"
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                required
              />
              <TextInput
                label="Confirm New Password"
                type="password"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                required
              />
              <Button type="submit" variant="secondary" fullWidth loading={changingPass}>
                Update Password
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
