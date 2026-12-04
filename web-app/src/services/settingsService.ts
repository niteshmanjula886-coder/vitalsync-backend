import { api } from './api';
import type {
  HealthPermissionsDto,
  LoginSessionItem,
  NotificationItem,
  ReminderItem,
  SupportTicketItem,
} from '../types/aiProfile';
import type { AppSettingsDto } from '../types/auth';
import type { BaseApiResponse, UserIdentity } from '../types/common';

export const settingsService = {
  getAppSettings: (id: UserIdentity) =>
    api.get<{ success: boolean; settings?: AppSettingsDto }>('/settings/app_settings.php', { params: id }),

  updateAppSettings: (payload: UserIdentity & Partial<AppSettingsDto>) =>
    api.post<{ success: boolean; settings?: AppSettingsDto; message?: string }>('/settings/app_settings.php', payload),

  getPermissions: (id: UserIdentity) =>
    api.get<{ success: boolean; permissions?: HealthPermissionsDto }>('/settings/permissions.php', { params: id }),

  updatePermissions: (payload: UserIdentity & Partial<HealthPermissionsDto>) =>
    api.post<{ success: boolean; permissions?: HealthPermissionsDto; message?: string }>(
      '/settings/permissions.php',
      payload
    ),

  getReminders: (id: UserIdentity) =>
    api.get<{ success: boolean; count: number; reminders: ReminderItem[] }>('/auth/reminders.php', { params: id }),

  addReminder: (
    payload: UserIdentity & {
      title: string;
      reminder_type?: string;
      time: string;
      frequency: string;
      repeat_days?: string;
      sound_vibration?: boolean;
      is_enabled?: boolean;
      notes?: string;
    }
  ) => api.post<{ success: boolean; reminder?: ReminderItem; reminders?: ReminderItem[]; message?: string }>('/auth/reminders.php', payload),

  updateReminder: (
    payload: UserIdentity & { id: number; title?: string; time?: string; frequency?: string; is_enabled?: boolean }
  ) => api.post<BaseApiResponse>('/auth/reminders.php', payload),

  deleteReminder: (id: number, userId: number) =>
    api.delete<BaseApiResponse>('/auth/reminders.php', { params: { id, user_id: userId } }),

  getNotifications: (id: UserIdentity) =>
    api.get<{ success: boolean; unread_count: number; notifications: NotificationItem[] }>(
      '/settings/notifications.php',
      { params: id }
    ),

  handleNotification: (payload: UserIdentity & { action: 'mark_read' | 'mark_all_read' | 'clear_all'; id?: number }) =>
    api.post<BaseApiResponse>('/settings/notifications.php', payload),

  getLoginSessions: (id: UserIdentity) =>
    api.get<{ success: boolean; count: number; sessions: LoginSessionItem[] }>('/auth/login_sessions.php', {
      params: id,
    }),

  logoutOtherSessions: (id: UserIdentity) =>
    api.post<BaseApiResponse>('/auth/login_sessions.php', { ...id, action: 'logout_others' }),

  getSupportTickets: (id: UserIdentity) =>
    api.get<{
      success: boolean;
      email_support?: string;
      hours?: string;
      tickets: SupportTicketItem[];
    }>('/settings/support.php', { params: id }),

  submitSupportTicket: (payload: UserIdentity & { subject: string; message: string }) =>
    api.post<BaseApiResponse>('/settings/support.php', payload),

  getAppVersion: () =>
    api.get<{
      success: boolean;
      version: string;
      version_name: string;
      build_type: string;
      is_up_to_date: boolean;
      features: string[];
    }>('/settings/app_version.php'),

  getStorageInfo: (id: UserIdentity) =>
    api.get<{
      success: boolean;
      storage: {
        total_mb: number;
        health_data_mb: number;
        cache_mb: number;
        auto_backup_enabled: boolean;
        last_backup: string;
      };
    }>('/settings/data_management.php', { params: id }),

  exportHealthData: (id: UserIdentity) =>
    api.post<{ success: boolean; data?: unknown; export?: unknown }>('/settings/data_management.php', {
      ...id,
      action: 'export',
    }),
};
