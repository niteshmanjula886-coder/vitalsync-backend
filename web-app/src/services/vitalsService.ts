import { api } from './api';
import { getTodayDateString } from '../utils/env';
import type { VitalsSummaryPreview } from '../types/auth';
import type { BaseApiResponse, UserIdentity } from '../types/common';
import type {
  ConnectedDeviceItem,
  VitalDetailGuidanceResponse,
  VitalReadingItem,
} from '../types/vitals';

export const vitalsService = {
  getSummary: (id: UserIdentity, date = getTodayDateString()) =>
    api.get<VitalsSummaryPreview>('/vitals/summary.php', {
      params: { ...id, date, _t: Date.now() },
    }),

  getHeartRate: (id: UserIdentity) =>
    api.get<{
      success: boolean;
      heart_rate?: {
        current_bpm: number;
        status: string;
        resting_bpm: number;
        min_bpm: number;
        max_bpm: number;
        avg_bpm: number;
        recorded_at: string;
        chart_points: Array<{ bpm: number; time: string }>;
      };
    }>('/vitals/heart_rate.php', { params: id }),

  getBloodPressure: (id: UserIdentity) =>
    api.get<{
      success: boolean;
      latest?: {
        id: number;
        systolic: number;
        diastolic: number;
        formatted: string;
        status: string;
        source: string;
        recorded_at: string;
      } | null;
      history: Array<{
        id: number;
        systolic: number;
        diastolic: number;
        formatted: string;
        status: string;
        source: string;
        recorded_at: string;
      }>;
    }>('/vitals/blood_pressure.php', { params: id }),

  getSpo2: (id: UserIdentity) =>
    api.get<{
      success: boolean;
      latest?: { id: number; percentage: number; formatted: string; status: string; source: string; recorded_at: string } | null;
      history: Array<{ id: number; percentage: number; formatted: string; status: string; source: string; recorded_at: string }>;
    }>('/vitals/spo2.php', { params: id }),

  getBmi: (id: UserIdentity) =>
    api.get<{
      success: boolean;
      bmi?: {
        value: number;
        category: string;
        category_color?: string;
        height_cm: number;
        weight_kg: number;
        age: number;
        gender: string;
        trend_direction?: string;
        initial_bmi?: number;
        history?: Array<{ value: number; category: string; recorded_at: string; month: string }>;
        healthy_weight_range_kg: { min: number; max: number };
      };
    }>('/vitals/bmi.php', { params: id }),

  updateBmi: (payload: UserIdentity & { height_cm: number; weight_kg: number }) =>
    api.post<{
      success: boolean;
      message?: string;
      bmi?: { value: number; category: string; height_cm: number; weight_kg: number };
    }>('/vitals/bmi.php', payload),

  getReadings: (id: UserIdentity & { reading_type?: string; limit?: number }) =>
    api.get<{ success: boolean; count: number; readings: VitalReadingItem[] }>('/vitals/readings.php', {
      params: id,
    }),

  addReading: (
    payload: UserIdentity & {
      reading_type: string;
      value_numeric?: number;
      value_secondary?: number;
      value_text?: string;
      unit?: string;
      status_label?: string;
      source?: string;
      notes?: string;
    }
  ) => api.post<{ success: boolean; message?: string; reading?: VitalReadingItem }>('/vitals/readings.php', payload),

  deleteReading: (readingId: number, id: UserIdentity) =>
    api.delete<BaseApiResponse>('/vitals/readings.php', { params: { id: readingId, ...id } }),

  logManualVitals: (
    payload: UserIdentity & {
      heart_rate?: number;
      spo2?: number;
      systolic?: number;
      diastolic?: number;
      notes?: string;
    }
  ) => api.post<BaseApiResponse>('/vitals/log_vitals.php', payload),

  getHrDetails: (id: UserIdentity) =>
    api.get<VitalDetailGuidanceResponse>('/vitals/get_hr_details.php', { params: id }),

  getSpo2Details: (id: UserIdentity) =>
    api.get<VitalDetailGuidanceResponse>('/vitals/get_spo2_details.php', { params: id }),

  getBpDetails: (id: UserIdentity) =>
    api.get<VitalDetailGuidanceResponse>('/vitals/get_bp_details.php', { params: id }),

  getVitalAnalytics: (id: UserIdentity & { timeframe?: 'day' | 'week' | 'month' }) =>
    api.get<{
      success: boolean;
      data?: {
        current_bpm?: number | null;
        formatted_time: string;
        bpm_status: string;
        status_level: string;
        average_bpm?: number | null;
        highest_bpm?: number | null;
        lowest_bpm?: number | null;
        resting_bpm?: number | null;
        trend_days: Array<{
          day: string;
          date: string;
          bpm?: number | null;
          max_bpm?: number | null;
          min_bpm?: number | null;
          has_data: boolean;
          is_today: boolean;
        }>;
        ai_insight: string;
      };
    }>('/api/bluetooth/get_vital_analytics.php', { params: id }),

  syncBluetoothVitals: (
    payload: UserIdentity & {
      mac_address?: string;
      readings: Array<{ heart_rate?: number; spo2?: number; systolic_bp?: number; diastolic_bp?: number; source?: string }>;
    }
  ) => api.post<{ success: boolean; synced_count?: number; message?: string }>('/api/bluetooth/sync_vitals.php', payload),

  getConnectedDevices: (id: UserIdentity) =>
    api.get<{ success: boolean; count: number; devices: ConnectedDeviceItem[] }>('/settings/devices.php', {
      params: id,
    }),

  addConnectedDevice: (
    payload: UserIdentity & { device_name: string; device_type: string; battery_level?: number; is_connected?: boolean }
  ) => api.post<BaseApiResponse>('/settings/devices.php', payload),

  pairBluetoothDevice: (
    payload: UserIdentity & {
      device_name: string;
      mac_address: string;
      device_category?: string;
      battery_level?: number;
    }
  ) => api.post<BaseApiResponse>('/api/bluetooth/pair_device.php', payload),

  updateBluetoothStatus: (
    payload: UserIdentity & {
      device_id?: number;
      mac_address?: string;
      is_connected: boolean;
      battery_level?: number;
    }
  ) => api.post<BaseApiResponse>('/api/bluetooth/update_status.php', payload),
};
