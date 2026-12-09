import { ApiError, api, getStoredSession } from './api';
import { ENV, isTunnelHost, resolveApiBaseUrl } from '../utils/env';
import type { AiChatMessageDto, AiChatSessionDto, ContextualMetricEval, WeeklyReportDto } from '../types/aiProfile';
import type { BaseApiResponse, UserIdentity } from '../types/common';

export const aiService = {
  getSessions: (id: UserIdentity) =>
    api.get<{ success: boolean; count: number; sessions: AiChatSessionDto[] }>('/ai/sessions.php', {
      params: id,
    }),

  createSession: (user_id: number, title = 'New Chat') =>
    api.post<{ success: boolean; session_id: number; session?: AiChatSessionDto }>('/ai/sessions.php', {
      user_id,
      title,
    }),

  deleteSession: (session_id: number, id: UserIdentity) =>
    api.delete<BaseApiResponse>('/ai/sessions.php', { params: { session_id, ...id } }),

  getMessages: (id: UserIdentity & { session_id?: number }) =>
    api.get<{
      success: boolean;
      session_id?: number | null;
      session_title?: string | null;
      messages: AiChatMessageDto[];
    }>('/ai/chat.php', { params: id }),

  sendMessage: (payload: {
    user_id: number;
    email?: string;
    session_id?: number;
    message_text: string;
    message: string;
    live_context?: string;
    conversation_history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  }) =>
    api.post<{
      success: boolean;
      reply?: string;
      session_id?: number;
      session_title?: string;
      user_message?: AiChatMessageDto;
      ai_response?: AiChatMessageDto;
    }>('/ai/chat.php', payload),

  /**
   * Streams AI responses over SSE (`?stream=1` on ai/chat.php) using the exact backend SLM + RAG pipeline.
   */
  streamMessage: async (
    payload: {
      user_id: number;
      email?: string;
      session_id?: number;
      message_text: string;
      message: string;
      live_context?: string;
      conversation_history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    },
    onChunk: (chunkText: string) => void
  ): Promise<string> => {
    const base = resolveApiBaseUrl().replace(/\/+$/, '');
    const session = getStoredSession();
    const token = session ? (session.userId > 0 ? String(session.userId) : session.email) : '';

    const res = await fetch(`${base}/ai/chat.php?stream=1`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(isTunnelHost(ENV.API_BASE_URL) ? { 'X-Tunnel-Skip-Anti-Abuse': 'true' } : {}),
      },
      body: JSON.stringify({ ...payload, stream: true }),
    });

    if (!res.ok || !res.body) {
      let detailMsg = `AI streaming endpoint returned HTTP ${res.status}`;
      try {
        const rawErr = await res.text();
        if (rawErr.trim()) {
          try {
            const jsonErr = JSON.parse(rawErr) as { message?: string; error?: string };
            detailMsg = jsonErr.message || jsonErr.error || detailMsg;
          } catch {
            if (!rawErr.trim().startsWith('<')) detailMsg = rawErr.slice(0, 160);
          }
        }
      } catch {
        // ignore body read failure
      }
      console.error(`[VitalSync AI Stream Diagnostic] POST ${base}/ai/chat.php?stream=1 -> HTTP ${res.status}: ${detailMsg}`);
      throw new ApiError(detailMsg, res.status);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const jsonPart = line.slice(5).trim();
        if (!jsonPart) continue;
        try {
          const parsed = JSON.parse(jsonPart) as { chunk?: string; done?: boolean };
          if (parsed.chunk) {
            accumulated += parsed.chunk;
            onChunk(parsed.chunk);
          }
        } catch {
          // ignore partial JSON chunks
        }
      }
    }

    return accumulated.trim();
  },

  clearChat: (id: UserIdentity & { session_id?: number }) =>
    api.delete<BaseApiResponse>('/ai/chat.php', { params: id }),

  getDailyInsight: (user_id: number, refresh = false) =>
    api.get<{
      success: boolean;
      cached?: boolean;
      insight?: {
        title: string;
        summary: string;
        actionable_advice?: string;
        actionableAdvice?: string;
        wellness_score?: number;
        wellnessScore?: number;
        modelUsed?: string;
        date: string;
      };
    }>('/ai/daily_insights.php', { params: { user_id, refresh: refresh ? 1 : undefined } }),

  getContextualInsight: (params: {
    user_id: number;
    is_bt_connected?: boolean;
    hydration_ml?: number;
    sleep_text?: string;
    sleep_score?: number;
    steps?: number;
    step_goal?: number;
    target_water_ml?: number;
  }) =>
    api.get<{
      success: boolean;
      score: number;
      status_headline?: string;
      status_title?: string;
      overall_tier?: string;
      summary: string;
      action_tip?: string;
      metric_evaluations?: ContextualMetricEval[];
      model_used?: string;
    }>('/ai/get_ai_insights.php', {
      params: {
        ...params,
        is_bt_connected: params.is_bt_connected ? 'true' : 'false',
      },
    }),

  getWeeklyReport: (id: UserIdentity) =>
    api.get<{ success: boolean; report?: WeeklyReportDto; data?: WeeklyReportDto }>(
      '/reports/weekly_report.php',
      { params: id }
    ),

  getWeeklyTrends: (id: UserIdentity & { start_date?: string; end_date?: string }) =>
    api.get<{ success: boolean; report?: WeeklyReportDto; data?: WeeklyReportDto }>(
      '/ai/get_weekly_trends.php',
      { params: id }
    ),
};
