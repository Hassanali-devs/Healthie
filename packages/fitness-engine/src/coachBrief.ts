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
  /** Sessions the plan had on the days before today. Without it, "behind" is a guess. */
  sessionsDueBeforeToday?: number;
  /** Finished runs. They are not part of the planned session count. */
  runsThisWeek?: number;
  conditionIds?: string[];
  medRhythmToday?: boolean | null;
  medicationNames?: string[];
  latestGlucoseLabel?: string | null;
  latestSleepLabel?: string | null;
  /** The number alone, e.g. "8,432". */
  latestStepsLabel?: string | null;
  /** What they promised the coach, in the coach's own note. */
  commitments?: string[];
  /** What the coach wants to ask about, in the coach's own note. */
  followUpsDue?: string[];
  hour?: number;
};

function action(
  partial: Omit<CoachBriefAction, 'requiresConfirmation'>,
): CoachBriefAction {
  return { ...partial, requiresConfirmation: true };
}

/** How many of the day's meals someone has normally had by this hour. None in the small hours: that's still last night. */
function mealsDueBy(hour: number, planned: number): number {
  return Math.min(planned, hour < 5 ? 0 : hour < 11 ? 1 : hour < 16 ? 2 : hour < 20 ? 3 : planned);
}

/**
 * What the coach would say first today, worked out on the device.
 * Order: missing plans → today's food and training → the week → health → what's going well.
 */
export function buildCoachBrief(input: CoachBriefInput): CoachBrief {
  const hour = input.hour ?? new Date().getHours();
  const wrong: CoachBriefItem[] = [];
  const important: CoachBriefItem[] = [];
  const onTrack: CoachBriefItem[] = [];
  const candidates: { priority: number; headline: string; action: CoachBriefAction; card: GuidanceCard }[] = [];

  if (!input.hasDietPlan) {
    const openDiet = action({
      id: 'open-diet',
      type: 'open-diet',
      title: 'Build your food plan',
      rationale: 'There’s no food plan for the week yet.',
      href: '/nutrition/meal-plan',
    });
    wrong.push({
      id: 'no-diet-plan',
      kind: 'wrong',
      title: 'You don’t have a food plan yet',
      detail: 'Pick one for the week and I can help you stick to it.',
      action: openDiet,
    });
    candidates.push({
      priority: 10,
      headline: 'First up, let’s sort your food',
      action: openDiet,
      card: {
        id: 'open-diet',
        eyebrow: 'Coach',
        title: 'Let’s sort your food plan',
        body: 'You don’t have one for this week yet. It’s the first thing I’d fix.',
        actionLabel: 'Open food plan',
        href: '/nutrition/meal-plan',
        tone: 'caution',
      },
    });
  }

  if (!input.hasTrainingPlan) {
    const openTrain = action({
      id: 'open-train-plan',
      type: 'open-train',
      title: 'Set up your training',
      rationale: 'There’s no training week yet.',
      href: '/(tabs)/train',
    });
    wrong.push({
      id: 'no-train-plan',
      kind: 'wrong',
      title: 'You don’t have a training week yet',
      detail: 'Set one up and you’ll always know what today is.',
      action: openTrain,
    });
    candidates.push({
      priority: 20,
      headline: 'Let’s get your training week set',
      action: openTrain,
      card: {
        id: 'open-train-plan',
        eyebrow: 'Coach',
        title: 'Let’s set your training week',
        body: 'Right now you’d be guessing each session. Set the week once and just turn up.',
        actionLabel: 'Open plan',
        href: '/(tabs)/train',
        tone: 'caution',
      },
    });
  }

  const planned = input.plannedMealSlotsToday;
  const matched = input.matchedMealSlotsToday;
  const nothingLogged = input.mealsLoggedToday === 0;
  // Past midnight, nobody has missed today yet.
  const night = hour < 5;
  const due = mealsDueBy(hour, planned);
  if (input.hasDietPlan && planned > 0 && due > 0) {
    if (nothingLogged || matched < due) {
      const mealNow = hour < 11 ? 'breakfast' : hour < 16 ? 'lunch' : 'dinner';
      const ask = nothingLogged
        ? hour < 11
          ? 'Had breakfast yet?'
          : 'What have you eaten so far?'
        : matched > 0
          ? `${matched} of ${planned} meals down`
          : 'Eating off the plan today?';
      const logMeal = action({
        id: 'log-planned-meal',
        type: 'log-meal',
        title: `Log ${mealNow}`,
        rationale: 'Some of today’s planned meals aren’t logged.',
        href: '/nutrition/meal-plan',
      });
      const left = planned - matched;
      wrong.push({
        id: 'meals-gap',
        kind: 'wrong',
        title: nothingLogged ? 'Nothing logged yet today' : matched > 0 ? `${left} planned meal${left === 1 ? '' : 's'} to go` : 'None of today’s food was on the plan',
        detail: nothingLogged
          ? 'A rough log beats an empty one. Just tell me what you had.'
          : matched > 0
            ? 'Log them as you eat, or swap one you don’t fancy.'
            : 'That’s fine. Swap the rest for something you’ll actually eat.',
        action: logMeal,
      });
      candidates.push({
        priority: 30,
        headline: ask,
        action: logMeal,
        card: {
          id: 'log-planned-meal',
          eyebrow: 'Coach',
          title: ask,
          body: nothingLogged ? 'Put it in and I can work the rest of the day around it.' : 'Log the next one as you eat it, or swap it for something you’d rather have.',
          actionLabel: 'Open food plan',
          href: '/nutrition/meal-plan',
          tone: 'primary',
        },
      });
    } else {
      onTrack.push({
        id: 'meals-ok',
        kind: 'on_track',
        title: matched >= planned ? 'Every planned meal logged today' : `${matched} of ${planned} planned meals logged`,
        detail: 'Food’s going to plan.',
      });
    }
  } else if (nothingLogged && input.hasDietPlan && planned === 0 && !night) {
    wrong.push({
      id: 'no-meals',
      kind: 'wrong',
      title: 'Nothing logged yet today',
      detail: 'One meal is enough to get us going.',
      action: action({
        id: 'log-any-meal',
        type: 'log-meal',
        title: 'Log a meal',
        rationale: 'Nothing logged yet today.',
        href: '/nutrition/meal-plan',
      }),
    });
  }

  if (input.todayTraining && !input.todaySessionStarted && !night && hour < 21) {
    const startTrain = action({
      id: 'start-train',
      type: 'open-train',
      title: 'Start today’s session',
      rationale: 'It’s a training day and the session hasn’t started.',
      href: '/(tabs)/train',
    });
    wrong.push({
      id: 'session-pending',
      kind: 'wrong',
      title: 'Today’s session is still to do',
      detail: hour < 17 ? 'Pick your time now and treat it like a meeting.' : 'There’s still time. A short version beats skipping it.',
      action: startTrain,
    });
    candidates.push({
      priority: 40,
      headline: 'It’s a training day',
      action: startTrain,
      card: {
        id: 'start-train',
        eyebrow: 'Coach',
        title: 'Today’s session is waiting',
        body: 'Low on energy? Do the warm-up first, then decide.',
        actionLabel: 'Open plan',
        href: '/(tabs)/train',
        tone: 'primary',
      },
    });
  } else if (input.todayTraining && input.todaySessionStarted) {
    onTrack.push({
      id: 'session-started',
      kind: 'on_track',
      title: 'You showed up for training today',
      detail: 'That’s the hard part.',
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
    const soFar = Math.round(input.proteinG);
    const target = Math.round(input.proteinTarget);
    const proteinFuel = action({
      id: 'protein-fuel',
      type: 'open-diet',
      title: 'Pick a protein meal',
      rationale: 'Protein is behind for this time of day.',
      href: '/nutrition/meal-plan',
    });
    wrong.push({
      id: 'protein-short',
      kind: 'wrong',
      title: `Protein’s low: ${soFar} g of about ${target}`,
      detail: 'Make your next meal the protein one.',
      action: proteinFuel,
    });
    candidates.push({
      priority: 50,
      headline: 'Let’s catch up on protein',
      action: proteinFuel,
      card: {
        id: 'protein-fuel',
        eyebrow: 'Coach',
        title: 'Let’s catch up on protein',
        body: `You’re at ${soFar} g of about ${target}. Start with the next meal on your plan.`,
        actionLabel: 'Open food plan',
        href: '/nutrition/meal-plan',
        tone: 'caution',
      },
    });
  } else if (input.hideCalories && nothingLogged && !night && !wrong.some((item) => item.id === 'meals-gap' || item.id === 'no-meals')) {
    wrong.push({
      id: 'habit-log',
      kind: 'wrong',
      title: 'Nothing logged yet today',
      detail: 'No numbers needed. Just tell me what you had.',
      action: action({
        id: 'habit-log-meal',
        type: 'log-meal',
        title: 'Log a meal',
        rationale: 'Nothing logged yet today.',
        href: '/nutrition/meal-plan',
      }),
    });
  }

  if (input.plannedSessionsThisWeek > 0) {
    const done = input.completedSessionsThisWeek;
    const all = input.plannedSessionsThisWeek;
    const behind = input.sessionsDueBeforeToday == null ? done / all < 0.5 : done < input.sessionsDueBeforeToday;
    const runs = runsLogged(input.runsThisWeek);
    if (done >= all) {
      onTrack.push({
        id: 'week-train-ok',
        kind: 'on_track',
        title: all === 1 ? 'This week’s session is done' : `All ${all} sessions done this week`,
        detail: `That’s the week’s training covered.${runs}`,
      });
    } else if (behind) {
      wrong.push({
        id: 'week-train-gap',
        kind: 'wrong',
        title: `${done} of ${all} sessions done this week`,
        detail: `You’re a bit behind. Ask me and I’ll move one to a better day.${runs}`,
        action: action({
          id: 'week-train-open',
          type: 'open-train',
          title: 'Open plan',
          rationale: 'Fewer sessions done than the week had planned by now.',
          href: '/(tabs)/train',
        }),
      });
    }
  }

  const conditions = new Set(input.conditionIds ?? []);
  if ((conditions.has('type2_diabetes') || conditions.has('prediabetes')) && !input.latestGlucoseLabel) {
    const logGlucose = action({
      id: 'log-glucose',
      type: 'open-health',
      title: 'Log glucose',
      rationale: 'No glucose reading yet.',
      href: '/health/glucose',
    });
    important.push({
      id: 'glucose-important',
      kind: 'important',
      title: 'No glucose reading yet',
      detail: 'If you’ve checked it, add the number. It shows us how your meals land.',
      action: logGlucose,
    });
    candidates.push({
      priority: 60,
      headline: 'Checked your sugar lately?',
      action: logGlucose,
      card: {
        id: 'log-glucose',
        eyebrow: 'Important',
        title: 'Checked your sugar lately?',
        body: 'Add your latest finger-prick number. Anything about doses is for your doctor.',
        actionLabel: 'Log glucose',
        href: '/health/glucose',
        tone: 'caution',
      },
    });
  }

  if (input.medicationNames?.length && !input.medRhythmToday && !night) {
    const medsRhythm = action({
      id: 'meds-rhythm',
      type: 'open-health',
      title: 'Check in on meds',
      rationale: 'Today’s meds aren’t ticked off.',
      href: '/health/meds',
    });
    important.push({
      id: 'meds-important',
      kind: 'important',
      title: 'Taken your meds today?',
      detail: 'One tap once you have. Anything about doses is for your doctor.',
      action: medsRhythm,
    });
    candidates.push({
      priority: 70,
      headline: 'Quick one about your meds',
      action: medsRhythm,
      card: {
        id: 'meds-rhythm',
        eyebrow: 'Important',
        title: 'Taken your meds today?',
        body: `${input.medicationNames.slice(0, 2).join(' and ')}. One tap once you have. Anything about doses is for your doctor.`,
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
      title: 'How did you sleep?',
      detail: 'Give me the hours and I’ll know how hard to push you today.',
      action: action({
        id: 'log-sleep',
        type: 'open-recovery',
        title: 'Log sleep',
        rationale: 'Last night’s sleep isn’t logged.',
        href: '/recovery',
      }),
    });
  } else if (input.latestSleepLabel) {
    onTrack.push({
      id: 'sleep-imported',
      kind: 'on_track',
      title: `You slept ${input.latestSleepLabel}`,
      detail: 'From your sleep log.',
    });
  }

  if (input.latestStepsLabel) {
    onTrack.push({
      id: 'steps-imported',
      kind: 'on_track',
      title: `${input.latestStepsLabel} steps today`,
      detail: 'From your phone.',
    });
  }

  if (input.todayTraining && !input.todaySessionStarted && !night && input.hasDietPlan && input.mealsLoggedToday > 0) {
    important.push({
      id: 'train-fuel',
      kind: 'important',
      title: 'Eat before you train',
      detail: hour < 15 ? 'Your planned lunch first, then the session.' : 'Something light an hour or two before is enough.',
      action: action({
        id: 'train-fuel-plan',
        type: 'open-diet',
        title: 'Open food plan',
        rationale: 'It’s a training day.',
        href: '/nutrition/meal-plan',
      }),
    });
  }

  for (const note of input.followUpsDue ?? []) {
    important.push({
      id: `followup-${important.length}`,
      kind: 'important',
      title: 'On my list for you',
      detail: note,
    });
  }

  for (const commitment of (input.commitments ?? []).slice(0, 2)) {
    important.push({
      id: `commit-${important.length}`,
      kind: 'important',
      title: 'Your promise',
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

  const open = wrong.length + important.length;
  const headline =
    top?.headline ??
    (open > 1
      ? 'A couple of things for today'
      : open
        ? 'One thing for today'
        : night
          ? 'Late one. Get some sleep, we go again in the morning'
          : onTrack.length
            ? 'You’re on track. Keep it rolling'
            : 'Nothing to fix right now');

  return {
    headline,
    nextAction: top?.action ?? null,
    wrong: wrong.slice(0, 5),
    important: important.slice(0, 5),
    onTrack: onTrack.slice(0, 3),
    cards,
  };
}
