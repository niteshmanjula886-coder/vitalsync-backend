import { api } from './api';
import type { BaseApiResponse, UserIdentity } from '../types/common';
import type { HydrationResponse, SleepDetailResponse } from '../types/vitals';
import { getTodayDateString } from '../utils/env';

export const sleepHydrationService = {
  getSleep: (id: UserIdentity, date = getTodayDateString()) =>
    api.get<SleepDetailResponse>('/sleep/sleep.php', { params: { ...id, date } }),

  logSleep: (
    payload: UserIdentity & {
      date_string: string;
      bedtime: string;
      wake_time: string;
      duration_minutes: number;
      sleep_score: number;
      quality_label: string;
    }
  ) => api.post<BaseApiResponse>('/sleep/sleep.php', payload),

  resetSleep: (id: UserIdentity, date_string = getTodayDateString()) =>
    api.post<BaseApiResponse>('/sleep/sleep.php', {
      ...id,
      date_string,
      action: 'reset',
    }),

  getHydration: (id: UserIdentity, date = getTodayDateString()) =>
    api.get<HydrationResponse>('/hydration/hydration.php', { params: { ...id, date } }),

  logWater: (payload: { email: string; amount_ml: number; date_string?: string }) =>
    api.post<{
      success: boolean;
      message: string;
      total_consumed_ml: number;
      target_ml: number;
      glass_equivalent: number;
      progress_percent: number;
    }>('/hydration/hydration.php', {
      ...payload,
      date_string: payload.date_string || getTodayDateString(),
    }),

  updateHydrationSettings: (payload: { email: string; target_ml: number; reminders_enabled: boolean }) =>
    api.post<{ success: boolean; daily_target_ml: number; reminders_enabled: boolean; message?: string }>(
      '/hydration/hydration.php',
      payload
    ),

  deleteHydrationLog: (email: string, id: number) =>
    api.delete<BaseApiResponse>('/hydration/hydration.php', { params: { email, id } }),

  resetHydrationDate: (email: string, date = getTodayDateString()) =>
    api.delete<BaseApiResponse>('/hydration/hydration.php', { params: { email, date } }),

  getWeeklyHydrationHistory: (id: UserIdentity) =>
    api.get<{
      success: boolean;
      data?: {
        daily_target_ml: number;
        weekly_target_ml: number;
        weekly_history: Array<{
          week_label: string;
          total_volume_ml: number;
          avg_daily_ml: number;
          completion_rate_percent: number;
          is_current_week: boolean;
        }>;
      };
    }>('/api/hydration/get_weekly_history.php', { params: id }),
};
