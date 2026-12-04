import React, { useEffect, useState } from 'react';
import { Badge, Button, Dialog, SelectInput, TextInput, useToast } from './ui';
import { vitalsService } from '../services';
import { extractApiError } from '../utils/helpers';
import { evaluateBloodPressure } from '../utils/healthEvaluators';

export type QuickVitalMode = 'heart_rate' | 'spo2' | 'blood_pressure';

export function QuickLogVitalsDialog({
  open,
  mode: initialMode,
  userId,
  email,
  onClose,
  onSaved,
}: {
  open: boolean;
  mode: QuickVitalMode;
  userId?: number;
  email: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<QuickVitalMode>(initialMode);
  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
    }
  }, [initialMode, open]);
  const [bpm, setBpm] = useState('');
  const [spo2, setSpo2] = useState('');
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bpEval = evaluateBloodPressure(Number(systolic), Number(diastolic));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload: {
        user_id?: number;
        email: string;
        heart_rate?: number;
        spo2?: number;
        systolic?: number;
        diastolic?: number;
        notes?: string;
      } = {
        user_id: userId,
        email,
        notes: notes.trim() || undefined,
      };

      if (mode === 'heart_rate') {
        const val = Number(bpm);
        if (!Number.isFinite(val) || val < 30 || val > 220) {
          throw new Error('Heart rate must be between 30 and 220 BPM.');
        }
        payload.heart_rate = Math.round(val);
      } else if (mode === 'spo2') {
        const val = Number(spo2);
        if (!Number.isFinite(val) || val < 50 || val > 100) {
          throw new Error('SpO2 must be between 50% and 100%.');
        }
        payload.spo2 = Math.round(val);
      } else {
        const sys = Number(systolic);
        const dia = Number(diastolic);
        if (!Number.isFinite(sys) || sys < 70 || sys > 220) {
          throw new Error('Systolic BP must be between 70 and 220 mmHg.');
        }
        if (!Number.isFinite(dia) || dia < 40 || dia > 140) {
          throw new Error('Diastolic BP must be between 40 and 140 mmHg.');
        }
        payload.systolic = Math.round(sys);
        payload.diastolic = Math.round(dia);
      }

      const res = await vitalsService.logManualVitals(payload);
      if (!res.data.success) throw new Error(res.data.message || 'Could not log vital reading');

      showToast({
        title: 'Vital Reading Saved',
        description: 'Measurement recorded to MySQL vitals history.',
        tone: 'success',
      });
      setBpm('');
      setSpo2('');
      setSystolic('');
      setDiastolic('');
      setNotes('');
      onSaved();
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Unable to save vital reading'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      title="Log Vital Sign Measurement"
      subtitle="Recorded straight to vitals_readings & vitals_logs"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="quick-log-vital-form" size="sm" loading={saving}>
            Save Reading
          </Button>
        </>
      }
    >
      <form id="quick-log-vital-form" onSubmit={handleSubmit} className="space-y-4">
        <SelectInput
          label="Vital Metric"
          value={mode}
          onChange={(e) => {
            setMode(e.target.value as QuickVitalMode);
            setError(null);
          }}
          options={[
            { value: 'heart_rate', label: 'Heart Rate (BPM)' },
            { value: 'spo2', label: 'Blood Oxygen (SpO2 %)' },
            { value: 'blood_pressure', label: 'Blood Pressure (mmHg)' },
          ]}
        />

        {mode === 'heart_rate' && (
          <TextInput
            label="Beats Per Minute (30–220)"
            type="number"
            min={30}
            max={220}
            value={bpm}
            onChange={(e) => setBpm(e.target.value)}
            placeholder="e.g., 72"
            required
          />
        )}

        {mode === 'spo2' && (
          <TextInput
            label="Oxygen Saturation % (50–100)"
            type="number"
            min={50}
            max={100}
            value={spo2}
            onChange={(e) => setSpo2(e.target.value)}
            placeholder="e.g., 98"
            required
          />
        )}

        {mode === 'blood_pressure' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <TextInput
                label="Systolic (70–220)"
                type="number"
                min={70}
                max={220}
                value={systolic}
                onChange={(e) => setSystolic(e.target.value)}
                placeholder="120"
                required
              />
              <TextInput
                label="Diastolic (40–140)"
                type="number"
                min={40}
                max={140}
                value={diastolic}
                onChange={(e) => setDiastolic(e.target.value)}
                placeholder="80"
                required
              />
            </div>
            {systolic && diastolic && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--vs-surface-alt)] border border-[var(--vs-border)]">
                <span className="text-xs font-medium text-[var(--vs-text-muted)]">AHA Evaluation</span>
                <Badge
                  tone={
                    bpEval.urgency === 'MEDICAL_ATTENTION'
                      ? 'critical'
                      : bpEval.urgency === 'NEEDS_IMPROVEMENT'
                        ? 'warning'
                        : 'optimal'
                  }
                >
                  {bpEval.statusTitle}
                </Badge>
              </div>
            )}
          </div>
        )}

        <TextInput
          label="Notes (Optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Resting, post-walk, morning baseline..."
        />

        {error && <p className="text-xs font-medium text-[var(--vs-critical)]">{error}</p>}
      </form>
    </Dialog>
  );
}
