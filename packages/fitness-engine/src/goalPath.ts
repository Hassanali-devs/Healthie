import type { Goal } from './training';
import { addDays, roundTo } from './units';

export { addDays };

/**
 * Where someone is, where they want to be, and what stands between. Numbers only, so the coach
 * never has to guess at a pace, a date or a reason.
 */

export type GoalHabits = {
  /** Days the numbers below cover: 14, or fewer for someone who just started. */
  days: number;
  sessionsDone: number;
  sessionsPlanned: number;
  foodDays: number;
  /** Days with at least two proper meals logged. One lunch says nothing about how someone eats. */
  fullFoodDays: number;
  /** Averages over the full days only. */
  avgKcal: number | null;
  avgProteinG: number | null;
  targetKcal: number | null;
  targetProteinG: number | null;
  sleepNights: number;
  avgSleepHours: number | null;
};

export type GoalPathInput = {
  goal: Goal | null;
  today: string;
  profileWeightKg: number | null;
  targetWeightKg: number | null;
  timelineWeeks: number | null;
  /** Local date of the first accepted plan. */
  startedOn: string | null;
  /** Any order. Several on one day count once, the last one wins. */
  weights: { localDate: string; weightKg: number }[];
  habits: GoalHabits;
};

export type GoalStatus = 'no-target' | 'reached' | 'no-trend' | 'on-pace' | 'ahead' | 'behind' | 'stalled' | 'wrong-way';

export type GoalLever = {
  id: 'training' | 'food-logging' | 'calories' | 'protein' | 'sleep' | 'weigh-ins';
  /** 0–1. How much this is costing them, weighted for their goal. */
  score: number;
  fact: string;
};

export type GoalPath = {
  status: GoalStatus;
  direction: 'lose' | 'gain' | null;
  startKg: number | null;
  currentKg: number | null;
  targetKg: number | null;
  /** Always positive. */
  remainingKg: number | null;
  startedOn: string | null;
  weeksIn: number | null;
  weeksLeft: number | null;
  weighIns: number;
  lastWeighInDaysAgo: number | null;
  /** Signed, from the last four weeks. Null until there's enough to see a direction. */
  trendKgPerWeek: number | null;
  /** The pace that still makes their date. */
  neededKgPerWeek: number | null;
  /** The fastest pace FLEX plans for. */
  safeKgPerWeek: number | null;
  losingTooFast: boolean;
  /** Finish dates, at today's trend and at the fastest pace FLEX plans for. */
  etaAtTrend: string | null;
  etaAtSafePace: string | null;
  /** A fair weight to aim for four weeks from now. */
  checkpointKg: number | null;
  /** Biggest first. Empty when nothing is holding them back. */
  levers: GoalLever[];
};

const DAY = 86_400_000;
const MAX_LOSS_KG = 0.75;
const MAX_GAIN_KG = 0.35;
/** Scales wander more than this from water alone. */
const FLAT_KG_PER_WEEK = 0.1;

export function dayNumber(iso: string): number {
  return Math.round(Date.parse(`${iso}T00:00:00.000Z`) / DAY);
}


function weightTrend(points: { day: number; kg: number }[]): number | null {
  if (points.length < 3 || points.at(-1)!.day - points[0]!.day < 10) return null;
  const meanDay = points.reduce((sum, point) => sum + point.day, 0) / points.length;
  const meanKg = points.reduce((sum, point) => sum + point.kg, 0) / points.length;
  let top = 0;
  let bottom = 0;
  for (const point of points) {
    top += (point.day - meanDay) * (point.kg - meanKg);
    bottom += (point.day - meanDay) ** 2;
  }
  return bottom === 0 ? null : roundTo((top / bottom) * 7, 2);
}

/** How much each habit matters, by goal. */
const WEIGHTS: Record<'lose' | 'gain' | 'strength' | 'general', Record<GoalLever['id'], number>> = {
  lose: { calories: 1, 'food-logging': 0.9, training: 0.8, protein: 0.6, sleep: 0.5, 'weigh-ins': 0.4 },
  gain: { training: 1, calories: 0.9, protein: 0.9, 'food-logging': 0.7, sleep: 0.6, 'weigh-ins': 0.4 },
  strength: { training: 1, protein: 0.9, sleep: 0.7, 'food-logging': 0.5, calories: 0.5, 'weigh-ins': 0.1 },
  general: { training: 1, sleep: 0.8, 'food-logging': 0.6, protein: 0.5, calories: 0.4, 'weigh-ins': 0.1 },
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

function findLevers(input: GoalPathInput, direction: GoalPath['direction'], weighIns: number): GoalLever[] {
  const { habits } = input;
  const weights = WEIGHTS[direction ?? (input.goal === 'strength' ? 'strength' : 'general')];
  const span = habits.days === 1 ? 'today' : `the last ${habits.days} days`;
  const found: GoalLever[] = [];
  const add = (id: GoalLever['id'], gap: number, fact: string) => {
    const score = roundTo(clamp01(gap) * weights[id], 2);
    if (score >= 0.15) found.push({ id, score, fact });
  };

  if (habits.sessionsPlanned > 0) {
    add('training', 1 - habits.sessionsDone / habits.sessionsPlanned, `${habits.sessionsDone} of ${habits.sessionsPlanned} planned sessions done in ${span}`);
  }
  if (habits.days >= 3) {
    add('food-logging', 1 - habits.foodDays / habits.days, `food logged on ${habits.foodDays} of ${habits.days} days`);
  }
  if (habits.avgKcal !== null && habits.targetKcal && habits.fullFoodDays >= 3) {
    const over = (habits.avgKcal - habits.targetKcal) / habits.targetKcal;
    // A quarter over (or under, when gaining) is as bad as it gets on the scale.
    const gap = direction === 'gain' ? -over * 4 : over * 4;
    if (gap > 0.2) add('calories', gap, `averaging ${Math.round(habits.avgKcal)} kcal on fully logged days against a ${habits.targetKcal} target`);
  }
  if (habits.avgProteinG !== null && habits.targetProteinG && habits.fullFoodDays >= 3) {
    const gap = 1 - habits.avgProteinG / habits.targetProteinG;
    if (gap > 0.1) add('protein', gap * 2, `averaging ${Math.round(habits.avgProteinG)} g protein on fully logged days against a ${habits.targetProteinG} g target`);
  }
  if (habits.avgSleepHours !== null && habits.sleepNights >= 3 && habits.avgSleepHours < 7) {
    add('sleep', (7 - habits.avgSleepHours) / 2, `averaging ${habits.avgSleepHours} h sleep over ${habits.sleepNights} logged nights`);
  }
  if (direction && habits.days >= 14 && weighIns < 4) {
    add('weigh-ins', 1 - weighIns / 4, weighIns === 0 ? 'no weigh-in in four weeks' : `only ${weighIns} weigh-in${weighIns === 1 ? '' : 's'} in four weeks`);
  }
  return found.sort((a, b) => b.score - a.score);
}

export function buildGoalPath(input: GoalPathInput): GoalPath {
  const today = dayNumber(input.today);
  const byDay = new Map<number, number>();
  for (const row of [...input.weights].sort((a, b) => a.localDate.localeCompare(b.localDate))) byDay.set(dayNumber(row.localDate), row.weightKg);
  const points = [...byDay].map(([day, kg]) => ({ day, kg })).filter((point) => point.day <= today);

  const last = points.at(-1) ?? null;
  const first = points[0] ?? null;
  const startDay = input.startedOn ? dayNumber(input.startedOn) : null;
  // The sign-up weight, unless they weighed in right when they started.
  const startKg = first && startDay !== null && first.day <= startDay + 7 ? first.kg : (input.profileWeightKg ?? first?.kg ?? null);
  const currentKg = last?.kg ?? input.profileWeightKg;
  const targetKg = input.targetWeightKg;
  const recent = points.filter((point) => point.day > today - 28);
  const trend = weightTrend(recent);
  const weeksIn = startDay === null ? null : Math.max(0, roundTo((today - startDay) / 7, 1));

  const base: GoalPath = {
    status: 'no-target',
    direction: null,
    startKg,
    currentKg,
    targetKg,
    remainingKg: null,
    startedOn: input.startedOn,
    weeksIn,
    weeksLeft: input.timelineWeeks && weeksIn !== null ? Math.max(0, roundTo(input.timelineWeeks - weeksIn, 1)) : null,
    weighIns: recent.length,
    lastWeighInDaysAgo: last ? today - last.day : null,
    trendKgPerWeek: trend,
    neededKgPerWeek: null,
    safeKgPerWeek: null,
    losingTooFast: false,
    etaAtTrend: null,
    etaAtSafePace: null,
    checkpointKg: null,
    levers: [],
  };
  if (!currentKg || !targetKg || !startKg) return { ...base, levers: findLevers(input, null, recent.length) };

  const direction: 'lose' | 'gain' = targetKg < (Math.abs(targetKg - startKg) >= 0.5 ? startKg : currentKg) ? 'lose' : 'gain';
  const toGo = direction === 'lose' ? currentKg - targetKg : targetKg - currentKg;
  if (toGo < 0.3) {
    return { ...base, status: 'reached', direction, remainingKg: 0, levers: findLevers(input, null, recent.length) };
  }

  const safe = direction === 'lose' ? roundTo(Math.min(MAX_LOSS_KG, currentKg * 0.01), 2) : MAX_GAIN_KG;
  const needed = base.weeksLeft ? roundTo(toGo / base.weeksLeft, 2) : null;
  const toward = trend === null ? null : direction === 'lose' ? -trend : trend;
  const finish = (perWeek: number) => addDays(input.today, Math.ceil((toGo / perWeek) * 7));

  let status: GoalStatus = 'no-trend';
  if (toward !== null) {
    if (toward <= -FLAT_KG_PER_WEEK) status = 'wrong-way';
    else if (toward < FLAT_KG_PER_WEEK) status = 'stalled';
    else if (needed === null) status = base.weeksLeft === 0 ? 'behind' : 'on-pace';
    else status = toward > needed * 1.25 ? 'ahead' : toward >= needed * 0.8 ? 'on-pace' : 'behind';
  }

  const step = Math.min(needed ?? (direction === 'lose' ? 0.5 : 0.25), safe) * 4;
  const aim = direction === 'lose' ? Math.max(targetKg, currentKg - step) : Math.min(targetKg, currentKg + step);
  return {
    ...base,
    status,
    direction,
    remainingKg: roundTo(toGo, 1),
    neededKgPerWeek: needed,
    safeKgPerWeek: safe,
    losingTooFast: trend !== null && -trend > Math.max(1, currentKg * 0.01),
    etaAtTrend: toward !== null && toward >= FLAT_KG_PER_WEEK ? finish(toward) : null,
    etaAtSafePace: finish(safe),
    checkpointKg: roundTo(aim, 1),
    levers: findLevers(input, direction, recent.length),
  };
}

export type GoalPace = {
  direction: 'lose' | 'gain';
  /** What the chosen timeline asks for, per week. Null without a timeline. */
  neededKgPerWeek: number | null;
  /** The most FLEX plans for, per week. */
  safeKgPerWeek: number;
  /** True when the timeline asks for no more than the safe rate. */
  realistic: boolean;
  /** Weeks it takes at the safe rate. */
  safeWeeks: number;
};

/** Whether a weight goal and timeline are safe to aim for, and how long it takes when they aren't. Null without a weight change. */
export function goalPace(currentKg: number | null | undefined, targetKg: number | null | undefined, timelineWeeks: number | null | undefined): GoalPace | null {
  if (!currentKg || !targetKg || Math.abs(currentKg - targetKg) < 0.5) return null;
  const direction = targetKg < currentKg ? 'lose' : 'gain';
  const toGo = Math.abs(currentKg - targetKg);
  const safeKgPerWeek = direction === 'lose' ? roundTo(Math.min(MAX_LOSS_KG, currentKg * 0.01), 2) : MAX_GAIN_KG;
  const neededKgPerWeek = timelineWeeks && timelineWeeks > 0 ? roundTo(toGo / timelineWeeks, 2) : null;
  return {
    direction,
    neededKgPerWeek,
    safeKgPerWeek,
    realistic: neededKgPerWeek === null || neededKgPerWeek <= safeKgPerWeek + 0.01,
    safeWeeks: Math.ceil(toGo / safeKgPerWeek),
  };
}
