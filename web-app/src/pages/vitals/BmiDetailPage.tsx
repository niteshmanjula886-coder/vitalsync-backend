import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw, Scale, TrendingUp } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  SectionHeader,
  StatCard,
  StatCardSkeleton,
  TextInput,
  useToast,
} from '../../components/ui';
import { vitalsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import { extractApiError } from '../../utils/helpers';

export function BmiDetailPage() {
  const { user, refreshUserBundle } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');

  const [bmiInfo, setBmiInfo] = useState<{
    value: number;
    category: string;
    height_cm: number;
    weight_kg: number;
    trend_direction?: string;
    history?: Array<{ value: number; category: string; recorded_at: string; month: string }>;
    healthy_weight_range_kg: { min: number; max: number };
  } | null>(null);

  const loadBmi = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await vitalsService.getBmi({ user_id: user.id, email: user.email });
      if (res.data.success && res.data.bmi) {
        setBmiInfo(res.data.bmi);
        if (res.data.bmi.height_cm > 0) setHeightCm(String(res.data.bmi.height_cm));
        if (res.data.bmi.weight_kg > 0) setWeightKg(String(res.data.bmi.weight_kg));
      } else {
        setErrorBanner('Could not fetch BMI profile data.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load BMI data.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadBmi();
  }, [loadBmi]);

  const handleRecalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    const h = Number(heightCm);
    const w = Number(weightKg);
    if (!Number.isFinite(h) || h < 50 || h > 260) {
      showToast({ title: 'Height must be between 50 and 260 cm', tone: 'error' });
      return;
    }
    if (!Number.isFinite(w) || w < 20 || w > 350) {
      showToast({ title: 'Weight must be between 20 and 350 kg', tone: 'error' });
      return;
    }

    setSaving(true);
    try {
      const res = await vitalsService.updateBmi({
        user_id: user.id,
        email: user.email,
        height_cm: h,
        weight_kg: w,
      });
      if (res.data.success) {
        showToast({ title: 'BMI updated & saved to profile', tone: 'success' });
        await Promise.all([loadBmi(), refreshUserBundle()]);
      } else {
        showToast({ title: res.data.message || 'Update failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Failed to save body metrics'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const categoryTone = (cat?: string): 'optimal' | 'info' | 'warning' | 'critical' | 'neutral' => {
    const c = (cat || '').toLowerCase();
    if (c.includes('healthy')) return 'optimal';
    if (c.includes('under')) return 'info';
    if (c.includes('over')) return 'warning';
    if (c.includes('obese')) return 'critical';
    return 'neutral';
  };

  const bmiValue = bmiInfo?.value ?? 0;
  const scalePercent = Math.max(0, Math.min(100, ((bmiValue - 14) / (38 - 14)) * 100));

  return (
    <div className="space-y-6">
      <PageHeader
        title="BMI & Body Metrics"
        subtitle="Clinical Body Mass Index, healthy weight range, and longitudinal biometric tracking"
        onBack={() => navigate('/vitals')}
        actions={
          <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadBmi()} disabled={loading}>
            Refresh
          </Button>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadBmi()}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {loading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Current BMI"
              value={bmiValue > 0 ? `${bmiValue.toFixed(1)} kg/m²` : '--'}
              subtext="WHO adult classification scale"
              badge={bmiInfo?.category || 'Not configured'}
              badgeTone={categoryTone(bmiInfo?.category)}
              icon={<Scale className="w-5 h-5" />}
            />
            <StatCard
              label="Healthy Weight Target"
              value={
                bmiInfo?.healthy_weight_range_kg?.min
                  ? `${bmiInfo.healthy_weight_range_kg.min} – ${bmiInfo.healthy_weight_range_kg.max} kg`
                  : '--'
              }
              subtext={bmiInfo?.height_cm ? `For height ${bmiInfo.height_cm} cm` : 'Set height to calculate'}
              badge="18.5 – 24.9 BMI"
              badgeTone="optimal"
              icon={<Scale className="w-5 h-5" />}
            />
            <StatCard
              label="Trajectory"
              value={(bmiInfo?.trend_direction || 'stable').toUpperCase()}
              subtext={`Current weight: ${bmiInfo?.weight_kg || '--'} kg`}
              badge="Recorded History"
              badgeTone="info"
              icon={<TrendingUp className="w-5 h-5" />}
            />
          </>
        )}
      </div>

      {/* BMI Spectrum Bar */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeader
            title="WHO Body Mass Index Spectrum"
            description="Healthy range spans 18.5 to 24.9 kg/m²"
          />
          <Badge tone={categoryTone(bmiInfo?.category)}>{bmiInfo?.category || 'Not set'}</Badge>
        </div>

        <div className="relative pt-4 pb-2">
          <div className="h-3.5 w-full rounded-full overflow-hidden flex">
            <div className="h-full bg-sky-400" style={{ width: '19%' }} title="Underweight (<18.5)" />
            <div className="h-full bg-emerald-500" style={{ width: '27%' }} title="Healthy (18.5 - 24.9)" />
            <div className="h-full bg-amber-400" style={{ width: '21%' }} title="Overweight (25.0 - 29.9)" />
            <div className="h-full bg-rose-500" style={{ width: '33%' }} title="Obese (>=30.0)" />
          </div>
          {bmiValue > 0 && (
            <div
              className="absolute top-1 -translate-x-1/2 flex flex-col items-center transition-all duration-500"
              style={{ left: `${scalePercent}%` }}
            >
              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">
                {bmiValue.toFixed(1)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-[11px] text-[var(--vs-text-muted)] mt-2">
            <span>Underweight (&lt;18.5)</span>
            <span>Healthy (18.5–24.9)</span>
            <span>Overweight (25–29.9)</span>
            <span>Obese (30+)</span>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recalculate & Update Profile Metrics Form */}
        <Card className="space-y-4">
          <SectionHeader
            title="Update Body Metrics"
            description="Saves height and weight directly to your profile and logs a new BMI entry"
          />
          <form onSubmit={handleRecalculate} className="space-y-4">
            <TextInput
              label="Height (cm)"
              type="number"
              step="0.1"
              min={50}
              max={260}
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              placeholder="e.g. 174"
              required
            />
            <TextInput
              label="Weight (kg)"
              type="number"
              step="0.1"
              min={20}
              max={350}
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="e.g. 70.5"
              required
            />
            <Button type="submit" fullWidth loading={saving}>
              Calculate & Save BMI
            </Button>
          </form>
        </Card>

        {/* Trend Chart */}
        <Card className="lg:col-span-2 space-y-3">
          <SectionHeader
            title="BMI History Progression"
            description="Recorded body mass trajectory over time"
          />
          {!bmiInfo?.history || bmiInfo.history.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-[var(--vs-text-muted)] text-center px-6">
              No historical BMI snapshots saved yet. Submit your height and weight on the left to record your first entry.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bmiInfo.history} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[15, 36]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0} kg/m²`, 'BMI']}
                    contentStyle={{ borderRadius: 12, border: '1px solid var(--vs-border)' }}
                  />
                  <ReferenceLine y={24.9} stroke="#10B981" strokeDasharray="4 4" />
                  <ReferenceLine y={18.5} stroke="#38BDF8" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="value" stroke="#0F766E" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
