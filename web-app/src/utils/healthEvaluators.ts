export interface BpEvaluation {
  statusTitle: string;
  urgency: 'NORMAL' | 'NEEDS_IMPROVEMENT' | 'MEDICAL_ATTENTION';
  tier: string;
}

export function evaluateBloodPressure(systolic?: number | null, diastolic?: number | null): BpEvaluation {
  if (!systolic || !diastolic || systolic <= 0 || diastolic <= 0) {
    return { statusTitle: 'No Data', urgency: 'NORMAL', tier: 'Optimal' };
  }
  if (systolic < 90 || diastolic < 60) {
    return {
      statusTitle: 'Low Blood Pressure (Hypotension)',
      urgency: systolic < 80 || diastolic < 50 ? 'MEDICAL_ATTENTION' : 'NEEDS_IMPROVEMENT',
      tier: 'Alert',
    };
  }
  if (systolic >= 180 || diastolic >= 120) {
    return { statusTitle: 'Hypertensive Crisis', urgency: 'MEDICAL_ATTENTION', tier: 'Alert' };
  }
  if (systolic >= 140 || diastolic >= 90) {
    return { statusTitle: 'Stage 2 Hypertension', urgency: 'NEEDS_IMPROVEMENT', tier: 'Needs Attention' };
  }
  if ((systolic >= 130 && systolic <= 139) || (diastolic >= 80 && diastolic <= 89)) {
    return { statusTitle: 'Stage 1 Hypertension', urgency: 'NEEDS_IMPROVEMENT', tier: 'Needs Attention' };
  }
  if (systolic >= 120 && systolic <= 129 && diastolic < 80) {
    return { statusTitle: 'Elevated Blood Pressure', urgency: 'NORMAL', tier: 'Needs Attention' };
  }
  return { statusTitle: 'Optimal Blood Pressure', urgency: 'NORMAL', tier: 'Optimal' };
}

export function getDynamicGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning';
  if (hr < 17) return 'Good Afternoon';
  return 'Good Evening';
}
