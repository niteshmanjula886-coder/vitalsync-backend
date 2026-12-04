export interface VitalReadingItem {
  id: number;
  reading_type: string;
  value_numeric?: number | null;
  value_secondary?: number | null;
  value_text?: string | null;
  unit?: string | null;
  status_label?: string | null;
  source: string;
  notes?: string | null;
  recorded_at: string;
}

export interface VitalDetailGuidanceResponse {
  success: boolean;
  has_data: boolean;
  current_display: string;
  current_bpm?: number | null;
  current_spo2?: number | null;
  systolic?: number | null;
  diastolic?: number | null;
  status_title: string;
  tier: string;
  badge_color: string;
  urgency: string;
  recorded_at: string;
  explanation: string;
  recommended_activity: string;
  lifestyle_tip: string;
  recent_logs: Array<{
    id: number;
    value: string;
    status: string;
    date: string;
    urgency: string;
  }>;
}

export interface SleepDetailResponse {
  success: boolean;
  message?: string;
  sleep?: {
    date: string;
    duration_minutes: number;
    duration_formatted: string;
    sleep_score: number;
    quality: string;
    bedtime: string;
    wake_time: string;
    stages?: {
      deep_sleep_minutes: number;
      deep_sleep_percent: number;
      light_sleep_minutes: number;
      light_sleep_percent: number;
      rem_sleep_minutes: number;
      rem_sleep_percent: number;
      awake_minutes: number;
    };
    recent_history: Array<{
      date: string;
      duration_minutes: number;
      sleep_score: number;
      quality: string;
      bedtime?: string;
      wake_time?: string;
    }>;
  } | null;
}

export interface HydrationResponse {
  success: boolean;
  message?: string;
  date: string;
  ai_summary?: string;
  hydration?: {
    consumed_ml: number;
    target_ml: number;
    glass_equivalent: number;
    progress_percent: number;
    weekly_total_ml?: number;
    ai_summary?: string;
    reminders_enabled: boolean;
    logs: Array<{
      id: number;
      amount_ml: number;
      logged_at: string;
      time_formatted: string;
    }>;
    weekly_history: Array<{
      day: string;
      date: string;
      consumed_ml: number | null;
      target_ml: number;
      ratio: number | null;
      is_today: boolean;
    }>;
  } | null;
}

export interface ConnectedDeviceItem {
  id: number;
  device_name: string;
  device_type: string;
  is_connected: boolean;
  battery_level: number;
  last_synced?: string | null;
  last_synced_formatted?: string | null;
}
