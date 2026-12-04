import { useState } from 'react';
import { Bell, CheckCircle2, HeartPulse, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  Badge,
  BrandLogo,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Dialog,
  PageHeader,
  SectionHeader,
  SelectInput,
  StatCard,
  StatCardSkeleton,
  TextInput,
  useToast,
  type TableColumn,
} from '../components/ui';
import { useTheme } from '../store/ThemeContext';

interface DemoVitalRow {
  id: number;
  metric: string;
  reading: string;
  source: 'IFCT' | 'USDA' | 'Clinical';
  status: 'Optimal' | 'Needs Attention';
  recordedAt: string;
}

const SAMPLE_ROWS: DemoVitalRow[] = [
  { id: 1, metric: 'Heart Rate', reading: '68 BPM', source: 'Clinical', status: 'Optimal', recordedAt: 'Today, 08:20 AM' },
  { id: 2, metric: 'Blood Pressure', reading: '118/76 mmHg', source: 'Clinical', status: 'Optimal', recordedAt: 'Today, 08:22 AM' },
  { id: 3, metric: 'Idli (2 pcs)', reading: '174 kcal', source: 'IFCT', status: 'Optimal', recordedAt: 'Today, 09:05 AM' },
  { id: 4, metric: 'Chicken Breast (150g)', reading: '248 kcal', source: 'USDA', status: 'Needs Attention', recordedAt: 'Yesterday, 01:30 PM' },
];

export function DesignSystemPage() {
  const { mode, setThemeMode } = useTheme();
  const { showToast } = useToast();

  const [sampleName, setSampleName] = useState('');
  const [sampleRole, setSampleRole] = useState('Optimal');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [showSkeletons, setShowSkeletons] = useState(false);

  const columns: Array<TableColumn<DemoVitalRow>> = [
    { key: 'metric', header: 'Entry', render: (r) => <span className="font-semibold">{r.metric}</span> },
    { key: 'reading', header: 'Measurement', render: (r) => <span className="tabular-nums font-bold">{r.reading}</span> },
    {
      key: 'source',
      header: 'Source',
      render: (r) => (
        <Badge tone={r.source === 'IFCT' ? 'ifct' : r.source === 'USDA' ? 'usda' : 'neutral'}>{r.source}</Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge tone={r.status === 'Optimal' ? 'optimal' : 'warning'} dot>
          {r.status}
        </Badge>
      ),
    },
    { key: 'recordedAt', header: 'Timestamp', align: 'right', render: (r) => <span className="text-xs text-[var(--vs-text-muted)]">{r.recordedAt}</span> },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="VitalSync Web Design System"
        subtitle="Verified Android Light & Carbon Dark tokens adapted into responsive desktop/tablet/mobile UI primitives"
        actions={
          <div className="flex items-center gap-2">
            {(['light', 'dark', 'system'] as const).map((m) => (
              <Button key={m} size="sm" variant={mode === m ? 'primary' : 'outline'} onClick={() => setThemeMode(m)}>
                {m.charAt(0).toUpperCase() + m.slice(1)}
              </Button>
            ))}
          </div>
        }
      />

      {/* Brand & Semantic Palette */}
      <Card className="space-y-4">
        <SectionHeader title="Branding & Semantic Color Tokens" description="Extracted from Android Color.kt and SleepColorStandards.kt" />
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--vs-border)]">
          <BrandLogo subtitle="Emerald Clinical Pulse" />
          <div className="flex flex-wrap gap-2">
            <Badge tone="optimal" dot>Optimal</Badge>
            <Badge tone="warning" dot>Elevated / Fair</Badge>
            <Badge tone="critical" dot>Critical Alert</Badge>
            <Badge tone="purple">Wellness Plum</Badge>
            <Badge tone="ifct">IFCT</Badge>
            <Badge tone="usda">USDA</Badge>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
          {[
            { name: 'Canvas Bg', style: { backgroundColor: 'var(--vs-bg)' } },
            { name: 'Surface Card', style: { backgroundColor: 'var(--vs-surface)' } },
            { name: 'Primary Emerald', style: { backgroundColor: 'var(--vs-primary)', color: '#fff' } },
            { name: 'Mint Pill', style: { backgroundColor: 'var(--vs-mint)', color: 'var(--vs-primary)' } },
            { name: 'Wellness Plum', style: { backgroundColor: 'var(--vs-wellness-bg)', color: '#fff' } },
            { name: 'Deep Sleep Stage', style: { backgroundColor: 'var(--vs-stage-deep)', color: '#fff' } },
          ].map((sw) => (
            <div key={sw.name} className="rounded-xl border border-[var(--vs-border)] overflow-hidden">
              <div className="h-12 flex items-center justify-center font-semibold" style={sw.style}>
                Aa
              </div>
              <p className="p-2 text-center font-medium text-[var(--vs-text-muted)]">{sw.name}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Buttons, Dialogs & Toasts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <SectionHeader title="Buttons & Interactive Feedback" />
          <div className="flex flex-wrap gap-2.5">
            <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setDialogOpen(true)}>
              Open Dialog
            </Button>
            <Button variant="secondary" leftIcon={<Sparkles className="w-4 h-4" />} onClick={() => showToast({ title: 'Synced cleanly', description: 'Toast notifications support success, warning, error & info.', tone: 'success' })}>
              Success Toast
            </Button>
            <Button variant="outline" leftIcon={<Bell className="w-4 h-4" />} onClick={() => showToast({ title: 'Hydration Reminder', description: 'Time for 250ml water intake.', tone: 'info' })}>
              Info Toast
            </Button>
            <Button variant="danger" leftIcon={<Trash2 className="w-4 h-4" />} onClick={() => setConfirmOpen(true)}>
              Confirm Delete
            </Button>
            <Button variant="ghost" onClick={() => setShowSkeletons((s) => !s)}>
              {showSkeletons ? 'Hide Skeletons' : 'Preview Skeletons'}
            </Button>
          </div>
        </Card>

        <Card className="space-y-4">
          <SectionHeader title="Form Inputs & Validation States" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Food or Metric Query"
              value={sampleName}
              onChange={(e) => setSampleName(e.target.value)}
              placeholder="e.g., 2 idly or 120/80"
              helperText="Clean focus ring with tabular precision"
            />
            <SelectInput
              label="Clinical Status"
              value={sampleRole}
              onChange={(e) => setSampleRole(e.target.value)}
              options={[
                { value: 'Optimal', label: 'Optimal' },
                { value: 'Elevated', label: 'Elevated' },
                { value: 'Alert', label: 'Medical Attention' },
              ]}
            />
          </div>
        </Card>
      </div>

      {/* Stat Cards vs Skeletons */}
      <div className="space-y-3">
        <SectionHeader title="Stat Cards & Loading Skeletons" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {showSkeletons ? (
            Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
          ) : (
            <>
              <StatCard
                label="Heart Rate"
                value="68 BPM"
                subtext="Resting baseline"
                badge="Optimal"
                badgeTone="optimal"
                icon={<HeartPulse className="w-5 h-5" />}
              />
              <StatCard
                label="Blood Pressure"
                value="118/76 mmHg"
                subtext="AHA Optimal"
                badge="Normal"
                badgeTone="optimal"
                icon={<CheckCircle2 className="w-5 h-5" />}
              />
              <StatCard
                label="Daily Target"
                value="8,420"
                subtext="of 10,000 steps"
                badge="84%"
                badgeTone="info"
                icon={<Sparkles className="w-5 h-5" />}
              />
              <StatCard
                label="Sleep Quality"
                value="7h 45m"
                subtext="Score: 86%"
                badge="Restorative"
                badgeTone="purple"
                icon={<HeartPulse className="w-5 h-5" />}
              />
            </>
          )}
        </div>
      </div>

      {/* Data Table */}
      <div className="space-y-3">
        <SectionHeader title="Responsive Data Table" description="Desktop-optimized tabular grid for vitals, meals, and workout logs" />
        <DataTable
          columns={columns}
          data={SAMPLE_ROWS}
          rowKey={(r) => r.id}
          onRowClick={(row) => showToast({ title: row.metric, description: `Selected ${row.reading}`, tone: 'info' })}
        />
      </div>

      <Dialog
        open={dialogOpen}
        title="VitalSync Design System Dialog"
        subtitle="Press Escape or click outside to close cleanly"
        onClose={() => setDialogOpen(false)}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>Close</Button>
            <Button size="sm" onClick={() => setDialogOpen(false)}>Confirm Action</Button>
          </>
        }
      >
        <p className="text-sm text-[var(--vs-text-secondary)]">
          Reusable modal container ready for logging Heart Rate, SpO2, Blood Pressure, Custom Foods, Exercises, and Reminders.
        </p>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Sample Entry?"
        description="ConfirmDialog provides consistent destructive confirmation across meals, vitals, sessions, and reminders."
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          setConfirmOpen(false);
          showToast({ title: 'Confirmed', description: 'Destructive dialog callback fired.', tone: 'warning' });
        }}
        onClose={() => setConfirmOpen(false)}
      />
    </div>
  );
}
