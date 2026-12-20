import type { WeeklyDietPlan, WeeklyPlan } from '@flex/fitness-engine';
import type { SenseEvent } from '../../sense/types';
import type { Copy } from './narrative';

/** "Building your week", in order: the answers go in, training lands, meals land, the week opens. */
export type AssemblyAct = 'reading' | 'training' | 'meals' | 'ready';

export type AssemblyDay = { weekday: number; minutes: number; meals: number };

/** When everything happens, in ms from the first frame. One clock drives the whole scene. */
export type AssemblyTimeline = {
  /** Each answer's entrance. It is taken into the ring `FACT_LIFE` later. */
  facts: number[];
  training: number;
  /** The moment each training day's spark lands on the strip. */
  days: { weekday: number; at: number }[];
  meals: number;
  ready: number;
  /** The ring opens into the next screen. */
  portal: number;
  leave: number;
};

export const FACT_IN = 420;
export const FACT_FLY = 560;
export const FACT_LIFE = 1500;
export const SPARK_FALL = 460;
export const MEAL_STEP = 62;
export const PORTAL = 620;
const FACT_GAP = 210;
const DAY_GAP = 210;
export const MAX_FACTS = 8;

export function assemblyDays(training: WeeklyPlan, diet: WeeklyDietPlan | null): AssemblyDay[] {
  return training.days.map((day) => ({
    weekday: day.weekday,
    minutes: day.kind === 'rest' ? 0 : day.minutes,
    meals: diet?.days.find((item) => item.weekday === day.weekday)?.slots.length ?? 0,
  }));
}

export function assemblyTimeline(factCount: number, days: AssemblyDay[]): AssemblyTimeline {
  const lead = 520;
  const facts = Array.from({ length: Math.min(factCount, MAX_FACTS) }, (_, index) => lead + index * FACT_GAP);
  const training = facts.length ? facts[facts.length - 1]! + FACT_LIFE + 260 : 1500;
  const landed = days.filter((day) => day.minutes > 0).map((day, index) => ({ weekday: day.weekday, at: training + 760 + index * DAY_GAP }));
  const lastDay = landed.length ? landed[landed.length - 1]!.at : training;
  const meals = Math.max(training + 2100, lastDay + 700);
  const ready = days.some((day) => day.meals > 0) ? meals + 2000 : meals;
  const portal = ready + 1700;
  return { facts, training, days: landed, meals, ready, portal, leave: portal + PORTAL };
}

export type AssemblyCue = { at: number; act?: AssemblyAct; sense?: SenseEvent; leave?: boolean };

/** Everything the scene asks of the app rather than the screen: new words, taps under the thumb, and moving on. */
export function assemblyCues(timeline: AssemblyTimeline): AssemblyCue[] {
  const cues: AssemblyCue[] = [
    ...timeline.facts.map((at): AssemblyCue => ({ at: at + FACT_LIFE, sense: 'tick' })),
    { at: timeline.training, act: 'training' },
    ...timeline.days.map((day): AssemblyCue => ({ at: day.at, sense: 'select' })),
    ...(timeline.ready > timeline.meals ? [{ at: timeline.meals, act: 'meals', sense: 'tick' } as AssemblyCue] : []),
    { at: timeline.ready, act: 'ready', sense: 'success' },
    { at: timeline.leave, leave: true },
  ];
  return cues.sort((a, b) => a.at - b.at);
}

/** Smooth 0 → 1 between two moments. */
export function between(t: number, from: number, duration: number): number {
  'worklet';
  const x = Math.min(1, Math.max(0, (t - from) / duration));
  return x * x * (3 - 2 * x);
}

/** How full the ring is. It moves only when something real arrives: an answer, a training day, the meals. */
export function ringLevel(t: number, timeline: AssemblyTimeline): number {
  'worklet';
  let level = 0;
  const { facts, days, meals, ready, training } = timeline;
  for (let i = 0; i < facts.length; i += 1) level += between(t, facts[i]! + FACT_LIFE - 80, 380) * (0.4 / facts.length);
  if (!facts.length) level += between(t, 300, training - 300) * 0.4;
  for (let i = 0; i < days.length; i += 1) level += between(t, days[i]!.at - 60, 380) * (0.35 / days.length);
  if (!days.length) level += between(t, training, 900) * 0.35;
  level += ready > meals ? between(t, meals + 200, ready - meals - 200) * 0.25 : between(t, ready - 400, 400) * 0.25;
  return Math.min(1, level);
}

/** A flash that peaks on each arrival and dies away. */
export function ringPulse(t: number, timeline: AssemblyTimeline): number {
  'worklet';
  let pulse = 0;
  const hit = (at: number, size: number) => {
    const since = t - at;
    if (since >= 0 && since < 700) pulse = Math.max(pulse, size * Math.pow(1 - since / 700, 2));
  };
  for (let i = 0; i < timeline.facts.length; i += 1) hit(timeline.facts[i]! + FACT_LIFE, 0.7);
  for (let i = 0; i < timeline.days.length; i += 1) hit(timeline.days[i]!.at - SPARK_FALL, 0.5);
  hit(timeline.ready, 1);
  return pulse;
}

function sentence(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** The coach talking through its own work, from the week it really built. */
export function assemblyCopy(act: AssemblyAct, story: { call: string; brief?: string; allergens?: string[] }, plan: WeeklyPlan | null): Copy {
  const { call } = story;
  const eyebrow = 'Your coach';
  switch (act) {
    case 'reading':
      return {
        key: 'reading',
        eyebrow,
        title: call ? `${call}, I’m reading your *answers*.` : 'Reading your *answers*.',
        subtitle: story.brief?.trim() ? 'Everything you told me, plus your note.' : 'Everything you just told me.',
      };
    case 'training': {
      const days = plan?.days.filter((day) => day.kind !== 'rest') ?? [];
      const rest = (plan?.days.length ?? 0) - days.length;
      return {
        key: 'training',
        eyebrow,
        title: `*${days.length} ${days.length === 1 ? 'day' : 'days'}* to train.`,
        subtitle: rest > 0 ? `And ${rest} to recover, so the work sticks.` : 'A little every day.',
      };
    }
    case 'meals': {
      const avoid = (story.allergens ?? []).slice(0, 3);
      return {
        key: 'meals',
        eyebrow,
        title: 'Meals around your *training*.',
        subtitle: avoid.length ? `Every day, without ${sentence(avoid)}.` : 'Every day, breakfast to dinner.',
      };
    }
    case 'ready':
      return {
        key: 'ready',
        eyebrow,
        title: call ? `${call}, your week is *ready*.` : 'Your week is *ready*.',
        subtitle: 'Let’s take a look.',
      };
  }
}
