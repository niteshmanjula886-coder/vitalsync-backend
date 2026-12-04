import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { Button } from '../../components/ui';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useAuthStore } from '../../store/AuthContext';
import { getDisplayName } from '../../utils/helpers';

export function WelcomePage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const firstName = getDisplayName(user).split(' ')[0];

  return (
    <AuthLayout>
      <div className="text-center space-y-6 py-2">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[var(--vs-mint)] text-[var(--vs-primary)] flex items-center justify-center">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight">Welcome, {firstName}</h2>
          <p className="text-sm text-[var(--vs-text-muted)]">
            Your VitalSync health profile, daily targets, and backend sync are ready.
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] text-left space-y-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[var(--vs-primary)]">
            <Sparkles className="w-4 h-4" />
            Connected to MySQL Backend
          </div>
          <p className="text-[var(--vs-text-muted)]">
            Vitals, workouts, meals, hydration logs, sleep records, and AI conversations sync cleanly with your account.
          </p>
        </div>
        <Button size="lg" fullWidth onClick={() => navigate('/', { replace: true })}>
          Go to Dashboard
        </Button>
      </div>
    </AuthLayout>
  );
}
