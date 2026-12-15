/** Lifestyle health context — coaching aids, not diagnoses or prescriptions. */

export type ConditionId =
  | 'type2_diabetes'
  | 'prediabetes'
  | 'obesity'
  | 'hypertension'
  | 'high_cholesterol'
  | 'pcos'
  | 'hypothyroid'
  | 'asthma'
  | 'anxiety'
  | 'none';

export type ConditionDef = {
  id: ConditionId;
  label: string;
  detail: string;
  /** Short line the coach may echo — never dosing advice. */
  coachHint: string;
};

export const CONDITIONS: ConditionDef[] = [
  { id: 'type2_diabetes', label: 'Type 2 diabetes', detail: 'Glucose-aware fuel & pacing', coachHint: 'Type 2 diabetes is on their profile. Prefer carb-aware meal talk; never dose insulin.' },
  { id: 'prediabetes', label: 'Prediabetes', detail: 'Steady blood sugar habits', coachHint: 'Prediabetes is on their profile. Favor balanced plates and movement after meals.' },
  { id: 'obesity', label: 'Obesity / weight care', detail: 'Sustainable deficit & strength', coachHint: 'Weight-care goals are active. Keep deficits honest and sustainable; no crash plans.' },
  { id: 'hypertension', label: 'High blood pressure', detail: 'Lower-intensity guardrails', coachHint: 'High blood pressure is noted. Avoid pushing through dizziness; keep intensity sensible.' },
  { id: 'high_cholesterol', label: 'High cholesterol', detail: 'Heart-forward food cues', coachHint: 'Cholesterol care is noted. Favor fiber-rich plates when suggesting food.' },
  { id: 'pcos', label: 'PCOS', detail: 'Hormone-aware consistency', coachHint: 'PCOS is on their profile. Consistency and protein matter more than perfection.' },
  { id: 'hypothyroid', label: 'Thyroid', detail: 'Energy-aware training', coachHint: 'Thyroid care is noted. Respect low-energy days without guilt.' },
  { id: 'asthma', label: 'Asthma', detail: 'Breathing-aware sessions', coachHint: 'Asthma is noted. Keep warm-ups longer; stop if breathing feels wrong.' },
  { id: 'anxiety', label: 'Anxiety / stress', detail: 'Calm routines & recovery', coachHint: 'Stress/anxiety care is noted. Prefer grounding language and recovery check-ins.' },
  { id: 'none', label: 'None of these', detail: 'Train without clinical tags', coachHint: '' },
];

export type MedicationId =
  | 'metformin'
  | 'glp1'
  | 'insulin'
  | 'statin'
  | 'blood_pressure'
  | 'thyroid'
  | 'other'
  | 'none';

export type MedicationDef = {
  id: MedicationId;
  label: string;
  detail: string;
};

export const COMMON_MEDICATIONS: MedicationDef[] = [
  { id: 'metformin', label: 'Metformin', detail: 'Diabetes / insulin resistance' },
  { id: 'glp1', label: 'GLP-1 (e.g. Ozempic class)', detail: 'Appetite & glucose support' },
  { id: 'insulin', label: 'Insulin', detail: 'Never change dosing in-app' },
  { id: 'statin', label: 'Statin', detail: 'Cholesterol' },
  { id: 'blood_pressure', label: 'Blood pressure meds', detail: 'Hypertension' },
  { id: 'thyroid', label: 'Thyroid meds', detail: 'Hormone replacement' },
  { id: 'other', label: 'Something else', detail: 'We’ll keep a simple note' },
  { id: 'none', label: 'None right now', detail: 'Skip meds for this plan' },
];

export type MedicationEntry = {
  id: string;
  name: string;
  /** Optional free-text schedule reminder — not a dosing instruction. */
  note?: string;
};

export function conditionById(id: string): ConditionDef | undefined {
  return CONDITIONS.find((item) => item.id === id);
}

export function medicationById(id: string): MedicationDef | undefined {
  return COMMON_MEDICATIONS.find((item) => item.id === id);
}

export function normalizeConditions(ids: string[]): ConditionId[] {
  const allowed = new Set(CONDITIONS.map((item) => item.id));
  const next = ids.filter((id): id is ConditionId => allowed.has(id as ConditionId));
  if (next.includes('none')) return ['none'];
  return next;
}

export function conditionCoachLines(ids: string[]): string[] {
  return normalizeConditions(ids)
    .map((id) => conditionById(id)?.coachHint)
    .filter((line): line is string => !!line);
}
