import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, Mail } from 'lucide-react';
import { Button, TextInput } from '../../components/ui';
import { AuthLayout } from '../../layouts/AuthLayout';
import { authService } from '../../services/authService';
import { extractApiError } from '../../utils/helpers';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await authService.resetPassword({
        email: email.trim().toLowerCase(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      if (res.data.success) setDone(true);
      else setError(res.data.message || 'Could not reset password');
    } catch (err) {
      setError(extractApiError(err, 'Password reset failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      {done ? (
        <div className="text-center space-y-5 py-4">
          <CheckCircle2 className="w-14 h-14 mx-auto text-[var(--vs-primary)]" />
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold">Password Updated</h2>
            <p className="text-sm text-[var(--vs-text-muted)]">
              Your VitalSync password has been reset. You can sign in now.
            </p>
          </div>
          <Link to="/login" className="block">
            <Button size="lg" fullWidth>
              Return to Login
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight">Reset Password</h2>
            <p className="text-sm text-[var(--vs-text-muted)]">Enter your account email and choose a new password</p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[var(--vs-critical-bg)] border border-rose-500/30 text-xs font-medium text-[var(--vs-critical)]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <TextInput
              label="Account Email"
              type="email"
              leftIcon={<Mail className="w-4 h-4" />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <TextInput
              label="New Password"
              type="password"
              leftIcon={<Lock className="w-4 h-4" />}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <TextInput
              label="Confirm Password"
              type="password"
              leftIcon={<Lock className="w-4 h-4" />}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <Button type="submit" size="lg" fullWidth loading={loading}>
              Reset Password
            </Button>
          </form>

          <p className="text-center text-sm text-[var(--vs-text-muted)]">
            <Link to="/login" className="font-semibold text-[var(--vs-primary)] hover:underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
