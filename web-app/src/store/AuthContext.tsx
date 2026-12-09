import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  SESSION_EXPIRED_EVENT,
  SESSION_STORAGE_KEY,
  extractApiError,
  getStoredSession,
  saveStoredSession,
} from '../services/api';
import { authService } from '../services/authService';
import type { AppSettingsDto, HealthGoalsBundle, User } from '../types/auth';

const USER_CACHE_KEY = 'vitalsync_user_cache';
const ONBOARDING_KEY = 'vitalsync_onboarding_completed';
const EXPIRED_MSG_KEY = 'vitalsync_session_expired_message';
const DEFAULT_TIMEOUT_MINUTES = 7 * 24 * 60; // 7 days (matches persistent PHP session TTL)

interface AuthContextValue {
  user: User | null;
  healthGoals: HealthGoalsBundle | null;
  appSettings: AppSettingsDto | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  onboardingCompleted: boolean;
  sessionExpiredMessage: string | null;
  completeOnboarding: () => void;
  consumeExpiredMessage: () => string | null;
  login: (email: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  signUp: (payload: { name: string; email: string; password: string; confirm_password: string }) => Promise<{
    ok: boolean;
    message?: string;
  }>;
  logout: (reason?: string) => void;
  refreshUserBundle: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const raw = localStorage.getItem(USER_CACHE_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  });
  const [healthGoals, setHealthGoals] = useState<HealthGoalsBundle | null>(null);
  const [appSettings, setAppSettings] = useState<AppSettingsDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [onboardingCompleted, setOnboardingCompleted] = useState(
    () => localStorage.getItem(ONBOARDING_KEY) === 'true'
  );
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(() =>
    localStorage.getItem(EXPIRED_MSG_KEY)
  );

  const logout = useCallback((reason?: string) => {
    saveStoredSession(null);
    localStorage.removeItem(USER_CACHE_KEY);
    setUser(null);
    setHealthGoals(null);
    setAppSettings(null);
    if (reason) {
      localStorage.setItem(EXPIRED_MSG_KEY, reason);
      setSessionExpiredMessage(reason);
    }
  }, []);

  // Listen for 401 Unauthorized session expiry events emitted by centralized Axios interceptor
  useEffect(() => {
    const onExpired = (evt: Event) => {
      const custom = evt as CustomEvent<{ message?: string }>;
      logout(custom.detail?.message || 'Your session expired. Please log in again.');
    };
    const onStorage = (evt: StorageEvent) => {
      if (evt.key === SESSION_STORAGE_KEY && !evt.newValue) {
        logout('Signed out from another browser tab.');
      }
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      window.removeEventListener('storage', onStorage);
    };
  }, [logout]);

  const refreshUserBundle = useCallback(async () => {
    const session = getStoredSession();
    if (!session?.email) {
      setIsLoading(false);
      return;
    }
    try {
      const id = { user_id: session.userId || undefined, email: session.email };
      const [pRes, gRes, sRes] = await Promise.all([
        authService.getProfile(id),
        authService.getHealthGoals(id),
        authService.getAppSettings(id),
      ]);
      if (pRes.data.success && pRes.data.profile) {
        setUser(pRes.data.profile);
        localStorage.setItem(USER_CACHE_KEY, JSON.stringify(pRes.data.profile));
        saveStoredSession({
          userId: pRes.data.profile.id,
          email: pRes.data.profile.email,
          loginTimestamp: session.loginTimestamp,
          lastActiveTimestamp: Date.now(),
        });
      }
      if (gRes.data.success && gRes.data.goals) setHealthGoals(gRes.data.goals);
      if (sRes.data.success && sRes.data.settings) setAppSettings(sRes.data.settings);
    } catch {
      // Retain cached user if backend is temporarily offline
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const session = getStoredSession();
    if (!session) {
      setIsLoading(false);
      return;
    }
    if (Date.now() - session.lastActiveTimestamp > DEFAULT_TIMEOUT_MINUTES * 60 * 1000) {
      logout('Your session expired due to inactivity. Please log in again.');
      setIsLoading(false);
      return;
    }
    void refreshUserBundle();
  }, [logout, refreshUserBundle]);

  useEffect(() => {
    if (!user) return;
    const touch = () => {
      const cur = getStoredSession();
      if (cur) saveStoredSession({ ...cur, lastActiveTimestamp: Date.now() });
    };
    const evs = ['click', 'keydown', 'scroll'];
    evs.forEach((ev) => window.addEventListener(ev, touch, { passive: true }));
    const timer = window.setInterval(() => {
      const cur = getStoredSession();
      if (cur && Date.now() - cur.lastActiveTimestamp > DEFAULT_TIMEOUT_MINUTES * 60 * 1000) {
        logout('Your session expired due to inactivity. Please log in again.');
      }
    }, 30000);
    return () => {
      evs.forEach((ev) => window.removeEventListener(ev, touch));
      window.clearInterval(timer);
    };
  }, [user, logout]);

  const login = async (email: string, password: string) => {
    try {
      const res = await authService.login({ email: email.trim().toLowerCase(), password });
      if (res.data.success && res.data.user) {
        const now = Date.now();
        saveStoredSession({
          userId: res.data.user.id,
          email: res.data.user.email,
          loginTimestamp: now,
          lastActiveTimestamp: now,
        });
        localStorage.setItem(USER_CACHE_KEY, JSON.stringify(res.data.user));
        localStorage.removeItem(EXPIRED_MSG_KEY);
        setSessionExpiredMessage(null);
        setUser(res.data.user);
        if (res.data.health_goals) setHealthGoals(res.data.health_goals);
        if (res.data.app_settings) setAppSettings(res.data.app_settings);
        return { ok: true };
      }
      return { ok: false, message: res.data.message || 'Invalid credentials' };
    } catch (err) {
      return { ok: false, message: extractApiError(err, 'Invalid email or password') };
    }
  };

  const signUp = async (payload: { name: string; email: string; password: string; confirm_password: string }) => {
    try {
      const res = await authService.signUp({ ...payload, email: payload.email.trim().toLowerCase() });
      if (res.data.success && res.data.user) {
        const now = Date.now();
        saveStoredSession({
          userId: res.data.user.id,
          email: res.data.user.email,
          loginTimestamp: now,
          lastActiveTimestamp: now,
        });
        localStorage.setItem(USER_CACHE_KEY, JSON.stringify(res.data.user));
        localStorage.setItem(ONBOARDING_KEY, 'true');
        setOnboardingCompleted(true);
        setUser(res.data.user);
        return { ok: true };
      }
      return { ok: false, message: res.data.message || 'Sign up failed' };
    } catch (err) {
      return { ok: false, message: extractApiError(err, 'Unable to create account') };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        healthGoals,
        appSettings,
        isAuthenticated: Boolean(user && getStoredSession()),
        isLoading,
        onboardingCompleted,
        sessionExpiredMessage,
        completeOnboarding: () => {
          localStorage.setItem(ONBOARDING_KEY, 'true');
          setOnboardingCompleted(true);
        },
        consumeExpiredMessage: () => {
          const msg = sessionExpiredMessage;
          localStorage.removeItem(EXPIRED_MSG_KEY);
          setSessionExpiredMessage(null);
          return msg;
        },
        login,
        signUp,
        logout,
        refreshUserBundle,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthStore() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthStore must be used inside AuthProvider');
  return ctx;
}
