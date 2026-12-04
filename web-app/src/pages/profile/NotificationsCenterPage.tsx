import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Info, RefreshCw, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  PageHeader,
  StatCardSkeleton,
  useToast,
} from '../../components/ui';
import { settingsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { NotificationItem } from '../../types/aiProfile';
import { extractApiError } from '../../utils/helpers';

export function NotificationsCenterPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [clearOpen, setClearOpen] = useState(false);
  const [acting, setActing] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await settingsService.getNotifications({ user_id: user.id, email: user.email });
      if (res.data.success) {
        setNotifications(res.data.notifications ?? []);
        setUnreadCount(res.data.unread_count ?? 0);
      } else {
        setErrorBanner('Could not fetch notifications.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load notifications inbox.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleAction = async (
    action: 'mark_read' | 'mark_all_read' | 'clear_all',
    id?: number
  ) => {
    if (!user?.id) return;
    setActing(true);
    try {
      const res = await settingsService.handleNotification({
        user_id: user.id,
        email: user.email,
        action,
        id,
      });
      if (res.data.success) {
        if (action === 'mark_all_read') showToast({ title: 'All notifications marked read', tone: 'success' });
        if (action === 'clear_all') {
          showToast({ title: 'Notifications cleared', tone: 'success' });
          setClearOpen(false);
        }
        await loadNotifications();
        window.dispatchEvent(new CustomEvent('vitalsync:notifications-updated'));
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Action failed'), tone: 'error' });
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications Center"
        subtitle={`${unreadCount} unread alert${unreadCount === 1 ? '' : 's'} synced from VitalSync`}
        onBack={() => navigate('/profile')}
        actions={
          <div className="flex flex-wrap gap-2">
            {unreadCount > 0 && (
              <Button size="sm" variant="secondary" leftIcon={<CheckCheck className="w-4 h-4" />} onClick={() => void handleAction('mark_all_read')} disabled={acting}>
                Mark All Read
              </Button>
            )}
            {notifications.length > 0 && (
              <Button size="sm" variant="danger" leftIcon={<Trash2 className="w-4 h-4" />} onClick={() => setClearOpen(true)} disabled={acting}>
                Clear All
              </Button>
            )}
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadNotifications()} disabled={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      <div className="rounded-2xl border border-sky-200 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/30 p-3.5 flex items-start gap-3 text-xs text-sky-900 dark:text-sky-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-600" />
        <p>
          Background Firebase Cloud Messaging (FCM) system-tray push alerts are handled natively by Android (`VitalSyncFirebaseMessagingService`). Your persisted notification center is synchronized below.
        </p>
      </div>

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadNotifications()}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : notifications.length === 0 ? (
        <Card className="py-12 text-center space-y-2">
          <p className="font-bold text-sm">You&apos;re all caught up</p>
          <p className="text-xs text-[var(--vs-text-muted)]">No notifications in your inbox right now.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <Card
              key={n.id}
              className={`flex items-start justify-between gap-4 ${
                !n.is_read ? 'border-[var(--vs-primary)]/60 bg-teal-50/30 dark:bg-teal-950/20' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--vs-surface-alt)] text-[var(--vs-primary)] flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-sm">{n.title}</h3>
                    {!n.is_read && <Badge tone="optimal">Unread</Badge>}
                  </div>
                  <p className="text-xs text-[var(--vs-text-secondary)]">{n.description}</p>
                  <p className="text-[11px] text-[var(--vs-text-muted)]">
                    {n.time_ago || n.created_at || ''}
                  </p>
                </div>
              </div>

              {!n.is_read && (
                <Button size="sm" variant="outline" onClick={() => void handleAction('mark_read', n.id)}>
                  Mark Read
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={clearOpen}
        title="Clear all notifications?"
        description="Permanently clear your notification inbox?"
        confirmLabel="Clear All"
        danger
        loading={acting}
        onConfirm={() => void handleAction('clear_all')}
        onClose={() => setClearOpen(false)}
      />
    </div>
  );
}
