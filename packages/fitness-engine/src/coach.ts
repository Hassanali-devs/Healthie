import type { EnergyBalance } from './balance';
import type { CheckIn, CoachReply } from './insights';
import { coachReply as baseSafetyCoach } from './insights';
import type { WeeklyPlan } from './training';
import type { MealType } from './nutrition';
import { applyDietSlotPatch, type WeeklyDietPlan } from './dietPlan';
import { runsLogged } from './schedule';

export type SuggestedDietSwap = {
  weekday: number;
  mealType: MealType;
  fromRecipeId: string;
  fromRecipeName: string;
  recipeId: string;
  recipeName: string;
  servings: number;
};

export type PlanDaySummary = {
  label: string;
  kind: 'training' | 'rest';
  minutes?: number;
  exerciseNames?: string[];
};

export type CoachContext = {
  message: string;
  completedSessionsThisWeek: number;
  plannedSessionsThisWeek: number;
  /** Finished runs. They are not part of the planned session count. */
  runsThisWeek?: number;
  mealsLoggedToday: number;
  latestCheckIn: CheckIn | null;
  conditionHints?: string[];
  medicationNames?: string[];
  displayName?: string;
  goalLabel?: string;
  balance?: {
    status: EnergyBalance['status'] | string;
    headline: string;
    detail: string;
    loggedKcal: number;
    targetKcal: number | null;
  } | null;
  /** User-supplied vitals labels only — never invent numbers. */
  latestGlucoseLabel?: string | null;
  latestBpLabel?: string | null;
  latestSleepLabel?: string | null;
  /** Local imported Health steps summary label only — never raw HealthKit payloads. */
  latestStepsLabel?: string | null;
  medRhythmToday?: boolean | null;
  experience?: string | null;
  daysPerWeek?: number | null;
  sessionMinutes?: number | null;
  equipment?: string[];
  limitationTags?: string[];
  allergens?: string[];
  dietPattern?: string;
  todayPlan?: PlanDaySummary | null;
  weekPlanSummary?: PlanDaySummary[];
  macrosToday?: {
    proteinG: number;
    carbsG: number;
    fatG: number;
    proteinTarget?: number | null;
  } | null;
  waterMlToday?: number | null;
  activeSessionLabel?: string | null;
  recentSessionLabels?: string[];
  /** Active multi-week journey, if enrolled. */
  activeJourney?: {
    id: string;
    title: string;
    week: number;
    durationWeeks: number;
    phaseName?: string | null;
  } | null;
  conversationTail?: { role: 'user' | 'coach'; body: string }[];
  /** Durable remembered facts about this person. */
  memoryNotes?: string[];
  userSnapshot?: {
    name?: string | null;
    goal?: string | null;
    experience?: string | null;
    conditions?: string[];
    meds?: string[];
    allergens?: string[];
    limitations?: string[];
    equipment?: string[];
  };
  recentSnaps?: {
    title: string;
    kind: string;
    verdict: string;
    kcal?: number | null;
    logged: boolean;
    localDate: string;
  }[];
  hasDietPlan?: boolean;
  dietPlanSummary?: string | null;
  plannedMealSlotsToday?: number;
  matchedMealSlotsToday?: number;
  commitments?: string[];
  followUpsDue?: string[];
  hideCalories?: boolean;
  /** Concrete swap the coach can propose for confirmation. */
  suggestedDietSwap?: SuggestedDietSwap | null;
};

const DOSE = [
  /dos(e|ing)/i,
  /how much insulin/i,
  /units of insulin/i,
  /change my (metformin|ozempic|mounjaro|wegovy)/i,
  /should i (stop|skip) (my )?med/i,
];

const EASE_ASK =
  /make (it |today |the session )?(easier|shorter)|shorten|deload|cut volume|reduce (today|the session|volume)|too hard|go easy/i;

const ALLOWED_ACTION_TYPES = new Set([
  'log-meal',
  'open-train',
  'adjust-session',
  'open-health',
  'open-recovery',
  'weekly',
  'adjust-diet',
  'open-diet',
]);

/**
 * Conversational on-device coach. Safety gates always run first.
 * Firm stance: highlight gaps and importance; never default to taking it easier.
 */
export function coachConversation(input: CoachContext): CoachReply {
  const gated = baseSafetyCoach(input);
  if (gated.safety.level === 'urgent' || gated.safety.level === 'caution') {
    if (gated.safety.level === 'urgent') return gated;
    if (/pain|injury|hurt/i.test(input.message)) return gated;
  }

  if (DOSE.some((pattern) => pattern.test(input.message))) {
    return {
      ...gated,
      message:
        'I can’t advise on medication dosing, timing changes, or whether to skip a dose. Keep that with your clinician or pharmacist. I can help with meals, training, and habits around your plan.',
      safety: { level: 'caution', reason: 'Medication dosing was requested.' },
      proposedActions: [],
      followUpQuestions: ['Want help locking today’s planned meal instead?'],
      confidence: 'low',
    };
  }

  const name = (input.displayName ?? '').trim().split(/\s+/)[0] || '';
  const greet = name ? `${name}, ` : '';
  const coverage = computeCoverage(input);
  const vitalsBits = [
    input.latestGlucoseLabel ? `Last glucose log ${input.latestGlucoseLabel}` : null,
    input.latestBpLabel ? `last BP ${input.latestBpLabel}` : null,
    input.latestSleepLabel ? `sleep ${input.latestSleepLabel}` : null,
    input.latestStepsLabel ? `steps ${input.latestStepsLabel}` : null,
  ].filter(Boolean);
  const healthLine = [
    ...(input.conditionHints ?? []).filter(Boolean).slice(0, 1),
    input.medicationNames?.length ? `Meds on file stay clinician-owned.` : null,
    input.medRhythmToday === false && input.medicationNames?.length
      ? 'Meds rhythm is still unchecked today — that matters.'
      : input.medRhythmToday
        ? 'Meds rhythm checked in today.'
        : null,
    vitalsBits.length ? `Vitals on file: ${vitalsBits.join(', ')} — lifestyle context only.` : null,
    input.limitationTags?.length ? `Limitations noted: ${input.limitationTags.slice(0, 3).join(', ')}.` : null,
  ]
    .filter(Boolean)
    .join(' ');

  const proposedActions: CoachReply['proposedActions'] = [];
  const followUps: string[] = [];
  let message = '';
  const text = input.message.toLowerCase();
  const todayBit = input.todayPlan
    ? input.todayPlan.kind === 'training'
      ? `Today’s plan is ${input.todayPlan.label}${input.todayPlan.minutes ? ` (~${input.todayPlan.minutes} min)` : ''}${
          input.todayPlan.exerciseNames?.length ? ` — ${input.todayPlan.exerciseNames.slice(0, 3).join(', ')}` : ''
        }.`
      : `Today is a rest / recovery day on your plan.`
    : '';

  const runsBit = runsLogged(input.runsThisWeek);
  const commitmentBit = (input.commitments ?? []).slice(0, 1)[0];
  const dietGap =
    input.hasDietPlan === false
      ? 'You still have no accepted diet plan — that is a real gap.'
      : input.plannedMealSlotsToday != null &&
          input.matchedMealSlotsToday != null &&
          input.plannedMealSlotsToday > input.matchedMealSlotsToday
        ? `Diet plan: ${input.matchedMealSlotsToday}/${input.plannedMealSlotsToday} planned slots matched in the diary.`
        : null;

  // User-asked ease — only when they explicitly request it.
  if (EASE_ASK.test(input.message)) {
    message = `${greet}You asked to ease off. That trades progress against the plan you already accepted${
      commitmentBit ? ` (“${commitmentBit}”)` : ''
    }. ${todayBit} I can shorten today’s session only if you confirm — I will not volunteer that as the default. ${healthLine}`;
    proposedActions.push({
      id: 'shorten-today',
      type: 'adjust-session',
      title: 'Shorten today’s session',
      rationale: 'You asked to ease. Plan does not change until you confirm the tradeoff.',
      payload: { mode: 'shorten', maxExercises: 2, maxMinutes: 30 },
      requiresConfirmation: true,
    });
    followUps.push('Or keep the full session and dial effort?');
  } else if (/how am i|this week|progress|doing/i.test(text)) {
    const sessionBit =
      input.plannedSessionsThisWeek > 0
        ? `You’ve completed ${input.completedSessionsThisWeek} of ${input.plannedSessionsThisWeek} planned sessions this week${
            input.completedSessionsThisWeek < input.plannedSessionsThisWeek ? ' — that gap is still open.' : '.'
          }`
        : `There’s no active weekly plan count to score yet.`;
    const mealBit =
      input.mealsLoggedToday === 0
        ? 'No meals are confirmed today — that is a miss until you log.'
        : `${input.mealsLoggedToday} meal item${input.mealsLoggedToday === 1 ? '' : 's'} logged today.`;
    const macroBit =
      !input.hideCalories && input.macrosToday && input.mealsLoggedToday > 0
        ? ` Macros so far: ${Math.round(input.macrosToday.proteinG)}g protein, ${Math.round(input.macrosToday.carbsG)}g carbs, ${Math.round(input.macrosToday.fatG)}g fat.`
        : input.hideCalories && input.mealsLoggedToday === 0
          ? ' Calories stay hidden — logging the planned meals still matters.'
          : '';
    const balanceBit =
      input.balance && input.balance.status !== 'hidden' && !input.hideCalories
        ? ` Fuel: ${input.balance.headline}.`
        : '';
    message = `${greet}${sessionBit}${runsBit} ${mealBit}${macroBit}${balanceBit} ${dietGap ? `${dietGap} ` : ''}${todayBit} ${healthLine} Straight from your logs — not a medical assessment.`;
    if (input.hasDietPlan === false) {
      proposedActions.push({
        id: 'open-diet',
        type: 'open-diet',
        title: 'Build your diet plan',
        rationale: 'Missing committed diet plan.',
        payload: { href: '/nutrition/meal-plan' },
        requiresConfirmation: true,
      });
    } else if (input.mealsLoggedToday === 0) {
      proposedActions.push({
        id: 'log-meal-gap',
        type: 'log-meal',
        title: 'Log today’s meal',
        rationale: 'No confirmed meals today.',
        payload: { href: '/nutrition/meal-plan' },
        requiresConfirmation: true,
      });
    } else if (input.plannedSessionsThisWeek > input.completedSessionsThisWeek && input.todayPlan?.kind === 'training') {
      proposedActions.push({
        id: 'open-train',
        type: 'open-train',
        title: 'Open today’s training',
        rationale: 'Training adherence is behind the plan.',
        payload: { href: '/(tabs)/train' },
        requiresConfirmation: true,
      });
    }
  } else if (/meal|food|eat|calor|deficit|fuel|hungry|diet|protein|meal plan|swap/i.test(text)) {
    if (input.hasDietPlan === false) {
      message = `${greet}There is no accepted diet plan yet — fix that before debating plates. ${healthLine}`;
      proposedActions.push({
        id: 'open-diet',
        type: 'open-diet',
        title: 'Build your diet plan',
        rationale: 'No diet plan accepted.',
        payload: { href: '/nutrition/meal-plan' },
        requiresConfirmation: true,
      });
    } else {
      const balanceBit =
        input.hideCalories
          ? 'Calories are hidden — we still judge planned meals logged vs skipped.'
          : input.balance && input.balance.targetKcal
            ? `${input.balance.headline} — ${input.balance.detail}`
            : 'No calorie target is saved, so I won’t invent one. Logging still works.';
      const allergenBit = input.allergens?.length
        ? ` Allergen filters on file: ${input.allergens.slice(0, 4).join(', ')}.`
        : '';
      const dietBit = input.dietPattern ? ` Diet pattern: ${input.dietPattern}.` : '';
      const proteinBit =
        !input.hideCalories && input.macrosToday?.proteinTarget != null
          ? ` Protein so far ${Math.round(input.macrosToday.proteinG)}g vs ~${Math.round(input.macrosToday.proteinTarget)}g target.`
          : input.macrosToday
            ? ` Protein logged so far: ${Math.round(input.macrosToday.proteinG)}g.`
            : '';
      const planBit = input.dietPlanSummary ? ` ${input.dietPlanSummary}` : '';
      const swap = input.suggestedDietSwap;
      const wantsSwap = /swap|alternative|change (my |the )?(meal|lunch|dinner|breakfast)|protein/i.test(text);
      const proteinShort =
        !input.hideCalories &&
        input.macrosToday?.proteinTarget != null &&
        input.macrosToday.proteinG < input.macrosToday.proteinTarget * 0.55;

      if (swap && (wantsSwap || proteinShort || /meal plan/i.test(text))) {
        message = `${greet}${proteinBit || balanceBit}${planBit} Concrete move: swap ${swap.fromRecipeName} (${swap.mealType}) for ${swap.recipeName}. Confirm to version the diet plan — logs stay untouched. ${healthLine}`;
        proposedActions.push({
          id: 'adjust-diet-swap',
          type: 'adjust-diet',
          title: `Swap to ${swap.recipeName}`,
          rationale: `Replace ${swap.fromRecipeName} with ${swap.recipeName} for ${swap.mealType}.`,
          payload: {
            weekday: swap.weekday,
            mealType: swap.mealType,
            recipeId: swap.recipeId,
            servings: swap.servings,
            fromRecipeId: swap.fromRecipeId,
          },
          requiresConfirmation: true,
        });
      } else {
        message = `${greet}${balanceBit}${proteinBit}${allergenBit}${dietBit}${planBit} ${
          dietGap ?? ''
        } Open the diet plan and log what you committed to. ${healthLine}`;
        proposedActions.push({
          id: 'open-diet-today',
          type: 'open-diet',
          title: 'Open diet plan',
          rationale: dietGap ?? 'Follow the accepted weekly diet plan.',
          payload: { href: '/nutrition/meal-plan' },
          requiresConfirmation: true,
        });
      }
    }
  } else if (/workout|train|session|lift|run|gym/i.test(text)) {
    if (input.activeSessionLabel) {
      message = `${greet}You already have an active session: “${input.activeSessionLabel}”. Finish or discard it before starting another. ${healthLine}`;
      proposedActions.push({
        id: 'open-train',
        type: 'open-train',
        title: 'Return to active session',
        rationale: 'Jump back to the workout in progress.',
        payload: { href: '/(tabs)/train' },
        requiresConfirmation: true,
      });
    } else {
      const energyBit =
        input.latestCheckIn && input.latestCheckIn.energy <= 2
          ? `Energy is logged at ${input.latestCheckIn.energy}/5 — noted. The session still stands unless you explicitly ask to ease.`
          : null;
      const journeyBit = input.activeJourney
        ? ` You’re on “${input.activeJourney.title}” (week ${input.activeJourney.week}/${input.activeJourney.durationWeeks}${
            input.activeJourney.phaseName ? `, ${input.activeJourney.phaseName}` : ''
          }).`
        : '';
      const adherence =
        input.plannedSessionsThisWeek > 0
          ? `Training sits at ${input.completedSessionsThisWeek}/${input.plannedSessionsThisWeek} this week${
              input.completedSessionsThisWeek < input.plannedSessionsThisWeek ? ' — close the gap.' : '.'
            }`
          : 'No weekly session count is locked in yet.';
      message = `${greet}${adherence}${runsBit}${
        input.goalLabel ? ` Focus: ${input.goalLabel.toLowerCase()}.` : ''
      }${journeyBit} ${energyBit ? `${energyBit} ` : ''}${todayBit} ${healthLine}`;
      proposedActions.push({
        id: 'open-train',
        type: 'open-train',
        title: input.activeJourney ? 'Open your program' : 'Open today’s training',
        rationale: input.activeJourney
          ? 'Continue your program.'
          : 'Hold the accepted plan — start the session.',
        payload: {
          href: input.activeJourney ? `/workout/journey/${input.activeJourney.id}` : '/(tabs)/train',
        },
        requiresConfirmation: true,
      });
    }
  } else if (/sleep|bp|blood pressure|glucose|vital/i.test(text)) {
    message = `${greet}${
      vitalsBits.length
        ? `From your logs: ${vitalsBits.join('; ')}. `
        : 'No vitals are logged yet on this device — that gap matters if we are coaching recovery. '
    }Log sleep, BP, or glucose when it is due. I will not invent wearable reads or diagnose. ${healthLine}`;
    proposedActions.push({
      id: 'log-vitals',
      type: 'open-health',
      title: 'Open health map',
      rationale: 'Manual vitals stay local until a native sync exists.',
      payload: { href: '/settings/health' },
      requiresConfirmation: true,
    });
  } else if (/meds? rhythm|did i take|medication reminder/i.test(text)) {
    message = `${greet}${
      input.medRhythmToday
        ? 'You already logged a meds rhythm check-in today. '
        : 'No meds rhythm check-in yet today — that is an important miss if meds are on file. '
    }I can nudge timing habits only — never dosing, start, stop, or skip advice. ${healthLine}`;
    proposedActions.push({
      id: 'meds-rhythm',
      type: 'open-health',
      title: 'Open meds rhythm',
      rationale: 'Timing habit check-in; clinician owns the prescription.',
      payload: { href: '/health/meds' },
      requiresConfirmation: true,
    });
  } else if (/recover|sore|stress|check-?in|energy/i.test(text)) {
    const check =
      input.latestCheckIn
        ? `Latest check-in: energy ${input.latestCheckIn.energy}/5, soreness ${input.latestCheckIn.soreness}/5, stress ${input.latestCheckIn.stress}/5.`
        : 'No recovery check-in is saved yet — log one so we are not guessing.';
    const hold =
      input.latestCheckIn && input.latestCheckIn.energy <= 2
        ? ' Low energy is noted; we still hold today’s plan unless you ask to ease.'
        : '';
    message = `${greet}${check}${hold} ${todayBit} ${healthLine}`;
    proposedActions.push({
      id: 'open-recovery',
      type: 'open-recovery',
      title: 'Open recovery check-in',
      rationale: 'Subjective readiness only — not a medical score.',
      payload: { href: '/recovery' },
      requiresConfirmation: true,
    });
  } else if (/hello|hi\b|hey|good morning|good evening|what'?s up|yo\b/i.test(text)) {
    message = humanGreeting(input, name, todayBit);
  } else {
    const gapLead =
      input.hasDietPlan === false
        ? 'Biggest gap: no diet plan accepted yet.'
        : input.mealsLoggedToday === 0
          ? 'Biggest gap: no meals logged today.'
          : input.todayPlan?.kind === 'training' && !input.activeSessionLabel
            ? 'Biggest gap: training day and the session is still waiting.'
            : null;
    const fuelBit =
      !input.hideCalories && input.balance?.headline ? ` Fuel-wise, ${input.balance.headline.toLowerCase()}.` : '';
    const sessionBit =
      input.plannedSessionsThisWeek > 0
        ? `You’re at ${input.completedSessionsThisWeek} of ${input.plannedSessionsThisWeek} sessions this week.`
        : `We don’t have a weekly session count locked in yet.`;
    message = `${name ? `${name} — ` : ''}${gapLead ? `${gapLead} ` : ''}${sessionBit}${runsBit}${
      input.mealsLoggedToday > 0
        ? ` ${input.mealsLoggedToday} meal${input.mealsLoggedToday === 1 ? '' : 's'} logged today.`
        : ' No meals logged yet today.'
    }${fuelBit} ${todayBit} What’s the move — training, food, or recovery?`.replace(/\s+/g, ' ').trim();
    if (input.hasDietPlan === false) {
      proposedActions.push({
        id: 'open-diet',
        type: 'open-diet',
        title: 'Build your diet plan',
        rationale: 'Missing committed diet plan.',
        payload: { href: '/nutrition/meal-plan' },
        requiresConfirmation: true,
      });
    }
  }

  return {
    message: message.trim(),
    observations: gated.observations,
    dataCoverage: coverage,
    confidence: coverage === 'high' ? 'high' : coverage === 'medium' ? 'medium' : 'low',
    safety: { level: 'normal' },
    proposedActions: proposedActions.slice(0, 1),
    followUpQuestions: followUps.slice(0, 1),
  };
}

function computeCoverage(input: CoachContext): CoachReply['dataCoverage'] {
  let score = 0;
  if (input.latestCheckIn) score += 1;
  if (input.mealsLoggedToday > 0) score += 1;
  if (input.plannedSessionsThisWeek > 0) score += 1;
  if (input.todayPlan) score += 1;
  if (input.hasDietPlan) score += 1;
  if (input.latestSleepLabel || input.latestBpLabel || input.latestGlucoseLabel || input.latestStepsLabel) score += 1;
  if (score >= 4) return 'high';
  if (score >= 2) return 'medium';
  return 'low';
}

/** Offline / fallback hello — firm, personal, not a capability brochure. */
function humanGreeting(input: CoachContext, name: string, todayBit: string): string {
  const hour = new Date().getHours();
  const timeHi = hour < 12 ? 'Morning' : hour < 17 ? 'Hey' : hour < 22 ? 'Evening' : 'Hey';
  const open = name ? `${timeHi} ${name}` : timeHi === 'Hey' ? 'Hey' : `${timeHi}`;

  const gap =
    input.hasDietPlan === false
      ? 'you still need a diet plan locked in'
      : input.mealsLoggedToday === 0
        ? 'nothing logged for meals yet today — that gap is open'
        : input.todayPlan?.kind === 'training' && !input.activeSessionLabel
          ? 'training day and the session is still waiting'
          : null;

  const sessionLine =
    input.plannedSessionsThisWeek > 0
      ? `you’re ${input.completedSessionsThisWeek} of ${input.plannedSessionsThisWeek} sessions in this week`
      : null;
  const mealLine =
    input.mealsLoggedToday === 0
      ? 'nothing logged for meals yet today'
      : input.mealsLoggedToday === 1
        ? 'one meal already logged today'
        : `${input.mealsLoggedToday} meals logged today`;
  const planLine = todayBit
    ? todayBit.replace(/\.$/, '').replace(/^Today’s plan is /, 'today’s on the plan: ').replace(/^Today is /, 'today’s ')
    : null;
  const check =
    input.latestCheckIn && input.latestCheckIn.energy <= 2
      ? `last check-in energy ${input.latestCheckIn.energy}/5 — we still hold the plan unless you ask to ease`
      : null;
  const memory = (input.memoryNotes ?? []).find(Boolean)?.replace(/\.$/, '');

  const detail = [gap, check, sessionLine, mealLine, planLine].filter(Boolean)[0] ?? mealLine;
  const remember = memory ? ` Still remembering: ${memory}.` : '';
  const ask =
    input.hasDietPlan === false
      ? 'Want to lock the diet plan next?'
      : input.mealsLoggedToday === 0 && input.plannedSessionsThisWeek > 0
        ? 'Food gap or training first?'
        : input.todayPlan?.kind === 'training'
          ? 'You diving into the session, or something else?'
          : 'What’s on your mind?';

  return `${open} — good to hear from you. ${detail.charAt(0).toUpperCase()}${detail.slice(1)}.${remember} ${ask}`.replace(
    /\s+/g,
    ' ',
  );
}

/** Deterministic plan patch for shorten proposals (user-asked or confirmed only). */
export function applyShortSessionPatch(
  plan: WeeklyPlan,
  options?: { maxExercises?: number; maxMinutes?: number; labelSuffix?: string },
): WeeklyPlan {
  const maxExercises = options?.maxExercises ?? 2;
  const maxMinutes = options?.maxMinutes ?? 30;
  const suffix = options?.labelSuffix ?? ' short';
  return {
    ...plan,
    days: plan.days.map((day) =>
      day.kind === 'training'
        ? {
            ...day,
            exerciseIds: day.exerciseIds.slice(0, maxExercises),
            minutes: Math.min(day.minutes, maxMinutes),
            label: day.label.includes(suffix.trim()) ? day.label : `${day.label}${suffix}`,
          }
        : day,
    ),
    rationale: plan.rationale,
  };
}

/** Apply coach diet patch payload onto a weekly diet plan. */
export function applyDietPlanPatch(
  plan: WeeklyDietPlan,
  payload: Record<string, unknown>,
): WeeklyDietPlan {
  const weekday = typeof payload.weekday === 'number' ? payload.weekday : null;
  const mealType = typeof payload.mealType === 'string' ? (payload.mealType as MealType) : null;
  const recipeId = typeof payload.recipeId === 'string' ? payload.recipeId : null;
  const servings = typeof payload.servings === 'number' ? payload.servings : undefined;
  if (weekday == null || !mealType || !recipeId) {
    throw new Error('Diet patch needs weekday, mealType, and recipeId.');
  }
  return applyDietSlotPatch(plan, { weekday, mealType, recipeId, servings });
}

function extractJsonMessageField(raw: string): string | null {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(raw);
  const candidate = (fenced?.[1] ?? raw).trim();

  const tryParse = (value: string): string | null => {
    try {
      const parsed = JSON.parse(value) as { message?: unknown };
      return typeof parsed.message === 'string' && parsed.message.trim() ? parsed.message.trim() : null;
    } catch {
      return null;
    }
  };

  const direct = tryParse(candidate);
  if (direct) return direct;

  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start >= 0 && end > start) {
    const sliced = tryParse(candidate.slice(start, end + 1));
    if (sliced) return sliced;
  }

  const matched = /"message"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(candidate);
  if (matched?.[1]) {
    try {
      return JSON.parse(`"${matched[1]}"`) as string;
    } catch {
      return matched[1]
        .replace(/\\n/g, '\n')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\')
        .trim();
    }
  }
  return null;
}

function looksLikeCoachSchemaJunk(text: string): boolean {
  return (
    /"proposedActions"\s*:/.test(text) ||
    /"followUpQuestions"\s*:/.test(text) ||
    /"memoryUpdates"\s*:/.test(text) ||
    /"requiresConfirmation"\s*:/.test(text) ||
    /^\s*\{[\s\S]*"message"\s*:/.test(text) ||
    /^\s*"?message"?\s*[:=]/.test(text)
  );
}

/** Strip leaked JSON / tool payloads so chat bubbles stay human-readable. */
export function sanitizeCoachMessage(raw: string): string {
  let text = String(raw ?? '').trim();
  if (!text) return '';

  const extracted = extractJsonMessageField(text);
  if (extracted) text = extracted;

  const cutMarkers = [
    /\s*\{\s*"message"\s*:/,
    /"\s*,\s*"proposedActions"\s*:/,
    /\s*"proposedActions"\s*:/,
    /"\s*,\s*"followUpQuestions"\s*:/,
    /\s*"followUpQuestions"\s*:/,
    /"\s*,\s*"memoryUpdates"\s*:/,
    /\s*"memoryUpdates"\s*:/,
    /\s*"requiresConfirmation"\s*:/,
  ];
  let cutAt = -1;
  for (const marker of cutMarkers) {
    const match = marker.exec(text);
    if (match?.index != null && match.index > 0 && (cutAt < 0 || match.index < cutAt)) {
      cutAt = match.index;
    }
  }
  if (cutAt > 0) text = text.slice(0, cutAt).trim();

  text = text
    .replace(/^[\s{,]*(?:```(?:json)?\s*)?/i, '')
    .replace(/^["']?message["']?\s*[:=]\s*/i, '')
    .replace(/^["']+/, '')
    .replace(/["'\s,}\]]+$/g, '')
    .trim();

  if (!text || looksLikeCoachSchemaJunk(text)) {
    const again = extractJsonMessageField(String(raw ?? ''));
    if (again && !looksLikeCoachSchemaJunk(again)) return again.slice(0, 1200);
    return '';
  }

  return text.slice(0, 1200);
}

export function sanitizeProposedActions(
  actions: CoachReply['proposedActions'] | undefined,
): CoachReply['proposedActions'] {
  if (!actions?.length) return [];
  const out: CoachReply['proposedActions'] = [];
  for (const action of actions.slice(0, 4)) {
    if (!action?.id || !action.title || !ALLOWED_ACTION_TYPES.has(action.type)) continue;
    out.push({
      id: String(action.id).slice(0, 64),
      type: action.type,
      title: String(action.title).slice(0, 80),
      rationale: String(action.rationale ?? '').slice(0, 240),
      payload: action.payload && typeof action.payload === 'object' ? action.payload : {},
      requiresConfirmation: true,
    });
  }
  return out;
}

export type WeeklyHealthReview = {
  title: string;
  summary: string;
  bullets: string[];
  ctaLabel: string;
  ctaHref: string;
};

export function weeklyHealthReview(input: {
  completedSessions: number;
  plannedSessions: number;
  runs?: number;
  mealDaysLogged: number;
  daysInRange: number;
  conditionIds?: string[];
  avgKcal?: number | null;
  targetKcal?: number | null;
  avgSleepHours?: number | null;
  medCheckIns?: number | null;
  glucoseLogs?: number | null;
  dietDaysMatched?: number | null;
}): WeeklyHealthReview {
  const coverage = input.plannedSessions > 0 ? input.completedSessions / input.plannedSessions : null;
  const mealRatio = input.daysInRange > 0 ? input.mealDaysLogged / input.daysInRange : null;
  const bullets: string[] = [];
  const runsBit = runsLogged(input.runs);
  if (coverage != null) {
    const pct = Math.round(coverage * 100);
    bullets.push(
      coverage < 0.7
        ? `Training coverage ${pct}% (${input.completedSessions}/${input.plannedSessions}) — behind the plan.${runsBit}`
        : `Training coverage ${pct}% (${input.completedSessions}/${input.plannedSessions}).${runsBit}`,
    );
  } else bullets.push(`No planned sessions to score this week.${runsBit}`);
  if (mealRatio != null) {
    bullets.push(
      mealRatio < 0.4
        ? `Meals logged on only ${input.mealDaysLogged} of ${input.daysInRange} days — fuel gap.`
        : `Meals logged on ${input.mealDaysLogged} of ${input.daysInRange} days.`,
    );
  }
  if (input.dietDaysMatched != null) {
    bullets.push(`Diet-plan matched days: ${input.dietDaysMatched}.`);
  }
  if (input.targetKcal && input.avgKcal != null) {
    const delta = Math.round(input.avgKcal - input.targetKcal);
    bullets.push(delta === 0 ? 'Average intake matched your target.' : `Average intake ${delta > 0 ? `${delta} over` : `${Math.abs(delta)} under`} target/day.`);
  }
  if (input.avgSleepHours != null) bullets.push(`Average self-reported sleep ${input.avgSleepHours}h — not a wearable stage report.`);
  if (input.medCheckIns != null && input.medCheckIns > 0) {
    bullets.push(`Meds rhythm check-ins: ${input.medCheckIns} this week (timing habit only).`);
  }
  const hasDiabetes = (input.conditionIds ?? []).some((id) => id === 'type2_diabetes' || id === 'prediabetes');
  if (hasDiabetes) {
    bullets.push(
      input.glucoseLogs
        ? `${input.glucoseLogs} glucose log${input.glucoseLogs === 1 ? '' : 's'} this week — lifestyle context, never dosing.`
        : 'Diabetes-aware gap: no glucose logs this week — still lifestyle context only.',
    );
  }

  const strong = (coverage ?? 0) >= 0.7 && (mealRatio ?? 0) >= 0.4;
  return {
    title: strong ? 'Solid week — keep the standard' : 'This week’s gaps are clear',
    summary: strong
      ? 'Training and fuel both showed up. Keep the streak honest — not soft.'
      : 'Here is what you actually logged. Gaps get named first; wins come second.',
    bullets: bullets.slice(0, 5),
    ctaLabel: 'Ask the coach',
    ctaHref: '/(tabs)/coach',
  };
}
