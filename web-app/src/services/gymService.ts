import { api } from './api';
import type { BaseApiResponse, UserIdentity } from '../types/common';
import type {
  ExerciseDto,
  GymNutritionLogDto,
  WeeklyNutritionTrendResponse,
  WorkoutExerciseDto,
  WorkoutSessionDto,
} from '../types/gymNutrition';

export const gymService = {
  getSplits: () =>
    api.get<{
      success: boolean;
      splits: Array<{ split: string; displayName: string; description: string }>;
    }>('/gym/splits.php'),

  getExercises: (email: string) =>
    api.get<{ success: boolean; count: number; exercises: ExerciseDto[] }>('/gym/exercises.php', {
      params: { email },
    }),

  addCustomExercise: (payload: {
    email: string;
    name: string;
    target_muscle: string;
    default_weight_kg: number;
    default_reps: number;
    notes?: string;
  }) => api.post<{ success: boolean; message?: string; exercise?: ExerciseDto }>('/gym/exercises.php', payload),

  getLegacySessions: (email: string) =>
    api.get<{ success: boolean; count: number; workout_sessions: WorkoutSessionDto[] }>('/gym/sessions.php', {
      params: { email },
    }),

  getLegacyProgress: (email: string) =>
    api.get<{ success: boolean; progress: Record<string, unknown> }>('/gym/progress.php', { params: { email } }),

  getGymWorkouts: (id: UserIdentity & { date?: string }) =>
    api.get<{ success: boolean; count: number; workout_sessions: WorkoutSessionDto[] }>(
      '/gym/get_gym_workouts.php',
      { params: id }
    ),

  saveGymWorkout: (
    payload: UserIdentity & {
      split_name: string;
      duration_minutes: number;
      total_volume_kg: number;
      total_sets: number;
      calories_burned: number;
      exercises: WorkoutExerciseDto[];
    }
  ) => api.post<{ success: boolean; message: string; workout_id?: number }>('/gym/save_gym_workout.php', payload),

  deleteGymWorkout: (payload: UserIdentity & { id: number }) =>
    api.post<BaseApiResponse>('/gym/delete_gym_workout.php', payload),

  getGymAnalytics: (id: UserIdentity & { date?: string }) =>
    api.get<{ success: boolean; data?: Record<string, unknown> }>('/gym/get_gym_analytics.php', { params: id }),

  getGymNutrition: (
    params: UserIdentity & {
      date?: string;
      target_calories?: number;
      target_protein?: number;
      target_carbs?: number;
      target_fats?: number;
    }
  ) =>
    api.get<{
      success: boolean;
      date?: string;
      total_calories: number;
      total_protein: number;
      total_carbs: number;
      total_fats: number;
      target_calories: number;
      target_protein: number;
      target_carbs: number;
      target_fats: number;
      meals: GymNutritionLogDto[];
    }>('/gym/get_gym_nutrition.php', { params }),

  analyzeAndLogNutrition: (
    payload: UserIdentity & {
      meal_type: string;
      food_description: string;
      calories?: number;
      protein_g?: number;
      carbs_g?: number;
      fats_g?: number;
      save_manually?: boolean;
    }
  ) =>
    api.post<{ success: boolean; message: string; data?: GymNutritionLogDto }>(
      '/gym/analyze_and_log_nutrition.php',
      payload
    ),

  deleteGymNutrition: (payload: UserIdentity & { id: number }) =>
    api.post<BaseApiResponse>('/gym/delete_gym_nutrition.php', payload),

  getWeeklyNutritionTrend: (
    params: UserIdentity & {
      date?: string;
      target_calories?: number;
      target_protein?: number;
      target_carbs?: number;
      target_fats?: number;
    }
  ) => api.get<WeeklyNutritionTrendResponse>('/gym/get_weekly_nutrition_trend.php', { params }),
};
