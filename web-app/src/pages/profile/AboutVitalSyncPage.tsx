import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Info, RefreshCw, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, PageHeader, SectionHeader, StatCardSkeleton } from '../../components/ui';
import { settingsService } from '../../services';
import { extractApiError } from '../../utils/helpers';

export function AboutVitalSyncPage() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [info, setInfo] = useState<{
    version: string;
    version_name: string;
    build_type: string;
    is_up_to_date: boolean;
    features: string[];
  } | null>(null);

  const loadVersion = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await settingsService.getAppVersion();
      if (res.data.success) {
        setInfo(res.data);
      } else {
        setErrorBanner('Unable to read version details.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to fetch version metadata.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVersion();
  }, [loadVersion]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="About VitalSync & Privacy Policy"
        subtitle="Platform version, clinical data handling standards, and regulatory notice"
        onBack={() => navigate('/profile')}
        actions={
          <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadVersion()} disabled={loading}>
            Refresh
          </Button>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadVersion()}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <StatCardSkeleton />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-[var(--vs-primary)]" />
                <h3 className="font-bold text-base">Platform Version</h3>
              </div>
              <Badge tone={info?.is_up_to_date ? 'optimal' : 'warning'}>
                {info?.is_up_to_date ? 'Up to Date' : 'Update Available'}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)]">
                <p className="text-xs text-[var(--vs-text-muted)]">Version</p>
                <p className="font-bold mt-0.5">{info?.version_name || info?.version || '1.0.0'}</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--vs-surface-alt)]">
                <p className="text-xs text-[var(--vs-text-muted)]">Build Channel</p>
                <p className="font-bold mt-0.5">{info?.build_type || 'Production'}</p>
              </div>
            </div>

            {info?.features && info.features.length > 0 && (
              <div className="space-y-2 pt-2">
                <SectionHeader title="Included Capabilities" />
                <ul className="space-y-1.5">
                  {info.features.map((f, idx) => (
                    <li key={idx} className="flex items-center gap-2 text-xs text-[var(--vs-text-secondary)]">
                      <CheckCircle2 className="w-4 h-4 text-[var(--vs-primary)] shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[var(--vs-primary)]" />
              <h3 className="font-bold text-base">Privacy Policy & Clinical Disclaimer</h3>
            </div>
            <p className="text-xs text-[var(--vs-text-secondary)] leading-relaxed">
              VitalSync stores your biometrics, vitals readings, sleep sessions, hydration logs, workout tonnage, and nutrition records strictly within your authenticated account database. You may export your complete archive in JSON format or revoke device login sessions at any time.
            </p>
            <p className="text-xs text-[var(--vs-text-secondary)] leading-relaxed">
              <strong>Medical Disclaimer:</strong> Wellness scores, AI summaries, AHA blood pressure classifications, heart rate zones, and SpO2 alerts are designed for personal wellness awareness and do not substitute for professional clinical diagnosis or emergency medical care.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}
