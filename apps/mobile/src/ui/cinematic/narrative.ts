import {
  displayWeight,
  estimateAdultEnergy,
  normalizeConditions,
  readinessFromCheckIn,
  roundTo,
  type ConditionId,
  type EnergyEstimate,
  type Equipment,
  type Experience,
  type Goal,
} from '@flex/fitness-engine';
import type { Account, Profile } from '../../data/db';
import { conditionPhotoKey, equipmentPhotoKey, goalPhotoKey, type PhotoKey } from '../photos';

export type Chapter = { id: string; label: string };
/**
 * `title` wraps the mirrored word in *asterisks*; MirrorCopy renders it in lime.
 * `reply` is the story answering the person's latest choice — it redraws whenever its text changes.
 */
export type Copy = { key: string; eyebrow: string; title: string; subtitle?: string; reply?: string };
export type Cta = { label: string; tone: 'commit' | 'skip' };
export type Units = 'metric' | 'imperial';
export type Kit = 'gym' | 'dumbbells' | 'bodyweight' | 'bands';

/** Everything we know about the person so far: saved profile plus unsaved answers on screen. */
export type Story = {
  name?: string;
  /** A first name guessed from the account email, used only until the person gives their own. */
  alias?: string;
  goal?: Goal | null;
  unitSystem?: Units;
  sex?: 'female' | 'male' | null;
  ageYears?: number | null;
  heightCm?: number | null;
  weightKg?: number | null;
  targetWeightKg?: number | null;
  kit?: Kit | null;
  daysPerWeek?: number | null;
  sessionMinutes?: number | null;
  experience?: Experience | null;
  limitationTags?: string[];
  conditionIds?: string[];
  medicationNames?: string[];
  allergens?: string[];
  dietPattern?: string;
};

export const GOAL_LABEL: Record<Goal, string> = {
  strength: 'Strength',
  fitness: 'Fitness',
  composition: 'Shape',
  consistency: 'Feel better',
};

export const KIT_LABEL: Record<Kit, string> = {
  gym: 'Full gym',
  dumbbells: 'Dumbbells',
  bodyweight: 'Bodyweight',
  bands: 'Bands',
};

const GOAL_LINE: Record<Goal, string> = {
  strength: 'Build real power. One focus now — switch anytime and your plan follows.',
  fitness: 'Stamina and energy. One focus now — switch anytime and your plan follows.',
  composition: 'Lean and balanced, measured against you. No ideal body type.',
  consistency: 'Mobility and momentum. Rest days count as part of the plan.',
};

const GOAL_CTA: Record<Goal, string> = {
  strength: 'Train for strength',
  fitness: 'Train for fitness',
  composition: 'Train for shape',
  consistency: 'Train to feel better',
};

const KIT_LINE: Record<Kit, string> = {
  gym: 'Barbells, machines and free weights — all in play.',
  dumbbells: 'Home or hotel-friendly. Every session works with a pair.',
  bodyweight: 'No gear needed. The floor is your gym.',
  bands: 'Light resistance that travels anywhere.',
};

const DAYS_LINE: Record<number, string> = {
  2: 'Two days — a steady start. Rest days stay in the week.',
  3: 'Three days — a classic rhythm with recovery built in.',
  4: 'Four days — solid volume, rest days kept.',
  5: 'Five days — a big week. Two rest days stay locked in.',
  6: 'Six days — ambitious. One rest day stays locked in.',
};

const EXPERIENCE_LINE: Record<Experience, string> = {
  beginner: 'Foundations first — beginner-friendly movements only.',
  intermediate: 'The full movement library opens up.',
  advanced: 'Plans use intermediate structure for now — the progression is yours to push.',
};

const GUARDRAIL_PHRASE: Record<string, string> = {
  knee: 'deep knee bending',
  back: 'loaded hinging',
  shoulder: 'overhead pressing',
  wrist: 'loaded wrist work',
};

const GUARDRAIL_PART: Record<string, string> = {
  knee: 'knees',
  back: 'lower back',
  shoulder: 'shoulders',
  wrist: 'wrists',
};

const GOAL_NOUN: Record<Goal, string> = {
  strength: 'strength',
  fitness: 'fitness',
  composition: 'shape',
  consistency: 'feeling better',
};

/** How a condition reads mid-sentence. */
const CONDITION_SHORT: Record<Exclude<ConditionId, 'none'>, string> = {
  type2_diabetes: 'type 2 diabetes',
  prediabetes: 'prediabetes',
  obesity: 'weight care',
  hypertension: 'blood pressure',
  high_cholesterol: 'cholesterol',
  pcos: 'PCOS',
  hypothyroid: 'thyroid care',
  asthma: 'asthma',
  anxiety: 'stress',
};

/** The coach's lean for each condition, drawn from its coach hint — lifestyle framing, never treatment. */
const CONDITION_LEAN: Record<Exclude<ConditionId, 'none'>, string> = {
  type2_diabetes: 'carb-aware meals and steady pacing',
  prediabetes: 'balanced plates and moving after meals',
  obesity: 'sustainable progress, never crash plans',
  hypertension: 'sensible intensity and never pushing through dizziness',
  high_cholesterol: 'fiber-rich, heart-forward plates',
  pcos: 'consistency and protein over perfection',
  hypothyroid: 'respecting low-energy days, without guilt',
  asthma: 'longer warm-ups and breathing-aware sessions',
  anxiety: 'calm routines and recovery check-ins',
};

const CONDITION_FOCUS: Record<Exclude<ConditionId, 'none'>, string> = {
  type2_diabetes: 'carb-aware meals',
  prediabetes: 'balanced plates',
  obesity: 'a sustainable pace',
  hypertension: 'sensible intensity',
  high_cholesterol: 'heart-forward plates',
  pcos: 'steady consistency',
  hypothyroid: 'energy-aware days',
  asthma: 'longer warm-ups',
  anxiety: 'calm recovery',
};

/** What each plate still shows, so a food someone avoids never appears behind them. */
const PLATE_ALLERGENS: Partial<Record<PhotoKey, string[]>> = {
  salmon: ['fish'],
  chicken: ['eggs'],
  protein_meal: ['eggs'],
  breakfast: ['eggs', 'gluten', 'dairy', 'nuts'],
  oats: ['eggs', 'gluten', 'dairy', 'nuts'],
  meal_bowl: ['eggs', 'gluten', 'dairy', 'nuts'],
  salad_hd: [],
  smoothie: ['dairy', 'nuts'],
};

const commit = (label: string): Cta => ({ label, tone: 'commit' });
const skip = (label: string): Cta => ({ label, tone: 'skip' });

export function firstName(name?: string | null): string {
  const first = (name ?? '').trim().split(/\s+/)[0] ?? '';
  return first.replace(/\*/g, '').slice(0, 18);
}

/** "sam.rivera42@…" → "Sam". Empty when the handle doesn't look like a name, so copy never greets "Info" or "J92". */
export function emailHandle(email?: string | null): string {
  const local = (email ?? '').trim().split('@')[0] ?? '';
  const first = local.split(/[._+-]+/)[0]?.replace(/\d+$/, '') ?? '';
  if (!/^[a-zA-Z]{2,14}$/.test(first)) return '';
  if (['info', 'hello', 'contact', 'admin', 'mail', 'test', 'user', 'me', 'hi', 'team', 'support', 'office', 'noreply'].includes(first.toLowerCase())) return '';
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

/** What the story calls the person right now: their own first name, else the email guess. */
export function callName(story: Pick<Story, 'name' | 'alias'>): string {
  return firstName(story.name) || story.alias || '';
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function realConditions(story: Story): Exclude<ConditionId, 'none'>[] {
  return normalizeConditions(story.conditionIds ?? []).filter((id): id is Exclude<ConditionId, 'none'> => id !== 'none');
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The opening's slug line — the day and light this person's story begins in. */
export function sceneHeading(now: Date): string {
  const hour = now.getHours();
  const light = hour >= 5 && hour < 12 ? 'morning' : hour < 17 && hour >= 12 ? 'afternoon' : hour >= 17 && hour < 21 ? 'evening' : 'night';
  return `Prologue · ${WEEKDAYS[now.getDay()]} ${light}`;
}

export function kitFromEquipment(equipment: Equipment[]): Kit {
  if (equipment.includes('barbell') || equipment.includes('machines')) return 'gym';
  if (equipment.includes('dumbbells')) return 'dumbbells';
  if (equipment.includes('bands')) return 'bands';
  return 'bodyweight';
}

export function storyOf(profile: Profile | null | undefined, account?: Pick<Account, 'email'> | null): Story {
  const alias = emailHandle(account?.email) || undefined;
  if (!profile) return { alias };
  return {
    name: profile.displayName,
    alias,
    goal: profile.goal,
    unitSystem: profile.unitSystem,
    sex: profile.sex,
    ageYears: profile.ageYears,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    targetWeightKg: profile.targetWeightKg,
    kit: profile.daysPerWeek ? kitFromEquipment(profile.equipment) : null,
    daysPerWeek: profile.daysPerWeek,
    sessionMinutes: profile.sessionMinutes,
    experience: profile.experience,
    limitationTags: profile.limitationTags,
    conditionIds: profile.conditionIds,
    medicationNames: profile.medications.map((item) => item.name),
    allergens: profile.allergens,
    dietPattern: profile.dietPattern,
  };
}

/** The plan's optional energy estimate; `null` until sex, age, height and weight are all known. */
export function energyEstimate(profile: Profile | null | undefined): EnergyEstimate | null {
  if (!profile?.sex || !profile.ageYears || !profile.heightCm || !profile.weightKg) return null;
  return estimateAdultEnergy({
    sex: profile.sex,
    ageYears: profile.ageYears,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    activityFactor: 1.4,
    goal: profile.goal ?? 'fitness',
    targetWeightKg: profile.targetWeightKg,
  });
}

function weightDeltaLine(story: Story, unit: Units): string | undefined {
  if (!story.weightKg || !story.targetWeightKg) return undefined;
  const delta = roundTo(story.targetWeightKg - story.weightKg, 1);
  if (Math.abs(delta) < 0.5) return 'Same as today — maintain.';
  const shown = displayWeight(Math.abs(delta), unit);
  const unitLabel = unit === 'imperial' ? 'lb' : 'kg';
  return delta < 0 ? `${shown} ${unitLabel} to lose from today.` : `${shown} ${unitLabel} to gain from today.`;
}

export function formatInches(total: number): string {
  return `${Math.floor(total / 12)}′${total % 12}″`;
}

export function formatHeight(cm: number, unit: Units): string {
  return unit === 'metric' ? `${Math.round(cm)} cm` : formatInches(Math.round(cm / 2.54));
}

export function formatWeight(kg: number, unit: Units): string {
  return `${displayWeight(kg, unit)} ${unit === 'imperial' ? 'lb' : 'kg'}`;
}

export function formatClock(minutes: number): string {
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function parseClock(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function listOf(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function hoursLabel(minutes: number): string {
  const hours = Math.round((minutes / 60) * 2) / 2;
  return `${hours} hour${hours === 1 ? '' : 's'}`;
}

/** A plate that never shows a food the person asked to avoid. */
export function platePhoto(goal: Goal | null | undefined, avoid: string[] = []): PhotoKey {
  const order: PhotoKey[] =
    goal === 'fitness'
      ? ['smoothie', 'breakfast', 'salad_hd', 'salmon']
      : goal === 'strength'
        ? ['protein_meal', 'chicken', 'meal_bowl', 'salmon']
        : ['salmon', 'salad_hd', 'breakfast', 'chicken'];
  const blocked = new Set(avoid);
  return order.find((key) => (PLATE_ALLERGENS[key] ?? []).every((item) => !blocked.has(item))) ?? 'salad_hd';
}

export const INTAKE_CHAPTERS: Chapter[] = [
  { id: 'health', label: 'Health' },
  { id: 'you', label: 'You' },
  { id: 'body', label: 'Body' },
  { id: 'train', label: 'Train' },
  { id: 'guardrails', label: 'Guardrails' },
  { id: 'fuel', label: 'Fuel' },
  { id: 'launch', label: 'Launch' },
];

/** The signed-out title card: a prologue with the intake's chapters still unlit ahead of it. */
export const opening = {
  chapters: [{ id: 'prologue', label: 'Prologue' }, ...INTAKE_CHAPTERS] as Chapter[],
  /** Distinct HD leads, one per path the story can take: strength, stamina, power, calm. */
  scenes: ['welcome_f', 'outdoor_run', 'hiit_hd', 'mobility_yoga'] as const,
  /** Each `\n` is its own line in the title reveal. */
  title: 'Train with\n*intention*.',
  subtitle: 'Seven short chapters. One coach for training, fuel, health and recovery — written around your real life.',
  cta: commit('Begin your story'),
};

export type AuthBeat = 'email' | 'password' | 'gates' | 'verify';
export type AuthMode = 'join' | 'return';

export type AuthStory = {
  email?: string;
  passwordLength?: number;
  /** The password already meets every rule, not just the length. */
  passwordOk?: boolean;
  adult?: boolean;
  consent?: boolean;
  codeLength?: number;
};

/** Signed-out join / return stages — the prologue that hands over to the intake's chapters. */
export const auth = {
  chapters: [
    { id: 'join', label: 'Join' },
    { id: 'verify', label: 'Verify' },
    ...INTAKE_CHAPTERS,
  ] as Chapter[],

  position(beat: AuthBeat): { chapter: number; step: { index: number; count: number } } {
    if (beat === 'verify') return { chapter: 1, step: { index: 0, count: 1 } };
    const order: AuthBeat[] = ['email', 'password', 'gates'];
    return { chapter: 0, step: { index: Math.max(0, order.indexOf(beat)), count: order.length } };
  },

  backdrop(mode: AuthMode, beat: AuthBeat): PhotoKey {
    if (beat === 'verify') return 'coach_hd';
    if (mode === 'return') return beat === 'password' ? 'return_password' : 'avatar_hd';
    if (beat === 'email') return 'form_coach';
    if (beat === 'password') return 'deadlift';
    return 'join_gates';
  },

  copy(mode: AuthMode, beat: AuthBeat, story: AuthStory): Copy {
    const handle = emailHandle(story.email);
    if (beat === 'verify') {
      return {
        key: 'verify',
        eyebrow: 'Prologue · Verify',
        title: handle ? `One last check, *${handle}*.` : 'One last *check*.',
        subtitle: 'Enter the 6-digit code.',
        reply: (story.codeLength ?? 0) === 6 ? 'Six digits in. Your story starts on the next screen.' : undefined,
      };
    }
    if (mode === 'return') {
      if (beat === 'email') {
        return {
          key: 'return-email',
          eyebrow: 'Welcome back',
          title: 'Pick up where you *left off*.',
        };
      }
      return {
        key: `return-password-${handle || 'x'}`,
        eyebrow: handle ? `Hi again, ${handle}` : 'Sign in',
        title: handle ? `Enter your *password*, ${handle}.` : 'Enter your *password*.',
      };
    }
    if (beat === 'email') {
      return {
        key: 'join-email',
        eyebrow: 'Prologue · Join',
        title: 'Your story starts with an *email*.',
        // Past the "@" the handle stops changing, so the greeting doesn't redraw on every keystroke.
        reply: handle && story.email?.includes('@') ? `Hi, ${handle}. We’ll take it from here.` : undefined,
      };
    }
    if (beat === 'password') {
      return {
        key: `join-password-${handle || 'x'}`,
        eyebrow: handle ? `Prologue · Nice, ${handle}` : 'Prologue · Secure it',
        title: handle ? `Lock it in, *${handle}*.` : 'Lock it *in*.',
        subtitle: 'At least 8 characters, with a letter and a number.',
        reply: story.passwordOk ? 'That works.' : undefined,
      };
    }
    return {
      key: 'join-gates',
      eyebrow: 'Prologue · Almost in',
      title: handle ? `Ready, *${handle}*?` : 'Two *checks* to join.',
      subtitle: 'Confirm you’re 18+ and agree to terms.',
      reply: story.adult && story.consent ? 'That’s everything. Chapter one is next.' : undefined,
    };
  },

  echo(mode: AuthMode, beat: AuthBeat, story: AuthStory): string[] {
    const handle = emailHandle(story.email);
    const bits: string[] = [];
    if (handle && beat !== 'email') bits.push(handle);
    if (mode === 'join' && beat === 'gates') {
      if (story.adult) bits.push('18+');
      if (story.consent) bits.push('Consent');
    }
    return bits;
  },

  cta(mode: AuthMode, beat: AuthBeat, story: AuthStory): Cta {
    if (beat === 'verify') return (story.codeLength ?? 0) === 6 ? commit('Verify & begin') : skip('Enter the 6-digit code');
    if (mode === 'return') {
      if (beat === 'email') return story.email?.trim() ? commit('Continue') : skip('Enter email');
      return story.passwordLength ? commit('Sign in') : skip('Enter password');
    }
    if (beat === 'email') return story.email?.trim() ? commit('Continue') : skip('Enter email');
    if (beat === 'password') return (story.passwordLength ?? 0) >= 8 ? commit('Continue') : skip('Set a password');
    if (story.adult && story.consent) return commit('Create account');
    return skip('Confirm to join');
  },
};

export type IntakeBeat =
  | 'sex'
  | 'conditions'
  | 'medications'
  | 'goal'
  | 'name'
  | 'units'
  | 'age'
  | 'height'
  | 'weight'
  | 'targetWeight'
  | 'equipment'
  | 'days'
  | 'minutes'
  | 'experience'
  | 'guardrails'
  | 'allergens'
  | 'pattern'
  | 'connections'
  | 'week'
  | 'energy';

const INTAKE_FLOW: [IntakeBeat, number][] = [
  ['sex', 0],
  ['conditions', 0],
  ['medications', 0],
  ['goal', 1],
  ['name', 1],
  ['units', 2],
  ['age', 2],
  ['height', 2],
  ['weight', 2],
  ['targetWeight', 2],
  ['equipment', 3],
  ['days', 3],
  ['minutes', 3],
  ['experience', 3],
  ['guardrails', 4],
  ['allergens', 5],
  ['pattern', 5],
  ['connections', 6],
  ['week', 6],
  ['energy', 6],
];

/** Body chapter beats after the shared name/units/age/height/weight — goal-specific. */
export function bodyBeatsForGoal(goal: Goal | null | undefined): IntakeBeat[] {
  const base: IntakeBeat[] = ['name', 'units', 'age', 'height', 'weight'];
  if (goal === 'consistency' || !goal) return base;
  return [...base, 'targetWeight'];
}

function chapterOf(beat: IntakeBeat): number {
  return INTAKE_FLOW.find(([item]) => item === beat)?.[1] ?? 0;
}

/** "blood pressure", "type 2 diabetes and stress", "3 health notes". */
function conditionPhrase(ids: Exclude<ConditionId, 'none'>[]): string {
  if (ids.length > 2) return `${ids.length} health notes`;
  return listOf(ids.map((id) => CONDITION_SHORT[id]));
}

function conditionsReply(story: Story): string | undefined {
  const ids = realConditions(story);
  if ((story.conditionIds ?? []).includes('none')) return 'A clean slate — no health notes. You can add one anytime.';
  const [first, second] = ids;
  if (!first) return undefined;
  if (!second) return `${capitalize(CONDITION_SHORT[first])} noted — your coach leans toward ${CONDITION_LEAN[first]}.`;
  if (ids.length === 2) return `${capitalize(CONDITION_SHORT[first])} and ${CONDITION_SHORT[second]} noted — your coach leans toward ${CONDITION_FOCUS[first]} and ${CONDITION_FOCUS[second]}.`;
  const latest = ids[ids.length - 1]!;
  const lead = `${capitalize(CONDITION_SHORT[latest])} added — ${CONDITION_FOCUS[latest]}`;
  if (ids.length === 3) return `${lead}, balanced with ${listOf(ids.slice(0, 2).map((id) => CONDITION_SHORT[id]))}.`;
  return `${lead}, balanced across all ${ids.length} notes.`;
}

/** The person's own words for what they'd like to protect, e.g. "knees and lower back". */
function guardrailParts(tags: string[]): string {
  return listOf(tags.map((tag) => GUARDRAIL_PART[tag]).filter((part): part is string => !!part));
}

const ECHO: { owners: IntakeBeat[]; fact: (story: Story) => string | null }[] = [
  {
    owners: ['conditions'],
    fact: (story) => {
      const ids = realConditions(story);
      if (!ids.length) return null;
      return ids.length === 1 ? capitalize(CONDITION_SHORT[ids[0]!]) : `${ids.length} health notes`;
    },
  },
  {
    owners: ['medications'],
    fact: (story) => {
      const names = story.medicationNames ?? [];
      if (!names.length) return null;
      return names.length === 1 ? names[0]! : `${names.length} meds`;
    },
  },
  { owners: ['goal'], fact: (story) => (story.goal ? GOAL_LABEL[story.goal] : null) },
  {
    owners: ['weight', 'targetWeight'],
    fact: (story) => {
      if (!story.weightKg) return null;
      const unit = story.unitSystem ?? 'metric';
      const now = `${displayWeight(story.weightKg, unit)} ${unit === 'imperial' ? 'lb' : 'kg'}`;
      if (!story.targetWeightKg || Math.abs(story.targetWeightKg - story.weightKg) < 0.5) return now;
      const aim = `${displayWeight(story.targetWeightKg, unit)} ${unit === 'imperial' ? 'lb' : 'kg'}`;
      return `${now} → ${aim}`;
    },
  },
  { owners: ['equipment'], fact: (story) => (story.kit ? KIT_LABEL[story.kit] : null) },
  { owners: ['days', 'minutes'], fact: (story) => (story.daysPerWeek && story.sessionMinutes ? `${story.daysPerWeek}×${story.sessionMinutes} min` : null) },
  {
    owners: ['guardrails'],
    fact: (story) => {
      const parts = guardrailParts(story.limitationTags ?? []);
      return parts && (story.limitationTags?.length ?? 0) <= 2 ? `Easy on ${parts}` : story.limitationTags?.length ? `${story.limitationTags.length} guardrails` : null;
    },
  },
  {
    owners: ['allergens'],
    fact: (story) => {
      const avoid = story.allergens ?? [];
      return avoid.length === 1 ? `No ${avoid[0]}` : avoid.length > 1 ? `${avoid.length} allergens off` : null;
    },
  },
];

export const intake = {
  chapters: INTAKE_CHAPTERS,

  position(beat: IntakeBeat, omit: IntakeBeat[] = []): { chapter: number; step: { index: number; count: number } } {
    const chapter = chapterOf(beat);
    const siblings = INTAKE_FLOW.filter(([item, owner]) => owner === chapter && !omit.includes(item)).map(([item]) => item);
    return { chapter, step: { index: Math.max(0, siblings.indexOf(beat)), count: siblings.length } };
  },

  copy(beat: IntakeBeat, story: Story): Copy {
    const name = firstName(story.name);
    const call = callName(story);
    const chapter = chapterOf(beat);
    const eyebrow = `Chapter ${String(chapter + 1).padStart(2, '0')} · ${INTAKE_CHAPTERS[chapter]?.label ?? ''}`;
    const unit = story.unitSystem ?? 'metric';
    const conditions = realConditions(story);
    switch (beat) {
      case 'sex':
        return {
          key: 'sex',
          eyebrow,
          title: story.sex
            ? `${call ? `${call}, you` : 'You'} train as *${story.sex === 'female' ? 'female' : 'male'}*.`
            : `${call ? `${call}, pick` : 'Pick'} your *side*.`,
          subtitle: story.sex ? 'Change it anytime.' : 'Tap a side.',
        };
      case 'conditions': {
        const ids = (story.conditionIds ?? []).filter((id) => id !== 'none');
        return {
          key: 'conditions',
          eyebrow,
          title: call ? `${call}, what’s on your *health* map?` : 'What’s on your *health* map?',
          subtitle: ids.length ? `${ids.length} selected.` : 'Tap what applies — or none.',
          reply: conditionsReply(story),
        };
      }
      case 'medications': {
        const names = story.medicationNames ?? [];
        return {
          key: 'medications',
          eyebrow,
          title: call ? `Any *medications*, ${call}?` : 'Any *medications* we should know?',
          subtitle: conditions.length ? `You noted ${conditionPhrase(conditions)}. Optional.` : 'Optional.',
          reply: names.length ? `${listOf(names)} noted.` : undefined,
        };
      }
      case 'goal':
        return {
          key: 'goal',
          eyebrow,
          title: call ? `${call}, what’s the *focus*?` : 'What are you *training* for?',
          subtitle: story.goal ? GOAL_LINE[story.goal] : 'One focus now. Switch anytime — your plan follows you.',
          reply: story.goal && conditions.length ? `${GOAL_LABEL[story.goal]} it is — with ${conditionPhrase(conditions)} in mind.` : undefined,
        };
      case 'name':
        return name
          ? {
              key: 'name.greet',
              eyebrow,
              title: `Nice to meet you, *${name}*.`,
              subtitle: story.goal ? `${GOAL_LABEL[story.goal]} is the focus.` : undefined,
            }
          : {
              key: 'name.ask',
              eyebrow,
              title: 'First — what should we *call* you?',
              subtitle: story.alias ? `${story.alias}, from your email — or type anything you like.` : 'A first name is plenty. Or skip it.',
            };
      case 'units':
        return { key: 'units', eyebrow, title: call ? `How do you *measure*, ${call}?` : 'How do you *measure*?', subtitle: 'Metric or imperial.' };
      case 'age':
        return {
          key: 'age',
          eyebrow,
          title: call ? `How old are you, *${call}*?` : 'How *old* are you?',
          subtitle: story.ageYears ? undefined : 'Optional — 18 or older.',
        };
      case 'height':
        return {
          key: 'height',
          eyebrow,
          title: call ? `How *tall* are you, ${call}?` : 'How *tall* are you?',
          subtitle: unit === 'metric' ? 'In centimeters. Optional.' : 'In feet and inches. Optional.',
        };
      case 'weight': {
        const needsWeight = story.goal === 'composition' || story.goal === 'strength' || story.goal === 'fitness';
        return {
          key: 'weight',
          eyebrow,
          title: call ? `${call}, what’s your *weight* today?` : 'What’s your *weight* today?',
          subtitle: needsWeight
            ? story.goal === 'composition'
              ? 'We need this to set how much you want to lose.'
              : 'Used to set your target and fuel numbers.'
            : 'Optional — Feel better doesn’t chase a scale goal.',
        };
      }
      case 'targetWeight': {
        const delta = weightDeltaLine(story, unit);
        const goal = story.goal;
        const title =
          goal === 'composition'
            ? call
              ? `${call}, where do you want to *land*?`
              : 'Where do you want to *land*?'
            : goal === 'strength'
              ? call
                ? `${call}, any *scale* goal?`
                : 'Any *scale* goal?'
              : call
                ? `${call}, a *weight* target?`
                : 'A *weight* target?';
        const subtitle =
          goal === 'composition'
            ? delta ?? (unit === 'metric' ? 'Your goal weight in kilograms.' : 'Your goal weight in pounds.')
            : goal === 'strength'
              ? delta ?? 'Maintain, or set a higher target. Skip to keep today\'s weight.'
              : delta ?? 'Maintain, lean out, or build. Skip to keep today\'s weight.';
        return { key: 'targetWeight', eyebrow, title, subtitle, reply: delta };
      }
      case 'equipment':
        return {
          key: 'equipment',
          eyebrow,
          title: call ? `What’s your *setup*, ${call}?` : 'What do you train *with*?',
          subtitle: KIT_LINE[story.kit ?? 'dumbbells'],
          reply: story.kit && story.goal ? `${KIT_LABEL[story.kit]} for ${GOAL_NOUN[story.goal]} — every session is built from what’s here.` : undefined,
        };
      case 'days':
        return {
          key: 'days',
          eyebrow,
          title: 'How many *days* a week?',
          subtitle: DAYS_LINE[story.daysPerWeek ?? 4] ?? 'Rest days stay in the week.',
          reply: story.daysPerWeek && story.goal ? `${story.daysPerWeek} days of ${GOAL_NOUN[story.goal]}${story.kit ? ` with ${KIT_LABEL[story.kit].toLowerCase()}` : ''}.` : undefined,
        };
      case 'minutes': {
        const days = story.daysPerWeek;
        const minutes = story.sessionMinutes;
        return {
          key: 'minutes',
          eyebrow,
          title: 'How long is a *session*?',
          subtitle: days && minutes ? `${days} × ${minutes} min — about ${hoursLabel(days * minutes)} a week.` : 'Pick what fits a normal day, not your best one.',
        };
      }
      case 'experience':
        return {
          key: 'experience',
          eyebrow,
          title: story.goal === 'strength' ? 'How long have you been *lifting*?' : 'How long have you been *training*?',
          subtitle: EXPERIENCE_LINE[story.experience ?? 'beginner'],
        };
      case 'guardrails': {
        const tags = story.limitationTags ?? [];
        const phrases = tags.map((tag) => GUARDRAIL_PHRASE[tag]).filter((phrase): phrase is string => !!phrase);
        return {
          key: 'guardrails',
          eyebrow,
          title: call ? `Anything to *work around*, ${call}?` : 'Anything to *work around*?',
          subtitle: 'Tap any that apply.',
          reply: phrases.length ? `Got it — we’ll leave out ${listOf(phrases)}.` : tags.length ? `Got it — ${tags.length} movement patterns left out.` : undefined,
        };
      }
      case 'allergens': {
        const avoid = story.allergens ?? [];
        return {
          key: 'allergens',
          eyebrow,
          title: call ? `What’s off the *menu*, ${call}?` : 'What’s off the *menu*?',
          subtitle: 'We’ll filter these from suggested recipes.',
          reply: avoid.length ? `Filtering ${listOf(avoid)}.` : undefined,
        };
      }
      case 'pattern': {
        const pattern = story.dietPattern?.trim();
        return {
          key: 'pattern',
          eyebrow,
          title: 'Any eating *pattern*?',
          subtitle: pattern ? `“${pattern}”.` : 'Halal, vegetarian, no preference — optional.',
        };
      }
      case 'connections':
        return {
          key: 'connections',
          eyebrow,
          title: call ? `Connect a *device*, ${call}?` : 'Connect a *device*?',
          subtitle: 'Optional — you can skip this.',
        };
      case 'week': {
        const bits = [
          story.daysPerWeek ? `${story.daysPerWeek} sessions` : null,
          story.sessionMinutes ? `${story.sessionMinutes} min` : null,
          story.kit ? KIT_LABEL[story.kit].toLowerCase() : null,
        ].filter((item): item is string => item !== null);
        const parts = guardrailParts(story.limitationTags ?? []);
        return {
          key: 'week',
          eyebrow,
          title: call ? `${call}, here’s your *week*.` : 'Here’s your *week*.',
          subtitle: bits.length ? `${bits.join(' · ')}.` : undefined,
          reply: story.goal ? `Built for ${GOAL_NOUN[story.goal]}${parts ? `, easy on your ${parts}` : ''}${story.kit ? `, with ${KIT_LABEL[story.kit].toLowerCase()}` : ''}.` : undefined,
        };
      }
      case 'energy':
        return {
          key: 'energy',
          eyebrow,
          title: call ? `Want a *fuel* estimate, ${call}?` : 'Want a *fuel* estimate?',
          subtitle: 'Optional — save it only if you want it.',
        };
    }
  },

  backdrop(beat: IntakeBeat, story: Story): PhotoKey {
    switch (beat) {
      case 'sex':
        return story.sex === 'male' ? 'strength_bar' : 'welcome_f';
      case 'conditions': {
        // The frame follows the latest pick, so the map visibly takes on this person's story.
        const latest = (story.conditionIds ?? [])[(story.conditionIds?.length ?? 0) - 1];
        return (latest && conditionPhotoKey(latest)) || 'avatar_hd';
      }
      case 'medications':
        return 'breakfast';
      case 'name':
        return 'form_coach';
      case 'units':
        return 'watch';
      case 'age':
        return 'woman_lift';
      case 'height':
        return story.sex === 'male' ? 'strength_bar' : 'join_gates';
      case 'weight':
      case 'targetWeight':
        return 'press';
      case 'equipment':
        return equipmentPhotoKey(story.kit ?? 'dumbbells');
      case 'days':
        return 'outdoor_run';
      case 'minutes':
        return 'hiit_hd';
      case 'experience':
        return story.experience === 'advanced' ? 'deadlift' : story.experience === 'intermediate' ? 'strength_bar' : 'coach_hd';
      case 'guardrails':
        return 'yoga_mat';
      case 'allergens':
        return 'meal_scan';
      case 'pattern':
      case 'energy':
        return platePhoto(story.goal, story.allergens);
      case 'connections':
        return 'watch';
      case 'week':
      case 'goal':
        return goalPhotoKey(story.goal ?? 'strength');
    }
  },

  cta(beat: IntakeBeat, story: Story, last = false): Cta {
    switch (beat) {
      case 'sex':
        return story.sex ? commit(`Continue as ${story.sex === 'female' ? 'female' : 'male'}`) : skip('Choose a side');
      case 'conditions': {
        const ids = story.conditionIds ?? [];
        if (!ids.length) return skip('Select at least one');
        if (ids.includes('none')) return skip('No conditions');
        return commit(ids.length === 1 ? 'Save this condition' : `Save ${ids.length} conditions`);
      }
      case 'medications': {
        const names = story.medicationNames ?? [];
        return names.length ? commit(names.length === 1 ? 'Save this medication' : `Save ${names.length} medications`) : skip('No medications');
      }
      case 'goal':
        return commit(story.goal ? GOAL_CTA[story.goal] : 'Continue');
      case 'name':
        return firstName(story.name) ? commit('That’s me') : skip('Skip for now');
      case 'units':
        return commit(story.unitSystem === 'imperial' ? 'Imperial it is' : 'Metric it is');
      case 'age':
        return story.ageYears ? commit('That’s my age') : skip('Skip for now');
      case 'height':
        return story.heightCm ? commit('That’s my height') : skip('Skip for now');
      case 'weight':
        return story.weightKg
          ? commit('That’s my weight')
          : story.goal === 'composition' || story.goal === 'strength' || story.goal === 'fitness'
            ? skip('Add your weight to continue')
            : skip('Skip for now');
      case 'targetWeight': {
        if (story.goal === 'composition') {
          return story.targetWeightKg ? commit('That’s my goal') : skip('Set a goal weight');
        }
        return story.targetWeightKg ? commit('Lock that target') : skip('Keep my current weight');
      }
      case 'equipment':
        return commit('That’s my setup');
      case 'days':
        return commit(story.daysPerWeek ? `${story.daysPerWeek} days a week` : 'Continue');
      case 'minutes':
        return commit('Lock it in');
      case 'experience':
        return commit('That’s my level');
      case 'guardrails':
        return story.limitationTags?.length ? commit('Train around these') : skip('Nothing to avoid');
      case 'allergens':
        return story.allergens?.length ? commit('Filter these out') : skip('No allergens');
      case 'pattern':
        return story.dietPattern?.trim() ? commit('That’s how I eat') : skip('Skip for now');
      case 'connections':
        return commit('Continue without connections');
      case 'week':
        return commit(last ? 'Start my week' : 'Looks right');
      case 'energy':
        return commit('Start my week');
    }
  },

  /** "So far": the person's name, then the three most recent facts they've given — newest last. */
  echo(beat: IntakeBeat, story: Story): string[] {
    const name = beat === 'name' ? '' : firstName(story.name);
    const facts = ECHO.filter((item) => !item.owners.includes(beat))
      .map((item) => item.fact(story))
      .filter((fact): fact is string => !!fact)
      .slice(-3);
    return name ? [name, ...facts] : facts;
  },
};

export const CHECK_IN_CHAPTERS: Chapter[] = [
  { id: 'energy', label: 'Energy' },
  { id: 'soreness', label: 'Soreness' },
  { id: 'stress', label: 'Stress' },
  { id: 'note', label: 'Note' },
];

export type CheckInBeat = 'energy' | 'soreness' | 'stress' | 'note';
export type CheckInDraft = { name?: string; energy: number; soreness: number; stress: number; note: string };

export const CHECK_IN_WORDS: Record<'energy' | 'soreness' | 'stress', string[]> = {
  energy: ['Running on empty', 'Low battery', 'Steady', 'Good to go', 'Fully charged'],
  soreness: ['Fresh', 'A little stiff', 'Noticeably sore', 'Very sore', 'Everything aches'],
  stress: ['Calm', 'Mostly calm', 'Some pressure', 'Stretched thin', 'Overloaded'],
};

function checkInWord(scale: keyof typeof CHECK_IN_WORDS, value: number): string {
  return CHECK_IN_WORDS[scale][Math.min(5, Math.max(1, value)) - 1] ?? '';
}

export const checkIn = {
  chapters: CHECK_IN_CHAPTERS,

  copy(beat: CheckInBeat, draft: CheckInDraft): Copy {
    const name = firstName(draft.name);
    const eyebrow = 'Today’s check-in';
    switch (beat) {
      case 'energy':
        return { key: 'energy', eyebrow, title: name ? `How’s your *energy*, ${name}?` : 'How’s your *energy*?', subtitle: `${checkInWord('energy', draft.energy)}. 1 is low, 5 is high.` };
      case 'soreness':
        return { key: 'soreness', eyebrow, title: 'How *sore* are you?', subtitle: `${checkInWord('soreness', draft.soreness)}. 1 is fresh, 5 is very sore.` };
      case 'stress':
        return { key: 'stress', eyebrow, title: 'And your *stress*?', subtitle: `${checkInWord('stress', draft.stress)}. 1 is calm, 5 is overloaded.` };
      case 'note': {
        const readiness = readinessFromCheckIn({ energy: draft.energy, soreness: draft.soreness, stress: draft.stress });
        return { key: 'note', eyebrow, title: 'Anything *worth noting*?', subtitle: `Reads as: ${readiness.label.toLowerCase()}.` };
      }
    }
  },

  backdrop(beat: CheckInBeat, draft: CheckInDraft): PhotoKey {
    if (beat === 'energy') return draft.energy >= 4 ? 'outdoor_run' : draft.energy === 3 ? 'yoga_mat' : 'night_rest';
    if (beat === 'soreness') return draft.soreness >= 3 ? 'mobility_yoga' : 'squat';
    if (beat === 'stress') return draft.stress >= 4 ? 'night_rest' : draft.stress === 3 ? 'yoga_mat' : 'outdoor_run';
    return 'sleep';
  },

  cta(beat: CheckInBeat): Cta {
    if (beat === 'energy') return commit('That’s my energy');
    if (beat === 'soreness') return commit('That’s how my body feels');
    if (beat === 'stress') return commit('Almost done');
    return commit('Save check-in');
  },
};

export const TARGET_CHAPTERS: Chapter[] = [
  { id: 'kcal', label: 'Calories' },
  { id: 'protein', label: 'Protein' },
  { id: 'display', label: 'Display' },
];

export type TargetBeat = 'kcal' | 'protein' | 'display';
export type TargetDraft = {
  name?: string;
  goal?: Goal | null;
  allergens?: string[];
  weightKg?: number | null;
  kcal: number | null;
  proteinG: number | null;
  hide: boolean;
};

export const targets = {
  chapters: TARGET_CHAPTERS,

  copy(beat: TargetBeat, draft: TargetDraft): Copy {
    const name = firstName(draft.name);
    const eyebrow = 'Nutrition goals';
    if (beat === 'kcal') {
      return {
        key: 'kcal',
        eyebrow,
        title: name ? `Want a *calorie* target, ${name}?` : 'Want a *calorie* target?',
        subtitle: draft.kcal ? `${draft.kcal.toLocaleString('en-US')} kcal a day.` : 'Optional.',
      };
    }
    if (beat === 'protein') {
      const perKg = draft.proteinG && draft.weightKg ? roundTo(draft.proteinG / draft.weightKg, 1) : null;
      return {
        key: 'protein',
        eyebrow,
        title: 'And *protein*?',
        subtitle: draft.proteinG ? `${draft.proteinG} g a day${perKg ? ` — about ${perKg} g/kg` : ''}.` : 'Optional.',
      };
    }
    return {
      key: 'display',
      eyebrow,
      title: 'Show the calorie *target*?',
      subtitle: draft.hide ? 'Hidden for now.' : 'You can change this anytime.',
    };
  },

  backdrop(beat: TargetBeat, draft: TargetDraft): PhotoKey {
    if (beat === 'protein') return 'protein_meal';
    if (beat === 'display') return 'weigh_in';
    return platePhoto(draft.goal, draft.allergens);
  },

  cta(beat: TargetBeat, draft: TargetDraft): Cta {
    if (beat === 'kcal') return draft.kcal ? commit(`Aim for ${draft.kcal.toLocaleString('en-US')} kcal`) : skip('No calorie target');
    if (beat === 'protein') return draft.proteinG ? commit(`Aim for ${draft.proteinG} g`) : skip('No protein target');
    return commit('Save goals');
  },
};

export const REMINDER_CHAPTERS: Chapter[] = [
  { id: 'nudges', label: 'Nudges' },
  { id: 'quiet', label: 'Quiet' },
  { id: 'wake', label: 'Wake' },
];

export type ReminderBeat = 'nudges' | 'quietStart' | 'quietEnd';
export type ReminderDraft = {
  name?: string;
  workouts: boolean;
  meals: boolean;
  health: boolean;
  quietStart: number;
  quietEnd: number;
  saved: boolean;
  scheduled?: number;
  permission?: string;
};

export const reminders = {
  chapters: REMINDER_CHAPTERS,

  copy(beat: ReminderBeat, draft: ReminderDraft): Copy {
    const name = firstName(draft.name);
    const eyebrow = 'Reminders';
    if (beat === 'nudges') {
      return {
        key: 'nudges',
        eyebrow,
        title: name ? `What should we *nudge* you about, ${name}?` : 'What should we *nudge* you about?',
        subtitle: 'Workouts, meals, and health habits.',
      };
    }
    if (beat === 'quietStart') {
      return { key: 'quietStart', eyebrow, title: 'When does your day go *quiet*?', subtitle: `Starts at ${formatClock(draft.quietStart)}.` };
    }
    if (draft.saved) {
      return {
        key: 'quietEnd.saved',
        eyebrow,
        title: draft.scheduled ? `Saved. *${draft.scheduled}* nudges armed.` : 'Saved. *Quiet* hours are set.',
      };
    }
    const span = (draft.quietEnd - draft.quietStart + 1440) % 1440;
    return {
      key: 'quietEnd',
      eyebrow,
      title: 'And when does it *start* again?',
      subtitle: `Quiet from ${formatClock(draft.quietStart)} to ${formatClock(draft.quietEnd)} — about ${hoursLabel(span)}.`,
    };
  },

  backdrop(beat: ReminderBeat): PhotoKey {
    if (beat === 'nudges') return 'watch';
    return beat === 'quietStart' ? 'sleep' : 'run';
  },

  cta(beat: ReminderBeat, draft: ReminderDraft): Cta {
    if (beat === 'nudges') return draft.workouts || draft.meals || draft.health ? commit('Set quiet hours') : skip('No nudges for now');
    if (beat === 'quietStart') return commit(`Quiet from ${formatClock(draft.quietStart)}`);
    return commit(draft.saved ? 'Done' : 'Save & schedule');
  },
};

export const weighIn = {
  copy(unit: Units, last: string | null): Copy {
    return {
      key: 'weigh',
      eyebrow: 'Weigh-in',
      title: 'What does the *scale* say?',
      subtitle: `${unit === 'imperial' ? 'In pounds.' : 'In kilograms.'}${last ? ` Last entry: ${last}.` : ''}`,
    };
  },
};
