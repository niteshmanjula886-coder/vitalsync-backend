import { api } from './api';
import { getTodayDateString } from '../utils/env';
import type {
  ActivityHistoryItem,
  ActivitySession,
  ActivitySummaryResponse,
  StepGoalResponse,
} from '../types/activity';
import type { BaseApiResponse } from '../types/common';

export const activityService = {
  getSummary: (email: string, date = getTodayDateString()) =>
    api.get<ActivitySummaryResponse>('/activity/summary.php', {
      params: { email, date, _t: Date.now() },
    }),

  getStepGoal: (email: string) =>
    api.get<StepGoalResponse>('/activity/step_goal.php', { params: { email } }),

  updateStepGoal: (payload: { email: string; daily_step_goal: number }) =>
    api.post<StepGoalResponse>('/activity/step_goal.php', {
      email: payload.email,
      daily_step_goal: payload.daily_step_goal,
      step_goal: payload.daily_step_goal,
    }),

  syncDailySteps: (payload: {
    email: string;
    step_count: number;
    target_steps: number;
    distance_km: number;
    calories_kcal: number;
    active_minutes: number;
    logged_date?: string;
  }) =>
    api.post<BaseApiResponse>('/steps/sync_daily_steps.php', {
      ...payload,
      logged_date: payload.logged_date || getTodayDateString(),
    }),

  getSessions: (email: string, activity_type?: string, limit = 30) =>
    api.get<{ success: boolean; count: number; sessions: ActivitySession[] }>('/activity/tracking.php', {
      params: { email, activity_type, limit },
    }),

  recordSession: (payload: {
    email: string;
    session_uuid: string;
    activity_type: string;
    duration_seconds: number;
    target_type?: string;
    target_value?: number;
    distance_km: number;
    calories_burned: number;
    avg_pace: string;
    avg_heart_rate?: number | null;
    steps: number;
    tracking_source?: string;
  }) => api.post<BaseApiResponse>('/activity/tracking.php', payload),

  saveWorkoutSession: (payload: Record<string, unknown>) =>
    api.post<BaseApiResponse>('/activity/save_workout_session.php', payload),

  getHistory: (email: string) =>
    api.get<{ success: boolean; count: number; history: ActivityHistoryItem[] }>('/activity/history.php', {
      params: { email },
    }),

  deleteSession: (email: string, session_uuid: string) =>
    api.post<BaseApiResponse>('/activity/delete_session.php', null, { params: { email, session_uuid } }),

  clearHistory: (email: string) =>
    api.post<BaseApiResponse>('/activity/clear_history.php', null, { params: { email } }),
};
