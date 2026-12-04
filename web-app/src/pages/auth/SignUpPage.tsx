import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Mail, User as UserIcon } from 'lucide-react';
import { BrandLogo, Button, TextInput } from '../../components/ui';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useAuthStore } from '../../store/AuthContext';

export function SignUpPage() {
  const { signUp } = useAuthStore();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    const res = await signUp({ name: name.trim(), email, password, confirm_password: confirmPassword });
    setLoading(false);
    if (res.ok) navigate('/profile-setup', { replace: true });
    else setError(res.message || 'Unable to create account');
  };

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="lg:hidden mb-3">
            <BrandLogo />
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Create your VitalSync Account</h2>
          <p className="text-sm text-[var(--vs-text-muted)]">Start syncing vitals, workouts, meals &amp; sleep</p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-[var(--vs-critical-bg)] border border-rose-500/30 text-xs font-medium text-[var(--vs-critical)] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <TextInput
            label="Full Name"
            leftIcon={<UserIcon className="w-4 h-4" />}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Morgan"
            required
          />
          <TextInput
            label="Email Address"
            type="email"
            leftIcon={<Mail className="w-4 h-4" />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            required
          />
          <TextInput
            label="Password"
            type="password"
            leftIcon={<Lock className="w-4 h-4" />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            required
          />
          <TextInput
            label="Confirm Password"
            type="password"
            leftIcon={<Lock className="w-4 h-4" />}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            required
          />
          <Button type="submit" size="lg" fullWidth loading={loading}>
            Create Account
          </Button>
        </form>

        <p className="text-center text-sm text-[var(--vs-text-muted)]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[var(--vs-primary)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
