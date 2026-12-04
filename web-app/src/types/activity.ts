export interface ActivitySummaryResponse {
  success: boolean;
  date: string;
  summary?: {
    steps: { current: number; goal: number; progress_percent: number };
    distance_km: number;
    calories_burned_kcal: { current: number; goal: number; progress_percent: number };
    active_minutes: { current: number; goal: number; progress_percent: number };
    sessions_count: number;
  } | null;
}

export interface StepGoalResponse {
  success: boolean;
  message?: string;
  daily_step_goal: number;
  estimated_distance_km: number;
  estimated_calories_kcal: number;
}

export interface ActivitySession {
  id: number;
  session_uuid: string;
  activity_type: string;
  duration_seconds: number;
  duration_formatted?: string;
  target_type?: string;
  target_value?: number;
  distance_km: number;
  calories_burned: number;
  avg_pace: string;
  avg_heart_rate?: number | null;
  steps: number;
  tracking_source?: string;
  start_time: string;
  end_time?: string;
}

export interface ActivityHistoryItem {
  id: string;
  category: string;
  dateGroup: string;
  dayTag: string;
  icon: string;
  title: string;
  value: string;
  unit: string;
  status: string;
  time: string;
}
