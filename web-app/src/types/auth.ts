export interface User {
  id: number;
  name?: string | null;
  full_name?: string | null;
  email: string;
  phone?: string | null;
  dob?: string | null;
  age?: number | null;
  gender?: string | null;
  height?: number | null;
  weight?: number | null;
  activity_level?: string | null;
  primary_goal?: string | null;
  step_goal?: number | null;
  target_steps?: number | null;
  profile_image?: string | null;
  profile_image_url?: string | null;
  image_url?: string | null;
  avatar_url?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface HealthGoalsBundle {
  user_id?: number;
  primary_goal: string;
  target_steps: number;
  target_sleep_hours: number;
  target_water_ml: number;
  target_weight_kg?: number | null;
  target_calories: number;
  updated_at?: string | null;
}

export interface AppSettingsDto {
  user_id?: number;
  push_notifications: boolean;
  vital_alerts: boolean;
  daily_reminders: boolean;
  metric_units: string;
  dark_mode: boolean;
  data_sync_interval: number;
  ai_insights?: boolean;
  usage_analytics?: boolean;
  updated_at?: string | null;
}

export interface AuthResponse {
  success: boolean;
  status?: string;
  message: string;
  user?: User | null;
  health_goals?: HealthGoalsBundle | null;
  app_settings?: AppSettingsDto | null;
}

export interface VitalsSummaryPreview {
  success: boolean;
  wellness_score: number;
  wellness_status: string;
  summary: {
    heart_rate: { bpm: number; status: string; has_data: boolean };
    spo2: { percentage: number; status: string; has_data: boolean };
    blood_pressure: { text: string; status: string; has_data: boolean };
    steps: {
      current: number;
      goal: number;
      distance_km?: number;
      calories_kcal?: number;
      progress_percent: number;
    };
    hydration: { consumed_ml: number; target_ml: number; progress_percent: number };
    sleep: { duration_formatted: string; sleep_score: number; quality: string };
  };
}
