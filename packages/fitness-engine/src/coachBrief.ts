import type { EnergyBalance } from './balance';
import type { GuidanceCard } from './balance';
import { runsLogged } from './schedule';

export type CoachBriefAction = {
  id: string;
  type: 'log-meal' | 'open-train' | 'adjust-session' | 'open-health' | 'open-recovery' | 'weekly' | 'adjust-diet' | 'open-diet';
  title: string;
  rationale: string;
  href: string;
  requiresConfirmation: true;
};

export type CoachBriefItem = {
  id: string;
  kind: 'wrong' | 'important' | 'on_track';
  title: string;
  detail: string;
  /** When set, Home/Coach brief rows can open this action without a detour. */
  action?: CoachBriefAction;
};

export type CoachBrief = {
  headline: string;
  nextAction: CoachBriefAction | null;
  wrong: CoachBriefItem[];
  important: CoachBriefItem[];
  onTrack: CoachBriefItem[];
  /** Cards for Today — derived from the same triage. */
  cards: GuidanceCard[];
};

export type CoachBriefInput = {
  hasDietPlan: boolean;
  hasTrainingPlan: boolean;
  todayTraining: boolean;
  todaySessionStarted: boolean;
  mealsLoggedToday: number;
  plannedMealSlotsToday: number;
  matchedMealSlotsToday: number;
  proteinG?: number | null;
  proteinTarget?: number | null;
  hideCalories?: boolean;
  balance?: Pick<EnergyBalance, 'status' | 'headline' | 'detail'> | null;
  completedSessionsThisWeek: number;
  plannedSessionsThisWeek: number;
  /** Finished runs. They are not part of the planned session count. */
  runsThisWeek?: number;
  conditionIds?: string[];
  medRhythmToday?: boolean | null;
  medicationNames?: string[];
  latestGlucoseLabel?: string | null;
  latestSleepLabel?: string | null;
  latestStepsLabel?: string | null;
  commitments?: string[];
  followUpsDue?: string[];
  hour?: number;
};

function action(
  partial: Omit<CoachBriefAction, 'requiresConfirmation'>,
): CoachBriefAction {
  return { ...partial, requiresConfirmation: true };
}

/**
 * Deterministic daily coach brief.
 * Priority: safety-adjacent habits → missing committed plans → today's gaps → adherence → health → wins.
 */
export function buildCoachBrief(input: CoachBriefInput): CoachBrief {
  const hour = input.hour ?? new Date().getHours();
  const wrong: CoachBriefItem[] = [];
  const important: CoachBriefItem[] = [];
  const onTrack: CoachBriefItem[] = [];
  const candidates: { priority: number; action: CoachBriefAction; card: GuidanceCard }[] = [];

  if (!input.hasDietPlan) {
    const openDiet = action({
      id: 'open-diet',
      type: 'open-diet',
      title: 'Build your diet plan',
      rationale: 'Missing committed diet plan — highest fuel gap.',
      href: '/nutrition/meal-plan',
    });
    wrong.push({
      id: 'no-diet-plan',
      kind: 'wrong',
      title: 'No diet plan accepted',
      detail: 'You still need a weekly food plan. Accept one so coaching can hold you to it.',
      action: openDiet,
    });
    candidates.push({
      priority: 10,
      action: openDiet,
      card: {
        id: 'open-diet',
        eyebrow: 'Coach',
        title: 'Accept your diet plan',
        body: 'No weekly food plan is locked in yet. That gap comes first.',
        actionLabel: 'Open diet plan',
        href: '/nutrition/meal-plan',
        tone: 'caution',
      },
    });
  }

  if (!input.hasTrainingPlan) {
    const openTrain = action({
      id: 'open-train-plan',
      type: 'open-train',
      title: 'Open training',
      rationale: 'Missing active training plan.',
      href: '/(tabs)/train',
    });
    wrong.push({
      id: 'no-train-plan',
      kind: 'wrong',
      title: 'No training plan active',
      detail: 'There is no accepted weekly training plan to follow.',
      action: openTrain,
    });
    candidates.push({
      priority: 20,
      action: openTrain,
      card: {
        id: 'open-train-plan',
        eyebrow: 'Coach',
        title: 'Lock in training',
        body: 'No weekly training plan is active. Fix that before guessing workouts.',
        actionLabel: 'Open plan',
        href: '/(tabs)/train',
        tone: 'caution',
      },
    });
  }

  if (input.hasDietPlan && input.plannedMealSlotsToday > 0) {
    const unmatched = input.plannedMealSlotsToday - input.matchedMealSlotsToday;
    if (input.mealsLoggedToday === 0 || unmatched > 0) {
      const title =
        input.mealsLoggedToday === 0
          ? 'Planned meals not logged'
          : `${unmatched} planned meal${unmatched === 1 ? '' : 's'} still open`;
      const logMeal = action({
        id: 'log-planned-meal',
        type: 'log-meal',
        title: hour < 11 ? 'Log breakfast' : hour < 16 ? 'Log lunch' : 'Log dinner',
        rationale: 'Planned diet slots are ahead of your diary.',
        href: '/nutrition/meal-plan',
      });
      wrong.push({
        id: 'meals-gap',
        kind: 'wrong',
        title,
        detail: 'Log what you planned — or swap the slot. Silence is still a miss.',
        action: logMeal,
      });
      candidates.push({
        priority: 30,
        action: logMeal,
        card: {
          id: 'log-planned-meal',
          eyebrow: 'Coach',
          title: hour < 11 ? 'Log today’s breakfast' : hour < 16 ? 'Log the midday plate' : 'Close today’s fuel gap',
          body: 'Your diet plan is waiting. Log the planned meal or open the plan to swap.',
          actionLabel: 'Open diet plan',
          href: '/nutrition/meal-plan',
          tone: 'primary',
        },
      });
    } else {
      onTrack.push({
        id: 'meals-ok',
        kind: 'on_track',
        title: 'Meals lined up with the plan',
        detail: `${input.matchedMealSlotsToday}/${input.plannedMealSlotsToday} planned slots matched in the diary.`,
      });
    }
  } else if (input.mealsLoggedToday === 0 && input.hasDietPlan) {
    wrong.push({
      id: 'no-meals',
      kind: 'wrong',
      title: 'No meals logged today',
      detail: 'Fuel coaching needs at least one confirmed log.',
      action: action({
        id: 'log-any-meal',
        type: 'log-meal',
        title: 'Log a meal',
        rationale: 'No meals logged today.',
        href: '/nutrition/meal-plan',
      }),
    });
  }

  if (input.todayTraining && !input.todaySessionStarted && hour < 21) {
    const startTrain = action({
      id: 'start-train',
      type: 'open-train',
      title: 'Start today’s session',
      rationale: 'Training day with no session started yet.',
      href: '/(tabs)/train',
    });
    wrong.push({
      id: 'session-pending',
      kind: 'wrong',
      title: 'Training day — session not started',
      detail: 'The plan still expects today’s workout. Hold the line.',
      action: startTrain,
    });
    candidates.push({
      priority: 40,
      action: startTrain,
      card: {
        id: 'start-train',
        eyebrow: 'Coach',
        title: 'Train as planned',
        body: 'This is a training day. Energy dips are not a reason to drop the session by default.',
        actionLabel: 'Open plan',
        href: '/(tabs)/train',
        tone: 'primary',
      },
    });
  } else if (input.todayTraining && input.todaySessionStarted) {
    onTrack.push({
      id: 'session-started',
      kind: 'on_track',
      title: 'Session started',
      detail: 'Today’s training is underway or logged.',
    });
  }

  if (
    !input.hideCalories &&
    input.proteinTarget != null &&
    input.proteinG != null &&
    input.mealsLoggedToday > 0 &&
    input.proteinG < input.proteinTarget * 0.55 &&
    hour >= 14
  ) {
    const proteinFuel = action({
      id: 'protein-fuel',
      type: 'open-diet',
      title: 'Fix protein with the plan',
      rationale: 'Protein is behind target for the day.',
      href: '/nutrition/meal-plan',
    });
    wrong.push({
      id: 'protein-short',
      kind: 'wrong',
      title: `Protein short — ${Math.round(input.proteinG)}g of ~${Math.round(input.proteinTarget)}g`,
      detail: 'Hit the next planned plate with a protein-forward option.',
      action: proteinFuel,
    });
    candidates.push({
      priority: 50,
      action: proteinFuel,
      card: {
        id: 'protein-fuel',
        eyebrow: 'Coach',
        title: 'Protein is behind',
        body: `${Math.round(input.proteinG)}g vs ~${Math.round(input.proteinTarget)}g. Use the next planned meal — don’t invent a crash fix.`,
        actionLabel: 'Open diet plan',
        href: '/nutrition/meal-plan',
        tone: 'caution',
      },
    });
  } else if (input.hideCalories && input.mealsLoggedToday === 0) {
    wrong.push({
      id: 'habit-log',
      kind: 'wrong',
      title: 'Logging habit missing today',
      detail: 'Calories stay hidden — the habit of logging planned meals does not.',
      action: action({
        id: 'habit-log-meal',
        type: 'log-meal',
        title: 'Log a planned meal',
        rationale: 'Logging habit missing today.',
        href: '/nutrition/meal-plan',
      }),
    });
  }

  if (input.plannedSessionsThisWeek > 0) {
    const miss = input.plannedSessionsThisWeek - input.completedSessionsThisWeek;
    const runsBit = runsLogged(input.runsThisWeek);
    if (miss > 0 && input.completedSessionsThisWeek / input.plannedSessionsThisWeek < 0.5) {
      wrong.push({
        id: 'week-train-gap',
        kind: 'wrong',
        title: `Training ${input.completedSessionsThisWeek}/${input.plannedSessionsThisWeek} this week`,
        detail: `Adherence is behind. Finish today’s work before rewriting the plan.${runsBit}`,
        action: action({
          id: 'week-train-open',
          type: 'open-train',
          title: 'Open training',
          rationale: 'Weekly training adherence is behind.',
          href: '/(tabs)/train',
        }),
      });
    } else if (input.completedSessionsThisWeek >= input.plannedSessionsThisWeek) {
      onTrack.push({
        id: 'week-train-ok',
        kind: 'on_track',
        title: 'Weekly training covered',
        detail: `${input.completedSessionsThisWeek}/${input.plannedSessionsThisWeek} sessions done.${runsBit}`,
      });
    }
  }

  const conditions = new Set(input.conditionIds ?? []);
  if ((conditions.has('type2_diabetes') || conditions.has('prediabetes')) && !input.latestGlucoseLabel) {
    const logGlucose = action({
      id: 'log-glucose',
      type: 'open-health',
      title: 'Log glucose',
      rationale: 'Important for your health map today.',
      href: '/health/glucose',
    });
    important.push({
      id: 'glucose-important',
      kind: 'important',
      title: 'Glucose log still open',
      detail: 'Condition-aware reminder — lifestyle context only, never dosing.',
      action: logGlucose,
    });
    candidates.push({
      priority: 60,
      action: logGlucose,
      card: {
        id: 'log-glucose',
        eyebrow: 'Important',
        title: 'Log a glucose reading',
        body: 'On-device fingerstick log. Never used to change a dose.',
        actionLabel: 'Log glucose',
        href: '/health/glucose',
        tone: 'caution',
      },
    });
  }

  if (input.medicationNames?.length && !input.medRhythmToday) {
    const medsRhythm = action({
      id: 'meds-rhythm',
      type: 'open-health',
      title: 'Meds rhythm check',
      rationale: 'Important daily habit on your health map.',
      href: '/health/meds',
    });
    important.push({
      id: 'meds-important',
      kind: 'important',
      title: 'Meds rhythm not checked in',
      detail: 'Timing habit only — clinician owns the prescription.',
      action: medsRhythm,
    });
    candidates.push({
      priority: 70,
      action: medsRhythm,
      card: {
        id: 'meds-rhythm',
        eyebrow: 'Important',
        title: 'Meds rhythm check',
        body: `On file: ${input.medicationNames.slice(0, 2).join(', ')}. Timing only — never dosing.`,
        actionLabel: 'Check in',
        href: '/health/meds',
        tone: 'caution',
      },
    });
  }

  if (!input.latestSleepLabel && hour >= 7 && hour < 12) {
    important.push({
      id: 'sleep-important',
      kind: 'important',
      title: 'Sleep not logged',
      detail: 'Self-report helps recovery tone — we never invent wearable stages.',
      action: action({
        id: 'log-sleep',
        type: 'open-recovery',
        title: 'Log sleep',
        rationale: 'Sleep not logged this morning.',
        href: '/recovery',
      }),
    });
  } else if (input.latestSleepLabel) {
    onTrack.push({
      id: 'sleep-imported',
      kind: 'on_track',
      title: `Sleep · ${input.latestSleepLabel}`,
      detail: 'From your on-device health import or log — lifestyle context only.',
    });
  }

  if (input.latestStepsLabel) {
    onTrack.push({
      id: 'steps-imported',
      kind: 'on_track',
      title: `Steps · ${input.latestStepsLabel}`,
      detail: 'Imported daily total on this device. Never sent as raw HealthKit to the coach model.',
    });
  }

  if (input.todayTraining && input.hasDietPlan && input.mealsLoggedToday > 0) {
    important.push({
      id: 'train-fuel',
      kind: 'important',
      title: 'Training day — fuel the session',
      detail: 'Eat the planned lunch before you lift when the schedule allows.',
      action: action({
        id: 'train-fuel-plan',
        type: 'open-diet',
        title: 'Open diet plan',
        rationale: 'Fuel the session from the plan.',
        href: '/nutrition/meal-plan',
      }),
    });
  }

  for (const note of input.followUpsDue ?? []) {
    important.push({
      id: `followup-${important.length}`,
      kind: 'important',
      title: 'Follow-up due',
      detail: note,
    });
  }

  for (const commitment of (input.commitments ?? []).slice(0, 2)) {
    important.push({
      id: `commit-${important.length}`,
      kind: 'important',
      title: 'Commitment on file',
      detail: commitment,
    });
  }

  if (input.balance && input.balance.status !== 'hidden' && input.mealsLoggedToday > 0) {
    if (input.balance.status === 'on_track') {
      onTrack.push({
        id: 'balance-ok',
        kind: 'on_track',
        title: input.balance.headline,
        detail: input.balance.detail,
      });
    }
  }

  candidates.sort((a, b) => a.priority - b.priority);
  const top = candidates[0] ?? null;
  const cards = candidates.slice(0, 4).map((entry) => entry.card);

  const headline = top
    ? top.action.title
    : wrong.length
      ? wrong[0]!.title
      : important.length
        ? important[0]!.title
        : onTrack.length
          ? 'On track — keep the standard'
          : 'No gaps flagged yet — stay honest with the logs';

  return {
    headline,
    nextAction: top?.action ?? null,
    wrong: wrong.slice(0, 5),
    important: important.slice(0, 5),
    onTrack: onTrack.slice(0, 3),
    cards,
  };
}
