export interface AiChatSessionDto {
  id: number;
  title: string;
  message_count?: number;
  last_message?: string;
  created_at?: string;
  updated_at?: string;
}

export interface RagSourceRef {
  topic: string;
  category: string;
}

export interface AiChatMessageDto {
  id: string;
  sessionId?: number | null;
  sender: 'USER' | 'AI';
  text: string;
  timeText: string;
  modelUsed?: string | null;
  model_used?: string | null;
  ragSources?: RagSourceRef[];
  rag_sources?: RagSourceRef[];
  isError?: boolean;
  retryPrompt?: string;
}

export interface ContextualMetricEval {
  metric: string;
  value: string;
  status: string;
  tier?: string;
  severity?: number;
}

export interface WeeklyReportDto {
  week_start_date: string;
  week_end_date: string;
  wellness_score: number;
  performance_category: string;
  category_label: string;
  average_duration_minutes: number;
  average_sleep_quality: number;
  logged_sleep_days: number;
  summary_text: string;
  vital_performance_breakdown?: {
    overall_wellness_score: number;
    overall_status: string;
    heart_rate?: { value: string; status: string; score: number };
    blood_pressure?: { value: string; status: string; score: number };
    spo2?: { value: string; status: string; score: number };
    sleep?: { value: string; status: string; score: number };
    hydration?: { value: string; status: string; score: number; total_ml?: number; goal_ml?: number };
    activity?: { value: string; status: string; score: number; total_steps?: number; goal_steps?: number };
  } | null;
  executive_summary?: {
    summary: string;
    key_findings: string[];
    recommendations: string[];
  } | null;
}

export interface ReminderItem {
  id: number;
  user_id?: number;
  title: string;
  reminder_type?: string | null;
  time: string;
  frequency: string;
  repeat_days?: string | null;
  sound_vibration: boolean;
  is_enabled: boolean;
  notes?: string | null;
}

export interface NotificationItem {
  id: number;
  title: string;
  description: string;
  icon?: string | null;
  is_read: boolean;
  created_at?: string | null;
  time_ago?: string | null;
}

export interface LoginSessionItem {
  id: number;
  device_name: string;
  device_os?: string | null;
  ip_address?: string | null;
  location?: string | null;
  is_current: boolean;
  last_active?: string | null;
}

export interface HealthPermissionsDto {
  vital_signs: boolean;
  activity: boolean;
  sleep: boolean;
  hydration: boolean;
  write_health_data: boolean;
}

export interface SupportTicketItem {
  id: number;
  subject: string;
  message: string;
  status: string;
  created_at?: string | null;
}
