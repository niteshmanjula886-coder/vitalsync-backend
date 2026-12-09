import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import { ENV, isTunnelHost, resolveApiBaseUrl } from '../utils/env';

export const SESSION_STORAGE_KEY = 'vitalsync_web_session';
export const SESSION_EXPIRED_EVENT = 'vitalsync:session-expired';

export interface StoredSession {
  userId: number;
  email: string;
  loginTimestamp: number;
  lastActiveTimestamp: number;
}

export function getStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: StoredSession | null): void {
  if (!session) {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export class ApiError extends Error {
  status: number;
  code?: string;
  payload?: unknown;

  constructor(message: string, status = 0, code?: string, payload?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

export function touchStoredSession(): void {
  const cur = getStoredSession();
  if (cur) {
    saveStoredSession({ ...cur, lastActiveTimestamp: Date.now() });
  }
}

export const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 15000, // Fast failure on dead/stalled Apache or MySQL; extended dynamically for AI endpoints
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(isTunnelHost(ENV.API_BASE_URL) ? { 'X-Tunnel-Skip-Anti-Abuse': 'true' } : {}),
  },
});

// Request interceptor: keep baseURL dynamic, adapt timeout per endpoint, & inject Bearer token
api.interceptors.request.use((config) => {
  config.baseURL = resolveApiBaseUrl();
  const reqUrl = config.url ?? '';
  if (!config.timeout || config.timeout === 15000) {
    if (reqUrl.includes('/ai/') || reqUrl.includes('/reports/')) {
      config.timeout = 180000;
    } else if (reqUrl.includes('check_connection.php')) {
      config.timeout = 5000;
    }
  }
  const session = getStoredSession();
  if (session) {
    const token = session.userId > 0 ? String(session.userId) : session.email;
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  // Let the browser generate multipart/form-data boundary automatically on FormData uploads
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }

  return config;
});

function logApiDiagnostic(
  method: string | undefined,
  baseUrl: string | undefined,
  url: string | undefined,
  status: number,
  message: string,
  detail?: unknown
) {
  console.error(
    `[VitalSync API Diagnostic] ${(method || 'GET').toUpperCase()} ${baseUrl || ''}${url || ''} -> HTTP ${status || 'NETWORK'}: ${message}`,
    detail ?? ''
  );
}

let pendingSessionCheck: Promise<boolean> | null = null;

async function confirmSessionExpiredWithServer(): Promise<boolean> {
  const session = getStoredSession();
  if (!session) return true;
  if (pendingSessionCheck) return pendingSessionCheck;

  pendingSessionCheck = (async () => {
    try {
      const token = session.userId > 0 ? String(session.userId) : session.email;
      const res = await axios.get(`${resolveApiBaseUrl()}/auth/profile.php`, {
        params: {
          user_id: session.userId > 0 ? session.userId : undefined,
          email: session.email || undefined,
        },
        withCredentials: true,
        timeout: 6000,
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      return res.status === 401;
    } catch (checkErr) {
      if (axios.isAxiosError(checkErr) && checkErr.response?.status === 401) {
        return true;
      }
      // Do not wipe cached session on transient network/timeout hiccups
      return false;
    } finally {
      pendingSessionCheck = null;
    }
  })();

  return pendingSessionCheck;
}

// Response interceptor: validate JSON payload, normalize HTTP/network failures & handle 401 session expiry
api.interceptors.response.use(
  (response) => {
    // Guard against Vite SPA index.html or Apache HTML error pages returning HTTP 200 on .php routes
    const reqUrl = response.config?.url ?? '';
    if (
      reqUrl.includes('.php') &&
      typeof response.data === 'string' &&
      response.data.trim().startsWith('<')
    ) {
      const msg =
        'Backend returned HTML instead of JSON. Verify Apache is running and VITE_API_BASE_URL/proxy routes cleanly.';
      logApiDiagnostic(response.config?.method, response.config?.baseURL, reqUrl, response.status, msg);
      return Promise.reject(new ApiError(msg, response.status || 502, 'INVALID_HTML_RESPONSE'));
    }
    touchStoredSession();
    return response;
  },
  async (error: AxiosError<{ message?: string; status?: string }>) => {
    const status = error.response?.status ?? 0;
    const url = error.config?.url ?? '';
    const isAuthCredentialCall =
      url.includes('/auth/login.php') ||
      url.includes('/auth/signup.php') ||
      url.includes('/auth/reset_password.php');

    if (error.response && status === 401 && !isAuthCredentialCall) {
      const isProfileCheck = url.includes('/auth/profile.php');
      const confirmedExpired = isProfileCheck ? true : await confirmSessionExpiredWithServer();
      if (confirmedExpired) {
        window.dispatchEvent(
          new CustomEvent(SESSION_EXPIRED_EVENT, {
            detail: {
              message:
                error.response?.data?.message ||
                'Your session is no longer valid or has expired. Please sign in again.',
            },
          })
        );
      }
    }

    const message = extractApiError(error);
    logApiDiagnostic(error.config?.method, error.config?.baseURL, url, status, message, {
      code: error.code,
      resolvedBaseUrl: resolveApiBaseUrl(),
      configuredApiBaseUrl: ENV.API_BASE_URL,
      useProxy: ENV.USE_PROXY,
    });
    return Promise.reject(new ApiError(message, status, error.code, error.response?.data));
  }
);

export function extractApiError(
  err: unknown,
  fallback = 'Unable to reach VitalSync backend. Please check XAMPP Apache & MySQL.'
): string {
  if (err instanceof ApiError) return err.message;
  if (axios.isAxiosError(err)) {
    const data = err.response?.data;
    if (data && typeof data === 'object') {
      const serverMsg = (data as { message?: string; error?: string }).message || (data as { error?: string }).error;
      if (serverMsg && serverMsg.trim()) return serverMsg;
    }
    if (typeof data === 'string' && data.trim()) {
      if (data.trim().startsWith('<')) {
        if (err.response?.status === 404) {
          return `Endpoint not found (HTTP 404) at ${err.config?.url || 'backend'}. Check Apache path & Vite proxy.`;
        }
        return `Backend PHP/server error (HTTP ${err.response?.status ?? 500}). Check Apache/PHP error logs.`;
      }
      return data.slice(0, 180);
    }
    if (err.code === 'ECONNABORTED') return 'Request timed out while waiting for the server. Please try again.';
    if (!err.response) {
      return `${fallback} (Network/CORS error calling ${resolveApiBaseUrl()})`;
    }
    return `Server returned HTTP ${err.response.status}`;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/**
 * Normalizes backend image/avatar URLs (including legacy `/vitalsync-backend/` paths
 * emitted by config/url_helper.php) onto the active web proxy or base URL.
 */
export function resolveMediaUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return trimmed;

  const prefix = resolveApiBaseUrl();
  try {
    const parsed = new URL(trimmed);
    for (const marker of ['/vitalsync_background/', '/vitalsync-backend/']) {
      const idx = parsed.pathname.indexOf(marker);
      if (idx >= 0) {
        return `${prefix}/${parsed.pathname.slice(idx + marker.length)}`;
      }
    }
    return trimmed;
  } catch {
    return `${prefix}/${trimmed.replace(/^\/+/, '')}`;
  }
}

/**
 * Helper for validated multipart/form-data file uploads (matches PHP upload limits & MIME checks).
 */
export async function postMultipart<T>(
  path: string,
  formData: FormData,
  onProgress?: (percent: number) => void,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await api.post<T>(path, formData, {
    ...config,
    headers: {
      ...(config?.headers || {}),
      'Content-Type': undefined,
    },
    onUploadProgress: (evt) => {
      if (onProgress && evt.total && evt.total > 0) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    },
  });
  return response.data;
}

export async function checkBackendHealth() {
  const res = await api.get<{
    success: boolean;
    status: string;
    message: string;
    server_ip?: string;
    timestamp?: string;
  }>('/check_connection.php');
  return res.data;
}

export const API_CONFIG_SUMMARY = {
  baseUrl: ENV.API_BASE_URL,
  proxyPrefix: ENV.API_PROXY_PREFIX,
  useProxy: ENV.USE_PROXY,
};
