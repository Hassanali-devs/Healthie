import type { Experience } from './training';

/**
 * How much care a body needs before hard or high-impact training. It steers what is suggested and
 * how hard the coach pushes; it never locks anything. Wording never names weight directly.
 */
export type BodyCareLevel = 'standard' | 'gentle' | 'careful';

export type BodyCareInput = {
  weightKg: number | null;
  heightCm: number | null;
  ageYears: number | null;
  conditionIds: readonly string[];
  medicationIds: readonly string[];
  limitationTags: readonly string[];
  experience?: Experience | null;
};

export type BodyCareReason = 'joints' | 'age' | 'health' | 'limitation';

export type BodyCare = {
  level: BodyCareLevel;
  /** Leave out jumping and other high-impact moves. */
  lowImpact: boolean;
  /** Heart rate (share of max) above which the coach says to ease off, outside all-out efforts. */
  hrCapPct: number;
  bmi: number | null;
  reasons: BodyCareReason[];
  /** Plain, kind lines that explain the reasons. */
  notes: string[];
  /** Changes only when what the plan should do changes. */
  signature: string;
};

/** Conditions and medicines that call for steady rather than hard efforts until a doctor has said otherwise. */
export const CARE_CONDITION_IDS = ['type2_diabetes', 'hypertension', 'asthma'] as const;
export const CARE_MEDICATION_IDS = ['blood_pressure', 'insulin'] as const;
const JOINT_LIMITS = ['knee', 'back', 'hip'];

export const BODY_NOTES: Record<BodyCareReason, string> = {
  joints: 'Lower-impact moves are easier on your joints while your body adapts.',
  age: 'Steady, low-impact work builds you up with less strain on joints and heart.',
  health: 'With the health details in your profile, steady efforts suit you best. Check with your doctor before hard sessions.',
  limitation: 'Moves that load the area you flagged are swapped for gentler ones.',
};

export function bmiOf(weightKg: number | null | undefined, heightCm: number | null | undefined): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm < 100) return null;
  const meters = heightCm / 100;
  return Math.round((weightKg / (meters * meters)) * 10) / 10;
}

export function bodyCare(input: BodyCareInput): BodyCare {
  const bmi = bmiOf(input.weightKg, input.heightCm);
  const reasons: BodyCareReason[] = [];
  let level: BodyCareLevel = 'standard';
  const raise = (to: BodyCareLevel) => {
    if (to === 'careful' || (to === 'gentle' && level === 'standard')) level = to;
  };

  if (bmi != null && bmi >= 30) {
    reasons.push('joints');
    raise(bmi >= 35 ? 'careful' : 'gentle');
  }
  if (input.ageYears != null && input.ageYears >= 65) {
    reasons.push('age');
    raise('gentle');
  }
  const health =
    input.conditionIds.some((id) => (CARE_CONDITION_IDS as readonly string[]).includes(id)) ||
    input.medicationIds.some((id) => (CARE_MEDICATION_IDS as readonly string[]).includes(id));
  if (health) {
    reasons.push('health');
    raise('careful');
  }
  const joints = input.limitationTags.some((tag) => JOINT_LIMITS.includes(tag));
  if (joints) {
    reasons.push('limitation');
    raise('gentle');
  }

  const lowImpact = level !== 'standard';
  return {
    level,
    lowImpact,
    hrCapPct: lowImpact ? 0.85 : 0.9,
    bmi,
    reasons,
    notes: reasons.map((reason) => BODY_NOTES[reason]),
    signature: `${level}:${lowImpact ? 'low' : 'any'}`,
  };
}

/** True for anyone whose plan should lean on walking, steady efforts and low impact. */
export function needsGentleStart(care: Pick<BodyCare, 'level'>): boolean {
  return care.level !== 'standard';
}

/** Maximum heart rate: the highest actually seen, or Tanaka (208 − 0.7 × age). */
export function maxHeartRate(ageYears: number | null | undefined, observedMax?: number | null): number {
  const predicted = Math.round(208 - 0.7 * (ageYears && ageYears > 0 ? ageYears : 35));
  if (observedMax && observedMax > predicted && observedMax < 230) return observedMax;
  return predicted;
}

/**
 * The longest planned run that suits a new runner in the gentle or careful group, or null when any distance suits.
 * Longer runs stay possible: screens mark them "build up to it" rather than hiding them.
 */
export function easyRunKmCap(care: Pick<BodyCare, 'level'>, beginner: boolean): number | null {
  if (!beginner || care.level === 'standard') return null;
  return care.level === 'careful' ? 3 : 5;
}
