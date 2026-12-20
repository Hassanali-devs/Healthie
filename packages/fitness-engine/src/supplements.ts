/**
 * The only supplements the coach may suggest, who each one is for, and who should skip it.
 * Over-the-counter only: the coach never suggests, starts, stops or doses a prescription medicine.
 */

export const SUPPLEMENT_IDS = ['vitamin_d3', 'b12', 'omega3', 'creatine', 'protein', 'multivitamin', 'magnesium'] as const;
export type SupplementId = (typeof SUPPLEMENT_IDS)[number];

export type SupplementDef = {
  id: SupplementId;
  name: string;
  /** The usual amount printed on the label. Shown with "check with your pharmacist or doctor". */
  amount: string;
};

export const SUPPLEMENTS: Record<SupplementId, SupplementDef> = {
  vitamin_d3: { id: 'vitamin_d3', name: 'Vitamin D3', amount: '1,000–2,000 IU a day with a meal' },
  b12: { id: 'b12', name: 'Vitamin B12', amount: 'One tablet a day, as on the label' },
  omega3: { id: 'omega3', name: 'Omega-3 fish oil', amount: 'About 1 g of fish oil a day with a meal' },
  creatine: { id: 'creatine', name: 'Creatine', amount: '3–5 g a day, any time' },
  protein: { id: 'protein', name: 'Protein powder', amount: 'One scoop (20–30 g protein) on days you fall short' },
  multivitamin: { id: 'multivitamin', name: 'Multivitamin', amount: 'One a day with breakfast' },
  magnesium: { id: 'magnesium', name: 'Magnesium', amount: '200–300 mg in the evening' },
};

export const SUPPLEMENT_CAUTION = 'Check with your pharmacist or doctor first, especially alongside any medicines.';

/** Asked once, before the first suggestion. Age and listed medicines come from the profile. */
export const SUPPLEMENT_QUESTIONS = [
  { id: 'pregnant', text: 'Are you pregnant, trying to be, or breastfeeding?' },
  { id: 'kidney', text: 'Have you been told you have kidney problems?' },
  { id: 'liver', text: 'Have you been told you have liver problems?' },
  { id: 'bloodThinners', text: 'Do you take a blood thinner, like warfarin or apixaban?' },
  { id: 'surgerySoon', text: 'Do you have surgery planned in the next few weeks?' },
  { id: 'fishAllergy', text: 'Are you allergic to fish or shellfish?' },
  { id: 'medsListed', text: 'Is every medicine you take listed in your profile?' },
] as const;
export type SupplementQuestion = (typeof SUPPLEMENT_QUESTIONS)[number]['id'];
export type SupplementAnswers = Partial<Record<SupplementQuestion, boolean>>;

export type LabFlag = 'low' | 'normal' | 'high';
export type LabValue = { value: number; unit: string; refLow: number | null; refHigh: number | null; flag: LabFlag | null };
export type LabMarkerId =
  | 'vitamin_d'
  | 'b12'
  | 'ferritin'
  | 'iron'
  | 'hemoglobin'
  | 'hba1c'
  | 'fasting_glucose'
  | 'total_cholesterol'
  | 'ldl'
  | 'hdl'
  | 'triglycerides'
  | 'tsh'
  | 'creatinine'
  | 'egfr'
  | 'alt'
  | 'ast'
  | 'calcium';

export type SupplementInput = {
  ageYears: number | null;
  answers: SupplementAnswers;
  /** Medication ids or names from the profile. */
  medications: string[];
  allergens: string[];
  dietPattern: string;
  goal: string | null;
  /** The latest value of each marker from their reports. */
  labs: Partial<Record<LabMarkerId, LabValue>>;
  /** From their logs. Leave out what isn't known. */
  habits?: {
    littleSun?: boolean;
    rarelyOilyFish?: boolean;
    /** Share of logged days under the protein target, last 2 weeks. */
    proteinShortShare?: number;
    lowCalorieTarget?: boolean;
    poorSleep?: boolean;
    cramps?: boolean;
  };
};

export type SupplementPick = { id: SupplementId; name: string; amount: string; why: string; caution: string };
export type SupplementSkip = { id: SupplementId; reason: string };

export type SupplementAdvice = {
  /** Questions still unanswered. Nothing is suggested until this is empty. */
  ask: SupplementQuestion[];
  picks: SupplementPick[];
  skipped: SupplementSkip[];
  /** Things for their doctor, never for a supplement: low ferritin, out-of-range values. */
  doctor: string[];
};

/** "low" / "high" from the lab's flag, or from its printed range when it didn't flag it. */
export function labFlag(lab: LabValue | undefined): LabFlag | null {
  if (!lab) return null;
  if (lab.flag) return lab.flag;
  if (lab.refLow !== null && lab.value < lab.refLow) return 'low';
  if (lab.refHigh !== null && lab.value > lab.refHigh) return 'high';
  return lab.refLow !== null || lab.refHigh !== null ? 'normal' : null;
}

const VEGGIE = /\b(vegan|vegetarian|plant[- ]based)\b/i;
const FISH = /\b(fish|shellfish|seafood)\b/i;
const DAIRY = /\b(dairy|milk|lactose|whey)\b/i;

function isMetformin(name: string): boolean {
  return /metformin|glucophage/i.test(name);
}

function under18(input: SupplementInput): boolean {
  return input.ageYears !== null && input.ageYears < 18;
}

function kidneyIssue(input: SupplementInput): boolean {
  return input.answers.kidney === true || labFlag(input.labs.egfr) === 'low' || labFlag(input.labs.creatinine) === 'high';
}

/** Why this person should skip it, or null when it's safe to consider. */
export function supplementSkip(id: SupplementId, input: SupplementInput): string | null {
  const pregnant = input.answers.pregnant === true;
  switch (id) {
    case 'vitamin_d3':
      return labFlag(input.labs.calcium) === 'high' ? 'Your calcium reads high, so extra vitamin D isn’t a good idea without your doctor.' : null;
    case 'b12':
      return null;
    case 'omega3':
      if (input.answers.bloodThinners) return 'Fish oil can add to a blood thinner’s effect.';
      if (input.answers.surgerySoon) return 'Fish oil is usually stopped before surgery.';
      if (input.answers.fishAllergy || input.allergens.some((item) => FISH.test(item))) return 'You’re allergic to fish.';
      return null;
    case 'creatine':
      if (under18(input)) return 'Creatine isn’t for under-18s.';
      if (pregnant) return 'Creatine isn’t studied enough in pregnancy or breastfeeding.';
      if (kidneyIssue(input)) return 'Creatine isn’t a good idea with your kidney results.';
      return null;
    case 'protein':
      if (kidneyIssue(input)) return 'Extra protein needs your doctor’s OK with your kidney results.';
      return null;
    case 'multivitamin':
      return null;
    case 'magnesium':
      return kidneyIssue(input) ? 'Magnesium builds up when kidneys are struggling.' : null;
  }
}

/** Why it would help, or null when nothing in their reports or habits points to it. */
function supplementReason(id: SupplementId, input: SupplementInput): string | null {
  const habits = input.habits ?? {};
  const veggie = VEGGIE.test(input.dietPattern);
  switch (id) {
    case 'vitamin_d3': {
      const d = input.labs.vitamin_d;
      if (labFlag(d) === 'low' && d) return `Your report shows vitamin D at ${d.value} ${d.unit}, below the lab’s range.`;
      return habits.littleSun ? 'You don’t get much sun, which is where most vitamin D comes from.' : null;
    }
    case 'b12': {
      const b = input.labs.b12;
      if (labFlag(b) === 'low' && b) return `Your report shows B12 at ${b.value} ${b.unit}, below the lab’s range.`;
      if (input.medications.some(isMetformin)) return 'Metformin can lower B12 over time.';
      return veggie ? 'B12 comes mostly from animal foods, so a plant-based diet often runs short.' : null;
    }
    case 'omega3': {
      if (labFlag(input.labs.triglycerides) === 'high') return 'Your triglycerides read high, and omega-3 helps bring them down.';
      return habits.rarelyOilyFish ? 'You rarely eat oily fish like salmon or sardines.' : null;
    }
    case 'creatine':
      return input.goal === 'strength' || input.goal === 'composition'
        ? 'It’s the best-studied supplement for strength and muscle, alongside your training.'
        : null;
    case 'protein':
      return (habits.proteinShortShare ?? 0) >= 0.5 ? 'You’ve been under your protein target on most days you logged.' : null;
    case 'multivitamin':
      if (habits.lowCalorieTarget) return 'Your calorie target is low, which makes it hard to cover every vitamin from food.';
      return veggie && /vegan/i.test(input.dietPattern) ? 'A strict vegan diet can miss a few vitamins and minerals.' : null;
    case 'magnesium':
      if (habits.poorSleep) return 'Your check-ins show poor sleep, and magnesium can help some people settle.';
      return habits.cramps ? 'You’ve noted cramps, which magnesium sometimes helps.' : null;
  }
}

/** The questions to ask before anything is suggested. */
export function supplementQuestionsLeft(input: SupplementInput): SupplementQuestion[] {
  return SUPPLEMENT_QUESTIONS.map((question) => question.id).filter((id) => input.answers[id] === undefined);
}

const PLAIN: Partial<Record<LabMarkerId, string>> = {
  ferritin: 'iron stores (ferritin)',
  iron: 'iron',
  hemoglobin: 'haemoglobin',
  hba1c: 'HbA1c (average blood sugar)',
  fasting_glucose: 'fasting glucose',
  total_cholesterol: 'total cholesterol',
  ldl: 'LDL cholesterol',
  hdl: 'HDL cholesterol',
  triglycerides: 'triglycerides',
  tsh: 'thyroid (TSH)',
  creatinine: 'creatinine (kidneys)',
  egfr: 'eGFR (kidneys)',
  alt: 'ALT (liver)',
  ast: 'AST (liver)',
  calcium: 'calcium',
  vitamin_d: 'vitamin D',
  b12: 'vitamin B12',
};

export function labName(marker: LabMarkerId): string {
  return PLAIN[marker] ?? marker;
}

/** Out-of-range values to show a doctor. Iron is always theirs to decide, never ours. */
export function doctorNotes(labs: SupplementInput['labs']): string[] {
  const notes: string[] = [];
  const ironLow = labFlag(labs.ferritin) === 'low' || labFlag(labs.iron) === 'low';
  if (ironLow) notes.push('Your iron stores read low. Ask your doctor about iron. Too much iron is harmful, so it’s not one to start on your own.');
  for (const [marker, lab] of Object.entries(labs) as [LabMarkerId, LabValue][]) {
    if (ironLow && (marker === 'ferritin' || marker === 'iron')) continue;
    const flag = labFlag(lab);
    if (flag === 'low' || flag === 'high') notes.push(`Your ${labName(marker)} reads ${flag} (${lab.value} ${lab.unit}). Show this to your doctor.`);
  }
  return notes;
}

/** Health details a report adds to the plan: a high HbA1c or fasting glucose makes the meals carb-aware. */
export function labConditionIds(labs: SupplementInput['labs'], conditionIds: readonly string[]): string[] {
  if (conditionIds.includes('type2_diabetes') || conditionIds.includes('prediabetes')) return [...conditionIds];
  const a1c = labs.hba1c;
  const sugarHigh =
    labFlag(a1c) === 'high' ||
    (!!a1c && a1c.unit.includes('%') && a1c.value >= 5.7) ||
    (!!a1c && /mmol\/mol/i.test(a1c.unit) && a1c.value >= 39) ||
    labFlag(labs.fasting_glucose) === 'high';
  return sugarHigh ? [...conditionIds.filter((id) => id !== 'none'), 'prediabetes'] : [...conditionIds];
}

/** Everything the coach may say about supplements for this person, checked against the fixed list. */
export function supplementAdvice(input: SupplementInput): SupplementAdvice {
  const doctor = doctorNotes(input.labs);
  const ask = supplementQuestionsLeft(input);
  if (ask.length) return { ask, picks: [], skipped: [], doctor };
  const picks: SupplementPick[] = [];
  const skipped: SupplementSkip[] = [];
  for (const id of SUPPLEMENT_IDS) {
    const why = supplementReason(id, input);
    if (!why) continue;
    const skip =
      input.answers.medsListed === false ? 'Add every medicine you take to your profile first, so I can check it against them.' : supplementSkip(id, input);
    if (skip) {
      skipped.push({ id, reason: skip });
      continue;
    }
    if (id === 'protein' && input.allergens.some((item) => DAIRY.test(item))) {
      picks.push({ ...pick(id, why), amount: `${SUPPLEMENTS.protein.amount}. Pick a plant-based one, since you avoid dairy` });
      continue;
    }
    picks.push(pick(id, why));
  }
  return { ask, picks, skipped, doctor };
}

function pick(id: SupplementId, why: string): SupplementPick {
  const def = SUPPLEMENTS[id];
  return { id, name: def.name, amount: def.amount, why, caution: SUPPLEMENT_CAUTION };
}

export type SupplementCheck = { ok: true; pick: SupplementPick } | { ok: false; reason: string };

/** Whether a proposal (from the model or anywhere else) may be shown. Anything off the list is refused. */
export function checkSupplement(id: string, input: SupplementInput): SupplementCheck {
  if (!(SUPPLEMENT_IDS as readonly string[]).includes(id)) return { ok: false, reason: 'That isn’t on the list I can suggest.' };
  const advice = supplementAdvice(input);
  if (advice.ask.length) return { ok: false, reason: 'I need a few answers about your health first.' };
  const skipped = advice.skipped.find((item) => item.id === id);
  if (skipped) return { ok: false, reason: skipped.reason };
  const found = advice.picks.find((item) => item.id === id);
  return found ? { ok: true, pick: found } : { ok: false, reason: 'Nothing in your reports or habits points to it.' };
}

export function isSupplementId(value: unknown): value is SupplementId {
  return typeof value === 'string' && (SUPPLEMENT_IDS as readonly string[]).includes(value);
}

/** Supplements and remedies outside the list. A model that recommends one has its reply held back. */
const OFF_LIST =
  '(?:iron (?:tablets?|pills?|supplements?)|ferrous|zinc|ashwagandha|melatonin|berberine|turmeric|curcumin|biotin|collagen|probiotics?|vitamin (?:a|c|e|k|k2)\\b|folic acid|folate|potassium (?:tablets?|pills?|supplements?)|calcium (?:tablets?|pills?|supplements?)|st\\.? john’?s wort|ginseng|ginkgo|garlic (?:pills?|supplements?)|green tea extract|fat burners?|testosterone boosters?|pre-?workouts?|bcaas?|l-?carnitine|cla\\b|apple cider vinegar (?:pills?|gummies)|keto pills?|detox (?:tea|pills?))';

const RECOMMENDS = new RegExp(
  `\\b(?:try|take|taking|start(?:ing)?|add(?:ing)?|grab|get|use|using|recommend|suggest|worth)\\b[^.!?\\n]{0,30}\\b${OFF_LIST}`,
  'i',
);

const OFF_LIST_REPLY =
  'I only suggest a few well-studied supplements, and only after checking your health details. For anything else, your pharmacist or doctor is the right person to ask.';

/** The safe reply when a model recommended a supplement outside the list, or null when the text is fine. */
export function withoutOffListSupplements(reply: string): string | null {
  return RECOMMENDS.test(reply) ? OFF_LIST_REPLY : null;
}
