import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { BrandLogo, Button, ErrorBanner, TextInput, useToast } from '../../components/ui';
import { useBackendStatus } from '../../hooks/useBackendStatus';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useAuthStore } from '../../store/AuthContext';

export function LoginPage() {
  const { login, isAuthenticated, consumeExpiredMessage } = useAuthStore();
  const { status: backendStatus, error: backendError, refresh: refreshBackend } = useBackendStatus();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expiredNotice, setExpiredNotice] = useState<string | null>(null);

  useEffect(() => {
    const msg = consumeExpiredMessage();
    if (msg) setExpiredNotice(msg);
  }, [consumeExpiredMessage]);

  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true });
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (res.ok) {
      showToast({ title: 'Welcome back', description: 'VitalSync session synced with MySQL.', tone: 'success' });
      navigate('/', { replace: true });
    } else {
      setError(res.message || 'Invalid credentials');
    }
  };

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="lg:hidden mb-3">
            <BrandLogo />
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Sign in to VitalSync</h2>
          <p className="text-sm text-[var(--vs-text-muted)]">Access your synced vitals, workouts &amp; nutrition logs</p>
        </div>

        {backendStatus === 'error' && (
          <ErrorBanner
            message={backendError || 'Backend/MySQL server unreachable. Start Apache & MySQL in XAMPP Control Panel.'}
            onRetry={() => void refreshBackend()}
          />
        )}

        {expiredNotice && (
          <div className="p-3.5 rounded-xl bg-[var(--vs-warning-bg)] border border-amber-500/30 text-xs font-medium text-[var(--vs-warning)] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{expiredNotice}</span>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-[var(--vs-critical-bg)] border border-rose-500/30 text-xs font-medium text-[var(--vs-critical)] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <TextInput
            label="Email Address"
            type="email"
            leftIcon={<Mail className="w-4 h-4" />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            required
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[var(--vs-text-secondary)]">Password</label>
              <Link to="/forgot-password" className="text-xs font-semibold text-[var(--vs-primary)] hover:underline">
                Forgot password?
              </Link>
            </div>
            <TextInput
              type={showPassword ? 'text' : 'password'}
              leftIcon={<Lock className="w-4 h-4" />}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[var(--vs-text-muted)] hover:text-[var(--vs-text)]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
              required
            />
          </div>

          <Button type="submit" size="lg" fullWidth loading={loading}>
            Sign In
          </Button>
        </form>

        <p className="text-center text-sm text-[var(--vs-text-muted)]">
          New to VitalSync?{' '}
          <Link to="/signup" className="font-semibold text-[var(--vs-primary)] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
