import { api } from './api';
import type {
  AppSettingsDto,
  AuthResponse,
  HealthGoalsBundle,
  User,
  VitalsSummaryPreview,
} from '../types/auth';
import type { BaseApiResponse, UserIdentity } from '../types/common';

export const authService = {
  login: (payload: { email: string; password: string; device_name?: string }) =>
    api.post<AuthResponse>('/auth/login.php', {
      ...payload,
      device_name: payload.device_name || navigator.userAgent.slice(0, 90),
    }),

  signUp: (payload: { name: string; email: string; password: string; confirm_password: string }) =>
    api.post<AuthResponse>('/auth/signup.php', payload),

  resetPassword: (payload: { email: string; new_password: string; confirm_password: string }) =>
    api.post<BaseApiResponse>('/auth/reset_password.php', payload),

  changePassword: (payload: {
    email: string;
    current_password: string;
    new_password: string;
    confirm_password: string;
  }) => api.post<BaseApiResponse>('/auth/change_password.php', payload),

  getProfile: (id: UserIdentity) =>
    api.get<{ success: boolean; profile?: User; message?: string }>('/auth/profile.php', { params: id }),

  updateProfile: (payload: Partial<User> & { user_id?: number; email: string; clear_profile_image?: boolean }) =>
    api.post<{ success: boolean; profile?: User; message?: string }>('/auth/profile.php', payload),

  getHealthGoals: (id: UserIdentity) =>
    api.get<{ success: boolean; primary_goal?: string; goals?: HealthGoalsBundle }>('/auth/health_goals.php', {
      params: id,
    }),

  saveHealthGoals: (payload: UserIdentity & { primary_goal: string; step_goal?: number; target_steps?: number }) =>
    api.post<BaseApiResponse>('/api/user/update_health_goals.php', payload),

  getAppSettings: (id: UserIdentity) =>
    api.get<{ success: boolean; settings?: AppSettingsDto }>('/settings/app_settings.php', { params: id }),

  getVitalsSummaryPreview: (id: UserIdentity) =>
    api.get<VitalsSummaryPreview>('/vitals/summary.php', { params: id }),
};
