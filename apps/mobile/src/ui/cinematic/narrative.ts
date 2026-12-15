import {
  displayWeight,
  estimateAdultEnergy,
  readinessFromCheckIn,
  roundTo,
  type EnergyEstimate,
  type Equipment,
  type Experience,
  type Goal,
} from '@formiq/fitness-engine';
import type { Profile } from '../../data/db';
import { equipmentPhotoKey, goalPhotoKey, type PhotoKey } from '../photos';

export type Chapter = { id: string; label: string };
/** `title` wraps the mirrored word in *asterisks*; MirrorCopy renders it in lime. */
export type Copy = { key: string; eyebrow: string; title: string; subtitle?: string };
export type Cta = { label: string; tone: 'commit' | 'skip' };
export type Units = 'metric' | 'imperial';
export type Kit = 'gym' | 'dumbbells' | 'bodyweight' | 'bands';

/** Everything we know about the person so far: saved profile plus unsaved answers on screen. */
export type Story = {
  name?: string;
  goal?: Goal | null;
  unitSystem?: Units;
  sex?: 'female' | 'male' | null;
  ageYears?: number | null;
  heightCm?: number | null;
  weightKg?: number | null;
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

const PLATE_ALLERGENS: Partial<Record<PhotoKey, string[]>> = {
  salmon: ['fish'],
  chicken: [],
  protein_meal: [],
  breakfast: ['gluten', 'dairy', 'nuts'],
  oats: ['gluten', 'dairy', 'nuts'],
  meal_bowl: ['gluten', 'dairy', 'nuts'],
  salad_hd: [],
  smoothie: ['dairy', 'nuts'],
};

const commit = (label: string): Cta => ({ label, tone: 'commit' });
const skip = (label: string): Cta => ({ label, tone: 'skip' });

export function firstName(name?: string | null): string {
  const first = (name ?? '').trim().split(/\s+/)[0] ?? '';
  return first.replace(/\*/g, '').slice(0, 18);
}

export function kitFromEquipment(equipment: Equipment[]): Kit {
  if (equipment.includes('barbell') || equipment.includes('machines')) return 'gym';
  if (equipment.includes('dumbbells')) return 'dumbbells';
  if (equipment.includes('bands')) return 'bands';
  return 'bodyweight';
}

export function storyOf(profile: Profile | null | undefined): Story {
  if (!profile) return {};
  return {
    name: profile.displayName,
    goal: profile.goal,
    unitSystem: profile.unitSystem,
    sex: profile.sex,
    ageYears: profile.ageYears,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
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
  });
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
  return order.find((key) => (PLATE_ALLERGENS[key] ?? []).every((item) => !blocked.has(item))) ?? 'meal_bowl';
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
  /** Distinct HD leads so the opening reel never repeats a frame. */
  scenes: ['welcome_m', 'welcome_f', 'woman_lift', 'outdoor_run'] as const,
  /** Each `\n` is its own line in the title reveal. */
  title: 'Train with\n*intention*.',
  subtitle: 'Gym and health in one coach. Training, fuel, conditions and recovery — built around real life.',
  cta: commit('Get started'),
};

export type AuthBeat = 'email' | 'password' | 'gates';
export type AuthMode = 'join' | 'return';

export type AuthStory = {
  email?: string;
  passwordLength?: number;
  adult?: boolean;
  consent?: boolean;
};

function emailHandle(email?: string): string {
  const local = (email ?? '').trim().split('@')[0] ?? '';
  const clean = local.replace(/[._+-]+/g, ' ').trim().split(/\s+/)[0] ?? '';
  if (!clean || clean.length < 2) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1, 16).toLowerCase();
}

/** Signed-out join / return stages — same language as the opening poster and intake. */
export const auth = {
  chapters: [
    { id: 'join', label: 'Join' },
    { id: 'verify', label: 'Verify' },
    ...INTAKE_CHAPTERS,
  ] as Chapter[],

  position(beat: AuthBeat): { chapter: number; step: { index: number; count: number } } {
    const order: AuthBeat[] = ['email', 'password', 'gates'];
    return { chapter: 0, step: { index: Math.max(0, order.indexOf(beat)), count: order.length } };
  },

  backdrop(mode: AuthMode, beat: AuthBeat): PhotoKey {
    if (mode === 'return') return beat === 'password' ? 'return_password' : 'return_email';
    if (beat === 'email') return 'join_email';
    if (beat === 'password') return 'join_password';
    return 'join_gates';
  },

  copy(mode: AuthMode, beat: AuthBeat, story: AuthStory): Copy {
    const handle = emailHandle(story.email);
    if (mode === 'return') {
      if (beat === 'email') {
        return {
          key: 'return-email',
          eyebrow: 'Welcome back',
          title: 'Your *account*',
          subtitle: 'Uses the account saved on this device.',
        };
      }
      return {
        key: `return-password-${handle || 'x'}`,
        eyebrow: handle ? `Hi, ${handle}` : 'Sign in',
        title: handle ? `Enter your *password*, ${handle}.` : 'Enter your *password*.',
        subtitle: 'Only checked against what is stored on this device.',
      };
    }
    if (beat === 'email') {
      return {
        key: 'join-email',
        eyebrow: 'Create account',
        title: 'Start with your *email*.',
        subtitle: 'Stays on this device until a server is connected.',
      };
    }
    if (beat === 'password') {
      return {
        key: `join-password-${handle || 'x'}`,
        eyebrow: handle ? `Nice, ${handle}` : 'Secure it',
        title: 'Choose a *password*.',
        subtitle: 'At least 8 characters, with a letter and a number.',
      };
    }
    return {
      key: `join-gates-${story.adult ? 'a' : ''}${story.consent ? 'c' : ''}`,
      eyebrow: 'Almost in',
      title: handle ? `Ready, *${handle}*?` : 'Two *checks* to join.',
      subtitle: 'FORMIQ is for adults. Consent is required before an account is created.',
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
  | 'conditions'
  | 'medications'
  | 'goal'
  | 'name'
  | 'units'
  | 'age'
  | 'height'
  | 'weight'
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
  ['conditions', 0],
  ['medications', 0],
  ['goal', 1],
  ['name', 1],
  ['units', 2],
  ['age', 2],
  ['height', 2],
  ['weight', 2],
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

function chapterOf(beat: IntakeBeat): number {
  return INTAKE_FLOW.find(([item]) => item === beat)?.[1] ?? 0;
}

const ECHO: { owners: IntakeBeat[]; fact: (story: Story) => string | null }[] = [
  { owners: ['name'], fact: (story) => firstName(story.name) || null },
  {
    owners: ['conditions'],
    fact: (story) => {
      const ids = (story.conditionIds ?? []).filter((id) => id !== 'none');
      if (!ids.length) return null;
      return ids.length === 1 ? '1 condition' : `${ids.length} conditions`;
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
  { owners: ['equipment'], fact: (story) => (story.kit ? KIT_LABEL[story.kit] : null) },
  { owners: ['days', 'minutes'], fact: (story) => (story.daysPerWeek && story.sessionMinutes ? `${story.daysPerWeek}×${story.sessionMinutes} min` : null) },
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
    const chapter = chapterOf(beat);
    const eyebrow = `Chapter ${String(chapter + 1).padStart(2, '0')} · ${INTAKE_CHAPTERS[chapter]?.label ?? ''}`;
    const unit = story.unitSystem ?? 'metric';
    switch (beat) {
      case 'conditions': {
        const ids = (story.conditionIds ?? []).filter((id) => id !== 'none');
        return {
          key: ids.length ? 'conditions.set' : 'conditions',
          eyebrow,
          title: 'What’s on your *health* map?',
          subtitle: ids.length
            ? `${ids.length} selected — your coach, fuel and training will respect them. Not a diagnosis.`
            : 'Conditions shape food, training and reminders. Tap what applies — or none. Never a diagnosis.',
        };
      }
      case 'medications': {
        const names = story.medicationNames ?? [];
        return {
          key: names.length ? 'medications.set' : 'medications',
          eyebrow,
          title: 'Any *medications* we should know?',
          subtitle: names.length
            ? `${listOf(names)} — saved on this device. We never change a dose.`
            : 'Optional. Helps the coach avoid unsafe suggestions. Dosing always stays with your clinician.',
        };
      }
      case 'goal':
        return {
          key: name ? 'goal.named' : 'goal',
          eyebrow,
          title: name ? `${name}, what’s the *focus*?` : 'What are you *training* for?',
          subtitle: story.goal ? GOAL_LINE[story.goal] : 'One focus now. Switch anytime — your plan follows you.',
        };
      case 'name':
        return name
          ? { key: 'name.greet', eyebrow, title: `Nice to meet you, *${name}*.`, subtitle: 'That’s how FORMIQ will greet you. It stays on this device.' }
          : { key: 'name.ask', eyebrow, title: 'First — what should we *call* you?', subtitle: 'A first name is plenty. Or skip it — you can train without one.' };
      case 'units':
        return { key: 'units', eyebrow, title: name ? `How do you *measure*, ${name}?` : 'How do you *measure*?', subtitle: 'Pick what you think in. Everything converts behind the scenes.' };
      case 'age':
        return {
          key: 'age',
          eyebrow,
          title: name ? `How old are you, *${name}*?` : 'How *old* are you?',
          subtitle: story.ageYears ? 'Confirms you’re 18 or older, and feeds the optional energy estimate.' : 'Confirms you’re an adult — 18 or older. Leave it blank if you’d rather not say.',
        };
      case 'height':
        return { key: 'height', eyebrow, title: 'How *tall* are you?', subtitle: `${unit === 'metric' ? 'In centimeters' : 'In feet and inches'}. Optional — it only feeds the energy estimate.` };
      case 'weight': {
        const missing = [story.sex ? null : 'the sex step', story.ageYears ? null : 'age', story.heightCm ? null : 'height'].filter((item): item is string => item !== null);
        return {
          key: 'weight',
          eyebrow,
          title: 'Last one: your *weight*.',
          subtitle: missing.length
            ? `Optional. Without ${listOf(missing)}, there’s no energy estimate yet — training works either way.`
            : 'Add it and your plan can offer an energy estimate. Skip it and nothing about training changes.',
        };
      }
      case 'equipment':
        return { key: 'equipment', eyebrow, title: name ? `What’s your *setup*, ${name}?` : 'What do you train *with*?', subtitle: KIT_LINE[story.kit ?? 'dumbbells'] };
      case 'days':
        return { key: 'days', eyebrow, title: 'How many *days* a week?', subtitle: DAYS_LINE[story.daysPerWeek ?? 4] ?? 'Rest days stay in the week.' };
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
        const phrase = tags.length === 1 ? GUARDRAIL_PHRASE[tags[0] ?? ''] : undefined;
        return {
          key: 'guardrails',
          eyebrow,
          title: name ? `Anything to *work around*, ${name}?` : 'Anything to *work around*?',
          subtitle: !tags.length
            ? 'Movement preferences, not a diagnosis. Tap any that apply.'
            : phrase
              ? `Got it — we’ll leave out ${phrase}.`
              : `Got it — ${tags.length} movement patterns left out of your plan.`,
        };
      }
      case 'allergens': {
        const avoid = story.allergens ?? [];
        return {
          key: 'allergens',
          eyebrow,
          title: name ? `What’s off the *menu*, ${name}?` : 'What’s off the *menu*?',
          subtitle: avoid.length
            ? `Hard filter on ${listOf(avoid)}. Still read labels — this isn’t a safety check.`
            : 'Allergens hard-filter suggested recipes. They’re not a safety check for unlabeled food.',
        };
      }
      case 'pattern': {
        const pattern = story.dietPattern?.trim();
        return {
          key: 'pattern',
          eyebrow,
          title: 'Any eating *pattern*?',
          subtitle: pattern ? `“${pattern}” — saved to your profile.` : 'Halal, vegetarian, no preference — whatever you go by. Optional.',
        };
      }
      case 'connections':
        return { key: 'connections', eyebrow, title: 'Connect a *device*?', subtitle: 'Health, camera and notifications are optional. Training and food logging work without them.' };
      case 'week': {
        const bits = [
          story.daysPerWeek ? `${story.daysPerWeek} sessions` : null,
          story.sessionMinutes ? `${story.sessionMinutes} min` : null,
          story.kit ? KIT_LABEL[story.kit].toLowerCase() : null,
        ].filter((item): item is string => item !== null);
        return {
          key: name ? 'week.named' : 'week',
          eyebrow,
          title: name ? `${name}, here’s your *week*.` : 'Here’s your *week*.',
          subtitle: `${bits.length ? `${bits.join(' · ')}. ` : ''}Nothing is active until you confirm.`,
        };
      }
      case 'energy':
        return {
          key: 'energy',
          eyebrow,
          title: 'Want a *fuel* estimate?',
          subtitle: 'Built from the optional details you shared. An estimate, not a prescription — save it only if you want it.',
        };
    }
  },

  backdrop(beat: IntakeBeat, story: Story): PhotoKey {
    switch (beat) {
      case 'conditions':
        return 'weigh_in';
      case 'medications':
        return 'watch';
      case 'name':
        return 'avatar_hd';
      case 'height':
        return 'woman_lift';
      case 'weight':
        return 'weigh_in';
      case 'age':
        return 'form_coach';
      case 'units':
        return 'watch';
      case 'minutes':
        return 'hiit_hd';
      case 'days':
        return 'outdoor_run';
      case 'connections':
        return 'coach_hd';
      case 'equipment':
      case 'experience':
        return equipmentPhotoKey(story.kit ?? 'dumbbells');
      case 'guardrails':
        return 'yoga_mat';
      case 'allergens':
        return 'meal_scan';
      case 'pattern':
      case 'energy':
        return platePhoto(story.goal, story.allergens);
      case 'week':
        return 'kettlebell';
      default:
        return goalPhotoKey(story.goal ?? 'strength');
    }
  },

  cta(beat: IntakeBeat, story: Story, last = false): Cta {
    switch (beat) {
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
        return story.weightKg ? commit('That’s my weight') : skip('Skip for now');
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

  echo(beat: IntakeBeat, story: Story): string[] {
    return ECHO.filter((item) => !item.owners.includes(beat))
      .map((item) => item.fact(story))
      .filter((fact): fact is string => !!fact)
      .slice(0, 4);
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
        return { key: 'note', eyebrow, title: 'Anything *worth noting*?', subtitle: `Reads as: ${readiness.label.toLowerCase()}. Saving doesn’t change your plan.` };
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
        subtitle: draft.kcal
          ? `${draft.kcal.toLocaleString('en-US')} kcal a day. Saved targets stay between 1,200 and 4,500.`
          : 'Optional — leave it blank to log without a number to hit.',
      };
    }
    if (beat === 'protein') {
      const perKg = draft.proteinG && draft.weightKg ? roundTo(draft.proteinG / draft.weightKg, 1) : null;
      return {
        key: 'protein',
        eyebrow,
        title: 'And *protein*?',
        subtitle: draft.proteinG ? `${draft.proteinG} g a day${perKg ? ` — about ${perKg} g per kg of your saved weight` : ''}.` : 'Optional. Leave it blank for no protein target.',
      };
    }
    return {
      key: 'display',
      eyebrow,
      title: 'Show the calorie *target*?',
      subtitle: draft.hide
        ? 'Hidden. Calories you log still count, but no calorie target is saved while it’s hidden.'
        : 'Some people log better without a number to chase. You can change this anytime.',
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
        subtitle: 'Workouts, meals, and health habits. Quiet hours still win — and we ask permission before buzzing.',
      };
    }
    if (beat === 'quietStart') {
      return { key: 'quietStart', eyebrow, title: 'When does your day go *quiet*?', subtitle: `Quiet hours start at ${formatClock(draft.quietStart)}.` };
    }
    if (draft.saved) {
      const perm = draft.permission === 'granted' ? 'Permission granted.' : draft.permission === 'denied' ? 'Permission denied — prefs are saved for later.' : 'Permission pending.';
      return {
        key: 'quietEnd.saved',
        eyebrow,
        title: draft.scheduled ? `Saved. *${draft.scheduled}* local nudges armed.` : 'Saved. *Quiet* hours are set.',
        subtitle: `${perm} Nudges that fall inside quiet hours are skipped.`,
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
      subtitle: `${unit === 'imperial' ? 'In pounds — saved as kilograms behind the scenes.' : 'In kilograms, kept on this device.'}${last ? ` Last entry: ${last}.` : ''}`,
    };
  },
};
