import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, LogOut, RefreshCw, Shield, Smartphone } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  PageHeader,
  SectionHeader,
  TableSkeleton,
  useToast,
  type TableColumn,
} from '../../components/ui';
import { settingsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { LoginSessionItem } from '../../types/aiProfile';
import { extractApiError } from '../../utils/helpers';

export function PrivacySecurityPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [sessions, setSessions] = useState<LoginSessionItem[]>([]);
  const [confirmLogoutOthers, setConfirmLogoutOthers] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadSessions = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await settingsService.getLoginSessions({ user_id: user.id, email: user.email });
      if (res.data.success) {
        setSessions(res.data.sessions ?? []);
      } else {
        setErrorBanner('Could not fetch active login sessions.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load login sessions.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const handleLogoutOthers = async () => {
    if (!user?.id) return;
    setLoggingOut(true);
    try {
      const res = await settingsService.logoutOtherSessions({ user_id: user.id, email: user.email });
      if (res.data.success) {
        showToast({ title: 'Signed out of all other sessions', tone: 'success' });
        setConfirmLogoutOthers(false);
        await loadSessions();
      } else {
        showToast({ title: res.data.message || 'Operation failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Failed to terminate other sessions'), tone: 'error' });
    } finally {
      setLoggingOut(false);
    }
  };

  const columns: Array<TableColumn<LoginSessionItem>> = [
    {
      key: 'device',
      header: 'Device',
      render: (s) => (
        <div className="flex items-center gap-2.5">
          <Smartphone className="w-4 h-4 text-[var(--vs-primary)] shrink-0" />
          <div>
            <p className="font-semibold text-sm">{s.device_name || 'Web / Mobile Client'}</p>
            <p className="text-xs text-[var(--vs-text-muted)]">{s.device_os || 'Client'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'ip',
      header: 'IP / Location',
      render: (s) => (
        <span className="text-xs text-[var(--vs-text-secondary)]">
          {[s.ip_address, s.location].filter(Boolean).join(' • ') || '--'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => (
        <Badge tone={s.is_current ? 'optimal' : 'neutral'}>
          {s.is_current ? 'Current Session' : 'Active'}
        </Badge>
      ),
    },
    {
      key: 'last',
      header: 'Last Active',
      render: (s) => <span className="text-xs text-[var(--vs-text-muted)]">{s.last_active || '--'}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Privacy & Login Sessions"
        subtitle="Inspect active devices signed into VitalSync and manage privacy preferences"
        onBack={() => navigate('/profile')}
        actions={
          <div className="flex flex-wrap gap-2">
            {sessions.length > 1 && (
              <Button size="sm" variant="danger" leftIcon={<LogOut className="w-4 h-4" />} onClick={() => setConfirmLogoutOthers(true)}>
                Log Out Other Devices
              </Button>
            )}
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadSessions()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadSessions()}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card onClick={() => navigate('/profile/permissions')} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-[var(--vs-primary)]" />
            <div>
              <h3 className="font-bold text-sm">Health Sensor Permissions</h3>
              <p className="text-xs text-[var(--vs-text-muted)]">Toggle vital, activity, sleep &amp; hydration permissions</p>
            </div>
          </div>
          <Badge tone="info">Manage →</Badge>
        </Card>

        <Card onClick={() => navigate('/profile/data-management')} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-[var(--vs-primary)]" />
            <div>
              <h3 className="font-bold text-sm">Health Data Export &amp; Storage</h3>
              <p className="text-xs text-[var(--vs-text-muted)]">View storage usage and download JSON archive</p>
            </div>
          </div>
          <Badge tone="purple">Export →</Badge>
        </Card>
      </div>

      <div className="space-y-3">
        <SectionHeader title="Active Login Sessions" />
        {loading ? (
          <TableSkeleton rows={4} />
        ) : (
          <DataTable
            columns={columns}
            data={sessions}
            rowKey={(s) => s.id}
            emptyTitle="No active session records"
            emptyDescription="Session history appears here whenever you authenticate on web or Android."
          />
        )}
      </div>

      <ConfirmDialog
        open={confirmLogoutOthers}
        title="Sign out of all other sessions?"
        description="Every mobile and web session besides your current one will be revoked."
        confirmLabel="Revoke Others"
        danger
        loading={loggingOut}
        onConfirm={() => void handleLogoutOthers()}
        onClose={() => setConfirmLogoutOthers(false)}
      />
    </div>
  );
}
