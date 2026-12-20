import type { CoachMove } from './coachActions';

/*
 * What Flex Coach notices on its own and what it changes because of it.
 * Rules, not a model: safety calls stay predictable, testable, free and offline.
 * The chat coach is given the log of every change, so it can explain any of them.
 */

export type WatchArea = 'training' | 'runs' | 'diet' | 'health';

/** How the coach nudges run picks. Lives until the next nudge replaces it. */
export type RunNudge = 'easier' | 'step-up' | 'shorter' | 'easy-today';

export type WatchChange =
  /** Swap jumping moves for low-impact ones, or back again. */
  | { kind: 'body'; lowImpact: boolean; signature: string; conditionsChanged: boolean }
  /** One of the moves the chat coach can make, applied for the member. */
  | { kind: 'move'; move: CoachMove }
  | { kind: 'runs'; nudge: RunNudge; until: string | null }
  /** Nothing changes; the coach says something that matters. */
  | { kind: 'note' };

export type WatchDecision = {
  rule: WatchRule;
  area: WatchArea;
  /** Safety calls skip the once-a-week limit. */
  safety: boolean;
  /** The exact change. One that was undone is never made again. */
  key: string;
  /** What the coach tells the member, in plain words. Never names their weight as the problem. */
  reason: string;
  /** The numbers behind it, kept in the log so the coach can explain itself later. */
  seen: Record<string, number | string | boolean>;
  change: WatchChange;
};

export type WatchRule =
  | 'body'
  | 'fast-loss'
  | 'plateau'
  | 'easy-hr-high'
  | 'run-step-up'
  | 'runs-missed'
  | 'tired'
  | 'workouts-missed'
  | 'recovery-low'
  | 'bp-high'
  | 'glucose-high';

/** A past decision, from the log. */
export type WatchLogEntry = { rule: string; area: WatchArea; key: string; status: 'applied' | 'suggested' | 'undone' | 'declined'; createdAt: string };

export type WatchRun = {
  /** Local date, YYYY-MM-DD. */
  date: string;
  /** The guided run type, or null for a free run. */
  type: string | null;
  /** Share of the run's heart-rate time above the easy band, 0–1. Null without heart rate. */
  hrAboveEasy: number | null;
  avgHr: number | null;
  paceSecPerKm: number | null;
  durationMin: number;
};

export type WatchInput = {
  today: string;
  /** Monday-first weekday of today, 0 = Monday. */
  weekday: number;
  body: { signature: string; lowImpact: boolean; conditionIds: string[] };
  /** The body check and conditions the plan was last fitted to. Null before the first fit. */
  fittedTo: { signature: string; conditionIds: string[] } | null;
  /** Losing weight, gaining, or neither. */
  weightGoal: 'lose' | 'gain' | null;
  /** Weigh-ins, oldest first. */
  weights: { date: string; kg: number }[];
  kcal: number | null;
  /** The lowest the coach will set (from the energy estimate, never under 1200). */
  kcalFloor: number;
  hideCalories: boolean;
  runs: WatchRun[];
  /** Runs the calendar planned, oldest first, and whether a run happened that day. */
  plannedRuns: { date: string; done: boolean }[];
  /** Workouts the plan had, oldest first, and whether each was done. */
  workouts: { date: string; done: boolean }[];
  /** Check-ins, oldest first; 1–5 scales. */
  checkIns: { date: string; energy: number; soreness: number }[];
  /** Morning resting heart rate, oldest first. */
  restingHr: { date: string; bpm: number }[];
  /** Hours slept, oldest first. */
  sleep: { date: string; hours: number }[];
  bp: { date: string; systolic: number; diastolic: number }[];
  glucose: { date: string; mgDl: number; fasting: boolean }[];
  /** Today is a training day in the plan. */
  trainingToday: boolean;
  /** A hard run is picked or planned for today. */
  hardRunToday: boolean;
  log: WatchLogEntry[];
};

export const WATCH_RULES = {
  /** Losing faster than this share of body weight a week, two weeks running. */
  fastLossPerWeek: 0.01,
  kcalUp: 150,
  kcalDown: 125,
  /** Weight within this many kg over the plateau window counts as flat. */
  flatKg: 0.4,
  plateauDays: 21,
  /** A change in the same area waits this long, unless it's about safety. */
  areaCooldownDays: 7,
  /** Heart rate above the easy band for more than this share of an easy run. */
  hrHighShare: 0.5,
  restingHrJump: 7,
  shortSleepHours: 6,
  bpHigh: { systolic: 140, diastolic: 90 },
  fastingGlucoseHigh: 130,
  glucoseHigh: 200,
} as const;

/** Easy-effort runs, where heart rate should stay low. */
export const EASY_RUN_TYPES = ['easy-run', 'recovery-run', 'walk-run', 'power-walk', 'incline-walk', 'long-run'] as const;
const EASY = new Set<string | null>([...EASY_RUN_TYPES, null]);

const DAY_MS = 86_400_000;
const dayNum = (date: string) => Date.parse(`${date}T12:00:00Z`) / DAY_MS;
const daysBetween = (from: string, to: string) => Math.round(dayNum(to) - dayNum(from));
const within = <T extends { date: string }>(rows: T[], today: string, days: number) => rows.filter((row) => daysBetween(row.date, today) < days && row.date <= today);
const addDay = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** The latest weigh-in on or before a day, within a few days of it. */
function weightNear(weights: WatchInput['weights'], date: string, slackDays = 4): number | null {
  let best: { kg: number; gap: number } | null = null;
  for (const row of weights) {
    if (row.date > date) continue;
    const gap = daysBetween(row.date, date);
    if (gap <= slackDays && (!best || gap < best.gap)) best = { kg: row.kg, gap };
  }
  return best?.kg ?? null;
}

const avg = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0);

/** Every rule, in the order they're checked. Safety first. */
export function watchCandidates(input: WatchInput): WatchDecision[] {
  return [
    bpRule(input),
    glucoseRule(input),
    recoveryRule(input),
    bodyRule(input),
    easyHrRule(input),
    fastLossRule(input),
    plateauRule(input),
    tiredRule(input),
    workoutsMissedRule(input),
    runsMissedRule(input),
    stepUpRule(input),
  ].filter((decision): decision is WatchDecision => decision !== null);
}

/**
 * What the coach does now: the candidates that pass the guard rails.
 * At most one change per area a week (safety exempt), never one that was undone, never the same one twice in a row.
 */
export function watchDecisions(input: WatchInput): WatchDecision[] {
  const picked: WatchDecision[] = [];
  for (const decision of watchCandidates(input)) {
    if (input.log.some((entry) => entry.key === decision.key && (entry.status === 'undone' || entry.status === 'declined'))) continue;
    const lastSame = [...input.log].reverse().find((entry) => entry.rule === decision.rule);
    if (lastSame?.key === decision.key && daysBetween(lastSame.createdAt.slice(0, 10), input.today) < WATCH_RULES.areaCooldownDays * 2) continue;
    if (!decision.safety) {
      const recent = input.log.some(
        (entry) => entry.area === decision.area && entry.status === 'applied' && daysBetween(entry.createdAt.slice(0, 10), input.today) < WATCH_RULES.areaCooldownDays,
      );
      if (recent) continue;
    }
    if (picked.some((other) => other.area === decision.area)) continue;
    picked.push(decision);
  }
  return picked;
}

function bodyRule(input: WatchInput): WatchDecision | null {
  const { body, fittedTo } = input;
  if (!fittedTo) return null;
  const conditionsChanged = [...body.conditionIds].sort().join() !== [...fittedTo.conditionIds].sort().join();
  if (body.signature === fittedTo.signature && !conditionsChanged) return null;
  const easier = body.lowImpact && !fittedTo.signature.endsWith(':low');
  const reason = easier
    ? 'I’ve swapped the jumping moves in your plan for low-impact ones that work the same muscles. Easier on your joints while your body adapts.'
    : body.lowImpact
      ? 'Your health details changed, so I’ve refitted your plan and meals to match. The low-impact moves stay.'
      : conditionsChanged
        ? 'Your health details changed, so I’ve refitted your plan and meals to match.'
        : 'You’re ready for the full moves again, so I’ve put them back in your plan.';
  return {
    rule: 'body',
    area: 'training',
    safety: true,
    key: `body:${body.signature}:${[...body.conditionIds].sort().join('+')}`,
    reason,
    seen: { from: fittedTo.signature, to: body.signature, conditionsChanged },
    change: { kind: 'body', lowImpact: body.lowImpact, signature: body.signature, conditionsChanged },
  };
}

function fastLossRule(input: WatchInput): WatchDecision | null {
  if (input.weightGoal !== 'lose' || input.kcal === null || input.hideCalories) return null;
  const now = weightNear(input.weights, input.today);
  const week = weightNear(input.weights, addDay(input.today, -7));
  const twoWeeks = weightNear(input.weights, addDay(input.today, -14));
  if (now === null || week === null || twoWeeks === null) return null;
  const limit = WATCH_RULES.fastLossPerWeek;
  if ((twoWeeks - week) / twoWeeks <= limit || (week - now) / week <= limit) return null;
  const kcal = Math.min(4500, input.kcal + WATCH_RULES.kcalUp);
  return {
    rule: 'fast-loss',
    area: 'diet',
    safety: true,
    key: `kcal:${kcal}`,
    reason: `You’ve been dropping faster than is good for you for two weeks, which can cost muscle and energy. I’ve raised your daily calories to ${kcal}.`,
    seen: { now, weekAgo: week, twoWeeksAgo: twoWeeks, kcalBefore: input.kcal },
    change: { kind: 'move', move: { type: 'set-targets', kcal, proteinG: null } },
  };
}

function plateauRule(input: WatchInput): WatchDecision | null {
  if (input.weightGoal !== 'lose' || input.kcal === null) return null;
  const span = within(input.weights, input.today, WATCH_RULES.plateauDays + 1);
  if (span.length < 3) return null;
  const first = span[0]!;
  const last = span.at(-1)!;
  if (daysBetween(first.date, last.date) < WATCH_RULES.plateauDays - 3) return null;
  const kgs = span.map((row) => row.kg);
  if (Math.max(...kgs) - Math.min(...kgs) > WATCH_RULES.flatKg) return null;
  const seen = { from: first.kg, to: last.kg, days: daysBetween(first.date, last.date), kcalBefore: input.kcal };
  const lower = Math.max(input.kcalFloor, input.kcal - WATCH_RULES.kcalDown);
  if (!input.hideCalories && input.kcal - lower >= 50) {
    return {
      rule: 'plateau',
      area: 'diet',
      safety: false,
      key: `kcal:${lower}`,
      reason: `Your weight has held steady for three weeks. I’ve trimmed your daily calories a little, to ${lower}. Small steps keep your energy up.`,
      seen,
      change: { kind: 'move', move: { type: 'set-targets', kcal: lower, proteinG: null } },
    };
  }
  return {
    rule: 'plateau',
    area: 'runs',
    safety: false,
    key: `plateau-walk:${first.date}`,
    reason: 'Your weight has held steady for three weeks. Your food is already where it should be, so let’s add an easy walk or two to your week instead of eating less.',
    seen,
    change: { kind: 'runs', nudge: 'easier', until: null },
  };
}

function easyHrRule(input: WatchInput): WatchDecision | null {
  const easy = input.runs.filter((run) => EASY.has(run.type) && run.hrAboveEasy !== null).slice(-2);
  if (easy.length < 2 || easy.some((run) => run.hrAboveEasy! <= WATCH_RULES.hrHighShare)) return null;
  if (daysBetween(easy[0]!.date, input.today) > 21) return null;
  return {
    rule: 'easy-hr-high',
    area: 'runs',
    safety: true,
    key: `runs:easier:${easy.at(-1)!.date}`,
    reason: 'Your heart rate ran high on your last two easy runs. I’ve made your next runs gentler, with more walk breaks. Easy should feel easy.',
    seen: { runs: easy.length, share: Math.round(avg(easy.map((run) => run.hrAboveEasy!)) * 100) },
    change: { kind: 'runs', nudge: 'easier', until: null },
  };
}

function stepUpRule(input: WatchInput): WatchDecision | null {
  const recent = input.runs.filter((run) => run.paceSecPerKm !== null && run.durationMin >= 10 && daysBetween(run.date, input.today) < 28).slice(-3);
  if (recent.length < 3) return null;
  const [a, b, c] = recent as [WatchRun, WatchRun, WatchRun];
  const faster = a.paceSecPerKm! > b.paceSecPerKm! && b.paceSecPerKm! > c.paceSecPerKm!;
  const steadyHr = [a, b, c].every((run) => run.avgHr !== null) && Math.max(a.avgHr!, b.avgHr!, c.avgHr!) - Math.min(a.avgHr!, b.avgHr!, c.avgHr!) <= 6;
  const easyHeart = [a, b, c].every((run) => run.hrAboveEasy === null || run.hrAboveEasy <= 0.25);
  if (!faster || !steadyHr || !easyHeart) return null;
  return {
    rule: 'run-step-up',
    area: 'runs',
    safety: false,
    key: `runs:step-up:${c.date}`,
    reason: 'Your pace has improved three runs in a row with your heart rate steady. You’re ready for a step up, so your next runs go a little further.',
    seen: { paceFrom: a.paceSecPerKm!, paceTo: c.paceSecPerKm!, hr: c.avgHr! },
    change: { kind: 'runs', nudge: 'step-up', until: null },
  };
}

function runsMissedRule(input: WatchInput): WatchDecision | null {
  const lastTwoWeeks = within(input.plannedRuns, addDay(input.today, -1), 14);
  if (lastTwoWeeks.length < 2) return null;
  const weekOne = lastTwoWeeks.filter((run) => daysBetween(run.date, input.today) > 7);
  const weekTwo = lastTwoWeeks.filter((run) => daysBetween(run.date, input.today) <= 7);
  if (!weekOne.some((run) => !run.done) || !weekTwo.some((run) => !run.done)) return null;
  return {
    rule: 'runs-missed',
    area: 'runs',
    safety: false,
    key: `runs:shorter:${input.today.slice(0, 7)}`,
    reason: 'Runs have been hard to fit in for two weeks. No stress: I’ve made them shorter so they’re easier to get done.',
    seen: { planned: lastTwoWeeks.length, missed: lastTwoWeeks.filter((run) => !run.done).length },
    change: { kind: 'runs', nudge: 'shorter', until: null },
  };
}

function tiredRule(input: WatchInput): WatchDecision | null {
  if (!input.trainingToday) return null;
  const lastTwo = input.checkIns.slice(-2);
  if (lastTwo.length < 2 || lastTwo.at(-1)!.date !== input.today || daysBetween(lastTwo[0]!.date, input.today) > 1) return null;
  const worn = lastTwo.every((row) => row.soreness >= 4 || row.energy <= 2);
  if (!worn) return null;
  return {
    rule: 'tired',
    area: 'training',
    safety: true,
    key: `tired:${input.today}`,
    reason: 'You’ve felt sore or low on energy two days running, so today’s session is a lighter one. Recovery is part of the plan.',
    seen: { soreness: lastTwo.at(-1)!.soreness, energy: lastTwo.at(-1)!.energy },
    change: { kind: 'move', move: { type: 'adjust-session', weekday: input.weekday, maxExercises: 3, maxMinutes: 25 } },
  };
}

function workoutsMissedRule(input: WatchInput): WatchDecision | null {
  const week = within(input.workouts, addDay(input.today, -1), 7);
  const missed = week.filter((row) => !row.done).length;
  if (missed < 2) return null;
  return {
    rule: 'workouts-missed',
    area: 'training',
    safety: false,
    key: `workouts:shorter:${input.today}`,
    reason: `${missed} sessions got away from you this week. I’ve made them shorter so they fit your days. Showing up beats a perfect plan.`,
    seen: { planned: week.length, missed },
    change: { kind: 'move', move: { type: 'adjust-session', weekday: null, maxExercises: 4, maxMinutes: 30 } },
  };
}

function recoveryRule(input: WatchInput): WatchDecision | null {
  if (!input.hardRunToday) return null;
  const rest = input.restingHr;
  const recent = within(rest, input.today, 3);
  const before = rest.filter((row) => daysBetween(row.date, input.today) >= 3 && daysBetween(row.date, input.today) < 31);
  const hrUp = recent.length >= 3 && before.length >= 7 && recent.every((row) => row.bpm >= avg(before.map((item) => item.bpm)) + WATCH_RULES.restingHrJump);
  const lastNight = input.sleep.find((row) => row.date === input.today);
  const shortSleep = !!lastNight && lastNight.hours < WATCH_RULES.shortSleepHours;
  if (!hrUp && !shortSleep) return null;
  return {
    rule: 'recovery-low',
    area: 'runs',
    safety: true,
    key: `recovery:${input.today}`,
    reason: hrUp
      ? 'Your resting heart rate has been up for three days, a sign your body is still recovering. Today’s hard run is an easy one instead.'
      : `You slept about ${Math.round(lastNight!.hours)} hours, so today’s hard run is an easy one. Push when you’re rested.`,
    seen: { restingHrUp: hrUp, sleepHours: lastNight?.hours ?? -1 },
    change: { kind: 'runs', nudge: 'easy-today', until: input.today },
  };
}

function bpRule(input: WatchInput): WatchDecision | null {
  const recent = within(input.bp, input.today, 7);
  const high = recent.filter((row) => row.systolic >= WATCH_RULES.bpHigh.systolic || row.diastolic >= WATCH_RULES.bpHigh.diastolic);
  if (high.length < 2) return null;
  const last = high.at(-1)!;
  return {
    rule: 'bp-high',
    area: 'health',
    safety: true,
    key: `bp:${last.date}`,
    reason: `Your blood pressure has read high ${high.length} times this week (latest ${last.systolic}/${last.diastolic}). I’ve kept your sessions moderate for now. Please show these readings to your doctor.`,
    seen: { readings: high.length, systolic: last.systolic, diastolic: last.diastolic },
    change: input.trainingToday ? { kind: 'move', move: { type: 'adjust-session', weekday: input.weekday, maxExercises: 4, maxMinutes: 30 } } : { kind: 'note' },
  };
}

function glucoseRule(input: WatchInput): WatchDecision | null {
  const recent = within(input.glucose, input.today, 7);
  const high = recent.filter((row) => (row.fasting ? row.mgDl >= WATCH_RULES.fastingGlucoseHigh : row.mgDl >= WATCH_RULES.glucoseHigh));
  if (high.length < 2) return null;
  const last = high.at(-1)!;
  return {
    rule: 'glucose-high',
    area: 'health',
    safety: true,
    key: `glucose:${last.date}`,
    reason: `Your glucose has read high ${high.length} times this week. Your meals stay carb-aware, and please show these readings to your doctor.`,
    seen: { readings: high.length, mgDl: last.mgDl },
    change: { kind: 'note' },
  };
}

/** The week in a few lines, for the Sunday review. */
export type WeekReview = {
  runs: number;
  runKm: number;
  workoutsDone: number;
  workoutsPlanned: number;
  weightChangeKg: number | null;
  changes: string[];
};

export function weeklyReviewTexts(review: WeekReview, options: { name: string | null; nextUp: string | null }): string[] {
  const parts: string[] = [];
  const done = review.workoutsPlanned ? `${review.workoutsDone} of ${review.workoutsPlanned} sessions` : `${review.workoutsDone} sessions`;
  const runs = review.runs ? `, ${review.runs} run${review.runs === 1 ? '' : 's'} (${review.runKm.toFixed(1)} km)` : '';
  parts.push(`${options.name ? `${options.name}, here’s` : 'Here’s'} your week: ${done}${runs}.`);
  if (review.weightChangeKg !== null && Math.abs(review.weightChangeKg) >= 0.1) {
    parts.push(`Your weight moved ${review.weightChangeKg > 0 ? 'up' : 'down'} ${Math.abs(review.weightChangeKg).toFixed(1)} kg.`);
  }
  if (review.changes.length) parts.push(`What I changed: ${review.changes.join(' ')}`);
  else parts.push('Nothing needed changing this week. Keep it going.');
  if (options.nextUp) parts.push(`Next up: ${options.nextUp}.`);
  return [parts.slice(0, 2).join(' '), ...parts.slice(2)];
}
