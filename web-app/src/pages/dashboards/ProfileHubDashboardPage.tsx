import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Clock,
  Database,
  HelpCircle,
  Info,
  Lock,
  RefreshCw,
  Shield,
  Sliders,
  Target,
  UserCheck,
  Watch,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  PageHeader,
  SectionHeader,
  StatCard,
  StatCardSkeleton,
} from '../../components/ui';
import { UserAvatar } from '../../components/UserAvatar';
import { settingsService, vitalsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import { extractApiError, getDisplayName } from '../../utils/helpers';

export function ProfileHubDashboardPage() {
  const { user, healthGoals, appSettings } = useAuthStore();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [counts, setCounts] = useState({
    unreadNotifications: 0,
    activeReminders: 0,
    connectedDevices: 0,
    activeSessions: 0,
  });

  const loadAccountSummary = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const id = { user_id: user.id, email: user.email };
      const [notifRes, remRes, devRes, sessRes] = await Promise.allSettled([
        settingsService.getNotifications(id),
        settingsService.getReminders(id),
        vitalsService.getConnectedDevices(id),
        settingsService.getLoginSessions(id),
      ]);

      setCounts({
        unreadNotifications:
          notifRes.status === 'fulfilled' && notifRes.value.data.success
            ? notifRes.value.data.unread_count ?? 0
            : 0,
        activeReminders:
          remRes.status === 'fulfilled' && remRes.value.data.success
            ? (remRes.value.data.reminders ?? []).filter((r) => r.is_enabled).length
            : 0,
        connectedDevices:
          devRes.status === 'fulfilled' && devRes.value.data.success
            ? (devRes.value.data.devices ?? []).filter((d) => d.is_connected).length
            : 0,
        activeSessions:
          sessRes.status === 'fulfilled' && sessRes.value.data.success
            ? sessRes.value.data.count ?? (sessRes.value.data.sessions ?? []).length
            : 0,
      });
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load profile hub counters.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadAccountSummary();
  }, [loadAccountSummary]);

  const displayName = getDisplayName(user);

  const hubLinks = [
    {
      title: 'Personal Biometrics & Avatar',
      desc: 'Edit full name, age, height, weight, and profile photo upload',
      route: '/profile/personal-info',
      icon: UserCheck,
      badge: user?.primary_goal || 'Profile',
    },
    {
      title: 'Health Goals & Daily Targets',
      desc: 'Primary focus and daily step, sleep, water, calorie & weight goals',
      route: '/profile/health-goals',
      icon: Target,
      badge: `${healthGoals?.target_steps ?? 8000} steps`,
    },
    {
      title: 'App Preferences & Password',
      desc: 'Units, dark theme, sync intervals, alerts, and password security',
      route: '/profile/settings',
      icon: Sliders,
      badge: appSettings?.metric_units || 'metric',
    },
    {
      title: 'Reminders & Schedules',
      desc: 'Hydration, medication, sleep, and workout recurring alerts',
      route: '/profile/reminders',
      icon: Clock,
      badge: `${counts.activeReminders} active`,
    },
    {
      title: 'Notifications Inbox',
      desc: 'Review clinical alerts, wellness milestones, and synced events',
      route: '/profile/notifications',
      icon: Bell,
      badge: `${counts.unreadNotifications} unread`,
    },
    {
      title: 'Paired Devices & Sensors',
      desc: 'Inspect smartwatch sync status, battery levels, and telemetry sources',
      route: '/vitals/devices',
      icon: Watch,
      badge: `${counts.connectedDevices} online`,
    },
    {
      title: 'Privacy & Login Sessions',
      desc: 'Manage logged-in web & mobile sessions and remote sign-out',
      route: '/profile/privacy',
      icon: Shield,
      badge: `${counts.activeSessions} sessions`,
    },
    {
      title: 'Health Data Permissions',
      desc: 'Control sensor read/write permissions for vitals, sleep, and hydration',
      route: '/profile/permissions',
      icon: Lock,
      badge: 'Permissions',
    },
    {
      title: 'Data Management & Export',
      desc: 'View cloud footprint and export your complete health archive as JSON',
      route: '/profile/data-management',
      icon: Database,
      badge: 'JSON Export',
    },
    {
      title: 'Help & Support Center',
      desc: 'Submit support tickets and inspect resolution history',
      route: '/profile/support',
      icon: HelpCircle,
      badge: 'Support',
    },
    {
      title: 'About VitalSync & Policies',
      desc: 'Version details, capabilities summary, and clinical privacy disclaimer',
      route: '/profile/about',
      icon: Info,
      badge: 'Version Info',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Account Hub"
        subtitle="Identity details, biometric profile, connected devices, reminders, and privacy controls"
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="w-4 h-4" />}
            onClick={() => void loadAccountSummary()}
            disabled={loading}
          >
            Refresh
          </Button>
        }
      />

      {errorBanner && <ErrorBanner message={errorBanner} onRetry={() => void loadAccountSummary()} />}

      {/* User Identity Card */}
      <Card className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <UserAvatar user={user} sizeClass="w-16 h-16 rounded-2xl text-xl" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold">{displayName}</h2>
              {user?.primary_goal && <Badge tone="optimal">{user.primary_goal}</Badge>}
            </div>
            <p className="text-sm text-[var(--vs-text-secondary)]">{user?.email}</p>
            <div className="flex flex-wrap gap-3 text-xs text-[var(--vs-text-muted)] pt-0.5">
              <span>Age: {user?.age ?? '--'}</span>
              <span>Gender: {user?.gender || '--'}</span>
              <span>Height: {user?.height ? `${user.height} cm` : '--'}</span>
              <span>Weight: {user?.weight ? `${user.weight} kg` : '--'}</span>
              <span>Units: {appSettings?.metric_units || 'metric'}</span>
            </div>
          </div>
        </div>

        <Button variant="primary" size="md" onClick={() => navigate('/profile/personal-info')}>
          Edit Profile
        </Button>
      </Card>

      {/* Live Account Summary Counters */}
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
              label="Unread Notifications"
              value={String(counts.unreadNotifications)}
              badge={counts.unreadNotifications > 0 ? 'Action' : 'All Read'}
              badgeTone={counts.unreadNotifications > 0 ? 'warning' : 'optimal'}
              icon={<Bell className="w-5 h-5" />}
              onClick={() => navigate('/profile/notifications')}
            />
            <StatCard
              label="Active Reminders"
              value={String(counts.activeReminders)}
              badge="Scheduled"
              badgeTone="info"
              icon={<Clock className="w-5 h-5" />}
              onClick={() => navigate('/profile/reminders')}
            />
            <StatCard
              label="Connected Devices"
              value={String(counts.connectedDevices)}
              badge={counts.connectedDevices > 0 ? 'Synced' : 'None Online'}
              badgeTone={counts.connectedDevices > 0 ? 'optimal' : 'neutral'}
              icon={<Watch className="w-5 h-5" />}
              onClick={() => navigate('/vitals/devices')}
            />
            <StatCard
              label="Login Sessions"
              value={String(counts.activeSessions)}
              badge="Active Devices"
              badgeTone="purple"
              icon={<Shield className="w-5 h-5" />}
              onClick={() => navigate('/profile/privacy')}
            />
          </>
        )}
      </div>

      {/* Navigation Directory Grid */}
      <div>
        <SectionHeader
          title="Account & Settings Directory"
          description="Open any section to manage your VitalSync preferences and clinical data"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {hubLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Card
                key={item.route}
                onClick={() => navigate(item.route)}
                className="flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--vs-surface-alt)] text-[var(--vs-primary)] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">{item.title}</h3>
                    <p className="text-xs text-[var(--vs-text-secondary)] mt-0.5">{item.desc}</p>
                  </div>
                </div>
                <Badge tone="neutral">{item.badge}</Badge>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
