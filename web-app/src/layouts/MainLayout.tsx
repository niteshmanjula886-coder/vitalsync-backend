import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  FileText,
  HeartPulse,
  Home,
  LogOut,
  Menu,
  Moon,
  Sparkles,
  Sun,
  User as UserIcon,
  Utensils,
  X,
} from 'lucide-react';
import { Badge, BrandLogo, Button, ConfirmDialog, ErrorBanner } from '../components/ui';
import { UserAvatar } from '../components/UserAvatar';
import { useBackendStatus } from '../hooks/useBackendStatus';
import { settingsService } from '../services';
import { useAuthStore } from '../store/AuthContext';
import { useTheme } from '../store/ThemeContext';
import { getDisplayName } from '../utils/helpers';

interface NavGroup {
  section: string;
  items: Array<{ to: string; label: string; icon: typeof Home; end?: boolean }>;
}

const SIDEBAR_GROUPS: NavGroup[] = [
  {
    section: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: Home, end: true },
      { to: '/vitals', label: 'Vital Signs', icon: HeartPulse },
      { to: '/activity/start', label: 'Outdoor Activity', icon: Activity },
    ],
  },
  {
    section: 'Fitness & Fuel',
    items: [
      { to: '/gym', label: 'Gym Mode', icon: Dumbbell },
      { to: '/nutrition', label: 'Nutrition (IFCT)', icon: Utensils },
    ],
  },
  {
    section: 'Intelligence',
    items: [
      { to: '/ai', label: 'AI Analytics', icon: Sparkles, end: true },
      { to: '/ai/chat', label: 'VitalSync AI Chat', icon: Sparkles },
      { to: '/reports/weekly', label: 'Weekly Report', icon: FileText },
    ],
  },
  {
    section: 'Workspace',
    items: [
      { to: '/profile', label: 'Profile & Settings', icon: UserIcon },
    ],
  },
];

const MOBILE_BOTTOM_TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/vitals', label: 'Vitals', icon: HeartPulse, end: false },
  { to: '/ai', label: 'AI', icon: Sparkles, end: false },
  { to: '/gym', label: 'Gym', icon: Dumbbell, end: false },
  { to: '/profile', label: 'Profile', icon: UserIcon, end: false },
];

export function MainLayout() {
  const { user, logout } = useAuthStore();
  const { isDark, setThemeMode } = useTheme();
  const { status: backendStatus, error: backendError, refresh: refreshBackend } = useBackendStatus();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    const fetchUnread = () => {
      settingsService
        .getNotifications({ user_id: user.id, email: user.email })
        .then((res) => {
          if (!cancelled && res.data.success) {
            setUnreadCount(res.data.unread_count ?? 0);
          }
        })
        .catch(() => {
          // non-blocking topbar badge
        });
    };
    fetchUnread();
    window.addEventListener('vitalsync:notifications-updated', fetchUnread);
    return () => {
      cancelled = true;
      window.removeEventListener('vitalsync:notifications-updated', fetchUnread);
    };
  }, [user?.id, user?.email]);

  const displayName = getDisplayName(user);

  const pageLabel = useMemo(() => {
    const match = SIDEBAR_GROUPS.flatMap((g) => g.items).find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    );
    return match?.label || 'VitalSync Workspace';
  }, [location.pathname]);

  const confirmSignOut = () => {
    setSignOutOpen(false);
    setDrawerOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[var(--vs-bg)] text-[var(--vs-text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3 focus:py-2 focus:rounded-xl focus:bg-[var(--vs-primary)] focus:text-white focus:text-xs focus:font-bold"
      >
        Skip to main content
      </a>
      {/* Desktop & Tablet Sidebar */}
      <aside
        className={`hidden md:flex flex-col fixed inset-y-0 z-30 border-r border-[var(--vs-border)] bg-[var(--vs-surface)] transition-all duration-200 ${
          collapsed ? 'md:w-[76px]' : 'md:w-64'
        }`}
      >
        <div className="h-16 px-4 border-b border-[var(--vs-border)] flex items-center justify-between gap-2">
          <BrandLogo compact={collapsed} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="w-7 h-7 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface-alt)] flex items-center justify-center text-[var(--vs-text-muted)] hover:text-[var(--vs-text)]"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 px-2.5 py-4 space-y-5 overflow-y-auto">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.section} className="space-y-1">
              {!collapsed && (
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-text-muted)]">
                  {group.section}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      `flex items-center ${collapsed ? 'justify-center px-2' : 'gap-3 px-3'} py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                        isActive
                          ? 'bg-[var(--vs-mint)] text-[var(--vs-primary)]'
                          : 'text-[var(--vs-text-muted)] hover:bg-[var(--vs-surface-alt)] hover:text-[var(--vs-text)]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[var(--vs-border)] space-y-2">
          <div
            onClick={() => navigate('/profile/personal-info')}
            className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'} p-2 rounded-xl hover:bg-[var(--vs-surface-alt)] cursor-pointer transition-colors`}
            title={displayName}
          >
            <UserAvatar user={user} sizeClass="w-9 h-9 text-xs rounded-full" />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">{displayName}</p>
                <p className="text-xs text-[var(--vs-text-muted)] truncate">{user?.email}</p>
              </div>
            )}
          </div>

          {collapsed ? (
            <button
              type="button"
              onClick={() => setSignOutOpen(true)}
              className="w-full h-9 rounded-xl border border-rose-500/20 bg-[var(--vs-critical-bg)] text-[var(--vs-critical)] flex items-center justify-center hover:bg-rose-500/20 transition-colors cursor-pointer"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          ) : (
            <Button variant="danger" size="sm" fullWidth leftIcon={<LogOut className="w-3.5 h-3.5" />} onClick={() => setSignOutOpen(true)}>
              Sign Out
            </Button>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div
        className={`flex-1 min-w-0 overflow-x-hidden flex flex-col min-h-screen pb-20 md:pb-6 transition-all duration-200 ${
          collapsed ? 'md:pl-[76px]' : 'md:pl-64'
        }`}
      >
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 border-b border-[var(--vs-border)] bg-[var(--vs-surface)]/90 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="md:hidden w-9 h-9 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] flex items-center justify-center"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="md:hidden">
              <BrandLogo compact />
            </div>
            <div className="hidden sm:flex items-center gap-2.5 min-w-0">
              <span className="text-sm font-bold text-[var(--vs-text)] truncate">{pageLabel}</span>
              <Badge tone={backendStatus === 'online' ? 'optimal' : backendStatus === 'error' ? 'critical' : 'neutral'} dot>
                {backendStatus === 'online' ? 'API Online' : backendStatus === 'error' ? 'API Offline' : 'Syncing'}
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
              className="w-9 h-9 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] hover:bg-[var(--vs-surface-alt)] flex items-center justify-center transition-colors"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Carbon Dark Mode'}
              aria-label="Toggle color theme"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('/profile/notifications')}
              className="relative w-9 h-9 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] hover:bg-[var(--vs-surface-alt)] flex items-center justify-center transition-colors cursor-pointer"
              title={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--vs-primary)] ring-2 ring-[var(--vs-surface)]" />
              )}
            </button>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={() => navigate('/ai/chat')}
              className="hidden sm:inline-flex"
            >
              Ask AI
            </Button>
          </div>
        </header>

        <main id="main-content" className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {backendStatus === 'error' && (
            <div className="mb-4">
              <ErrorBanner
                message={backendError || 'Unable to reach VitalSync PHP/MySQL backend. Verify XAMPP Apache & MySQL are running.'}
                onRetry={() => void refreshBackend()}
              />
            </div>
          )}
          <div key={location.pathname} className="animate-vs-fade">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex animate-vs-fade">
          <div className="fixed inset-0 bg-black/55" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[82vw] bg-[var(--vs-surface)] h-full p-4 flex flex-col border-r border-[var(--vs-border)] shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--vs-border)]">
              <BrandLogo />
              <button type="button" onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 py-4 space-y-4 overflow-y-auto">
              {SIDEBAR_GROUPS.map((group) => (
                <div key={group.section} className="space-y-1">
                  <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-text-muted)]">
                    {group.section}
                  </p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        onClick={() => setDrawerOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold ${
                            isActive ? 'bg-[var(--vs-mint)] text-[var(--vs-primary)]' : 'text-[var(--vs-text-muted)]'
                          }`
                        }
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              ))}
            </div>
            <Button variant="danger" size="sm" fullWidth leftIcon={<LogOut className="w-4 h-4" />} onClick={() => setSignOutOpen(true)}>
              Sign Out
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={signOutOpen}
        title="Sign out of VitalSync?"
        description="You will be signed out of this browser session. Your synced vitals, workouts, and nutrition logs remain safely stored."
        confirmLabel="Sign Out"
        danger
        onConfirm={confirmSignOut}
        onClose={() => setSignOutOpen(false)}
      />

      {/* Mobile Bottom 5-Tab Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-[var(--vs-border)] bg-[var(--vs-surface)]/95 backdrop-blur-md grid grid-cols-5">
        {MOBILE_BOTTOM_TABS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-[var(--vs-primary)]' : 'text-[var(--vs-text-muted)]'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
