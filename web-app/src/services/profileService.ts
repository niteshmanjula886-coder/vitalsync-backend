import { api, postMultipart, resolveMediaUrl } from './api';
import type { HealthGoalsBundle, User } from '../types/auth';
import type { BaseApiResponse, UserIdentity } from '../types/common';

const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // Matches profile/upload_avatar.php 5 MB limit

export const profileService = {
  getProfile: (id: UserIdentity) =>
    api.get<{ success: boolean; profile?: User; message?: string }>('/auth/profile.php', { params: id }),

  updateProfile: (payload: Partial<User> & { user_id?: number; email: string; clear_profile_image?: boolean }) =>
    api.post<{ success: boolean; profile?: User; message?: string }>('/auth/profile.php', payload),

  /**
   * Uploads avatar via multipart/form-data to profile/upload_avatar.php.
   * Uses primary field name `avatar` (and validates 5 MB / JPEG|PNG|WEBP before sending).
   */
  uploadAvatar: async (
    id: UserIdentity,
    file: File,
    onProgress?: (percent: number) => void
  ) => {
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      throw new Error('Unsupported file type. Only JPEG, PNG, and WEBP images are allowed.');
    }
    if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
      throw new Error('Image size must be between 1 byte and 5 MB.');
    }
    const fd = new FormData();
    if (id.user_id) fd.append('user_id', String(id.user_id));
    if (id.email) fd.append('email', id.email);
    fd.append('avatar', file);

    const data = await postMultipart<{
      success: boolean;
      message?: string;
      profile_image?: string;
      profile_image_url?: string;
      image_url?: string;
      avatar_url?: string;
    }>('/profile/upload_avatar.php', fd, onProgress);

    const rawUrl = data.avatar_url || data.profile_image_url || data.image_url || data.profile_image;
    return {
      ...data,
      resolvedUrl: resolveMediaUrl(rawUrl),
    };
  },

  getHealthGoals: (id: UserIdentity) =>
    api.get<{
      success: boolean;
      selected_goal?: string;
      primary_goal?: string;
      step_goal?: number;
      goals?: HealthGoalsBundle;
      available_goals?: Array<{ id: string; title: string; badge: string; description: string; icon_type: string }>;
    }>('/auth/health_goals.php', { params: id }),

  saveHealthGoals: (
    payload: UserIdentity & {
      goal_id?: string;
      goal_title?: string;
      primary_goal?: string;
      step_goal?: number;
      target_steps?: number;
      target_sleep_hours?: number;
      target_water_ml?: number;
      target_calories?: number;
      target_weight_kg?: number | null;
    }
  ) => api.post<BaseApiResponse>('/api/user/update_health_goals.php', payload),

  syncAccountSnapshot: (id: UserIdentity) =>
    api.get<{ success: boolean; status?: string; data?: unknown }>('/sync/account_sync.php', { params: id }),
};
