import React from 'react';
import { Activity, HeartPulse, Moon, ShieldCheck, Sun } from 'lucide-react';
import { BrandLogo } from '../components/ui';
import { useTheme } from '../store/ThemeContext';

const PILLARS = [
  {
    icon: HeartPulse,
    title: 'AHA-Aligned Vitals',
    desc: 'Heart Rate, SpO2, Blood Pressure & BMI telemetry with structured clinical ranges.',
  },
  {
    icon: Activity,
    title: 'Activity, Gym & IFCT Nutrition',
    desc: 'OpenStreetMap tracking, progressive strength logging, and Indian IFCT + USDA scaling.',
  },
  {
    icon: ShieldCheck,
    title: 'Account-Scoped Privacy',
    desc: 'Every metric, session, and AI thread stays scoped cleanly to your MySQL profile.',
  },
];

export function AuthLayout({
  children,
  maxCardWidth = 'max-w-md',
}: {
  children: React.ReactNode;
  maxCardWidth?: string;
}) {
  const { isDark, setThemeMode } = useTheme();

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[var(--vs-bg)] text-[var(--vs-text)]">
      {/* Desktop Brand & Overview Panel */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between p-10 border-r border-[var(--vs-border)] bg-[var(--vs-surface)]">
        <div className="flex items-center justify-between">
          <BrandLogo subtitle="Clinical Vitals &amp; Fitness Web" />
          <button
            type="button"
            onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
            className="w-9 h-9 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-alt)] flex items-center justify-center hover:bg-[var(--vs-surface-hover)]"
            aria-label="Toggle color theme"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="space-y-8 my-auto py-8">
          <div className="space-y-3">
            <span className="inline-flex px-3 py-1 rounded-full bg-[var(--vs-mint)] text-[var(--vs-primary)] text-xs font-semibold">
              Synced Android + Web Platform
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
              Your daily vitals, training &amp; nutrition workspace.
            </h1>
            <p className="text-sm text-[var(--vs-text-muted)] leading-relaxed">
              Built for desktop clarity and mobile speed using your live PHP backend and MySQL health archive.
            </p>
          </div>

          <div className="space-y-4">
            {PILLARS.map((p) => {
              const Icon = p.icon;
              return (
                <div key={p.title} className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] text-[var(--vs-primary)] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">{p.title}</p>
                    <p className="text-xs text-[var(--vs-text-muted)] mt-0.5 leading-relaxed">{p.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-[var(--vs-text-muted)]">
          VitalSync provides informational wellness guidance and does not replace medical care.
        </p>
      </aside>

      {/* Form / Onboarding Column */}
      <main className="lg:col-span-7 flex flex-col items-center justify-center p-5 sm:p-8 relative">
        <div className="lg:hidden absolute top-4 right-4">
          <button
            type="button"
            onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
            className="w-9 h-9 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] flex items-center justify-center"
            aria-label="Toggle color theme"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className={`w-full ${maxCardWidth} rounded-3xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-6 sm:p-8 shadow-[var(--vs-shadow-elevated)] animate-vs-dialog`}>
          {children}
        </div>
      </main>
    </div>
  );
}
