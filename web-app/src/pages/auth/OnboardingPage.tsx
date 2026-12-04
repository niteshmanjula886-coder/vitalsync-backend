import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, HeartPulse, Sparkles } from 'lucide-react';
import { BrandLogo, Button } from '../../components/ui';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useAuthStore } from '../../store/AuthContext';

const SLIDES = [
  {
    title: 'Continuous Clinical Vitals',
    desc: 'Track Heart Rate, SpO2, Blood Pressure, BMI, Sleep, and Hydration with AHA-grade clinical guidance.',
    icon: HeartPulse,
  },
  {
    title: 'GPS Activity, Gym Splits & IFCT Nutrition',
    desc: 'Record OpenStreetMap walks/runs/cycles, strength sets & volume, and Indian IFCT + USDA macro-scaled meals.',
    icon: Activity,
  },
  {
    title: 'Personal AI Wellness Companion',
    desc: 'Get daily telemetry-grounded clinical insights, 7-day weighted wellness scores, and coaching.',
    icon: Sparkles,
  },
];

export function OnboardingPage() {
  const [step, setStep] = useState(0);
  const { completeOnboarding } = useAuthStore();
  const navigate = useNavigate();

  const current = SLIDES[step];
  const Icon = current.icon;

  const finish = () => {
    completeOnboarding();
    navigate('/login');
  };

  return (
    <AuthLayout>
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <BrandLogo subtitle="" />
          <Button variant="ghost" size="sm" onClick={finish}>
            Skip
          </Button>
        </div>

        <div className="py-4 text-center space-y-5">
          <div className="w-18 h-18 mx-auto rounded-2xl bg-[var(--vs-mint)] text-[var(--vs-primary)] flex items-center justify-center">
            <Icon className="w-9 h-9" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight">{current.title}</h2>
          <p className="text-sm leading-relaxed text-[var(--vs-text-muted)]">{current.desc}</p>
        </div>

        <div className="flex justify-center gap-2">
          {SLIDES.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              className={`h-2 rounded-full transition-all duration-200 ${
                idx === step ? 'w-8 bg-[var(--vs-primary)]' : 'w-2 bg-[var(--vs-border-strong)]'
              }`}
              aria-label={`Slide ${idx + 1}`}
            />
          ))}
        </div>

        <Button
          size="lg"
          fullWidth
          rightIcon={<ArrowRight className="w-4 h-4" />}
          onClick={() => (step < SLIDES.length - 1 ? setStep(step + 1) : finish())}
        >
          {step < SLIDES.length - 1 ? 'Continue' : 'Get Started'}
        </Button>
      </div>
    </AuthLayout>
  );
}
