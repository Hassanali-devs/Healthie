import type { EnergyBalance } from './balance';
import {
  COACH_ACTION_TYPES,
  COACH_SCREENS,
  COACH_WEEKDAYS,
  coachMovePayload,
  describeCoachMove,
  readCoachMove,
  type CoachActionType,
  type CoachMove,
} from './coachActions';
import type { CoachDossierSection } from './coachDossier';
import { coachGate, coachRegion } from './coachSafety';
import type { GoalPath } from './goalPath';
import type { CheckIn } from './insights';
import type { MealType } from './nutrition';
import { METRIC_PREFS, displayWeight, type UnitPrefs } from './units';
import { runsLogged } from './schedule';

export type CoachProposedAction = {
  id: string;
  type: string;
  title: string;
  rationale: string;
  payload?: Record<string, unknown>;
  requiresConfirmation: true;
};

export type CoachReply = {
  /** The whole reply in one piece, for app versions that show a single bubble. */
  message: string;
  /** The same reply as the separate texts a person would send. */
  bubbles?: string[];
  observations: { metric: string; value: number | null; unit: string; sourceId: string }[];
  dataCoverage: 'low' | 'medium' | 'high';
  confidence: 'low' | 'medium' | 'high';
  safety: { level: 'normal' | 'caution' | 'urgent'; reason?: string };
  proposedActions: CoachProposedAction[];
  /** Things the person might say next, in their own words. Tapping one sends it. */
  followUpQuestions: string[];
};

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

/** The phone's own clock, so "today" and "tonight" mean what the person means. */
export type CoachClock = { localDate: string; localTime: string; weekday: string; timeZone: string };
export type CoachHistoryItem = { role: 'user' | 'coach'; body: string; /** Local, "2026-12-20 18:05". */ at?: string };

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
  /** Imported steps and device glucose, for replies written on the phone. Never sent. */
  latestStepsLabel?: string | null;
  importedGlucoseLabel?: string | null;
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
  clock?: CoachClock;
  /** The coach's notes on this person, from `buildCoachDossier`. */
  dossier?: CoachDossierSection[];
  /** The conversation before `message`, oldest first. */
  history?: CoachHistoryItem[];
  /** What this app version can carry out. Versions from before the coach could log things don't say. */
  supportedActions?: string[];
  /** The coach speaks first. `message` is then not something the person wrote. */
  opening?: boolean;
  /** The next three are for replies written on the phone. Never sent. */
  path?: GoalPath | null;
  units?: UnitPrefs;
  /** The next planned meal that isn't in the diary yet. */
  nextMeal?: { mealType: MealType; name: string } | null;
};

const EASE_ASK =
  /make (it |today |the session )?(easier|shorter)|shorten|deload|cut volume|reduce (today|the session|volume)|too hard|go easy/i;
const HURTS =
  /\b(injur(y|ed)|sprain(ed)?|strain(ed)?|twisted|tweaked|pulled (a|my)|hurts?|hurting|pain(s|ful)?|numb)\b|\bdard\b/i;
const SICK =
  /\b(i (have|got|caught)|i[’']?ve (got|caught)|think i have) (a |an |the )?(bad )?(fever|flu|cold|stomach bug|food poisoning|covid|infection)\b|\b(i[’']?m|i am|feel(ing)?|been) (really |so |a bit |feeling |very )*(sick|ill|dizzy|unwell|nauseous)\b(?! of)|\bbukhar\b/i;
const FOOD_DISTRESS =
  /\b(starv(e|ing) myself|purg(e|ed|ing)|laxatives?)\b|\b(make|making|made) myself (sick|throw up|vomit)\b|\bthr(ow|owing|ew) up (after|what|everything) i\b|\b(scared|afraid|terrified) (to eat|of (eating|food))\b|\b(hate|disgusted by) (my body|how i look)\b/i;

/** Replies that never go to a model: emergencies, self-harm, medicine doses. Null when there's nothing to stop for. */
export function coachFixedReply(input: CoachContext): CoachReply | null {
  const gate = coachGate(input.message, coachRegion(input.clock?.timeZone));
  if (!gate) return null;
  return answer(input, [gate.reply], {
    safety: { level: gate.level, reason: gate.reason },
    dataCoverage: 'low',
    confidence: 'low',
  });
}

/** The coach without a connection: what the phone itself knows, said the way a person would say it. */
export function coachConversation(input: CoachContext): CoachReply {
  const fixed = coachFixedReply(input);
  if (fixed) return fixed;

  const text = input.message.toLowerCase();
  if (!input.opening) {
    if (FOOD_DISTRESS.test(text)) {
      return answer(
        input,
        [
          'Thank you for telling me that. I’m not going to hand you a number to chase right now.',
          'This is bigger than a meal plan, and it’s worth saying out loud to a doctor or someone you trust this week. Have you had anything to eat today?',
        ],
        { safety: { level: 'caution', reason: 'Possible disordered eating was mentioned.' } },
      );
    }
    if (HURTS.test(text)) {
      return answer(
        input,
        [
          'Ah, sorry. Stop the movement that sets it off and don’t test it under load.',
          'If it’s swollen, numb, or still sharp in a couple of days, get a doctor or physio to look at it. Which movement brought it on?',
        ],
        { safety: { level: 'caution', reason: 'Pain or injury was mentioned.' } },
      );
    }
    if (SICK.test(text)) {
      return answer(input, ['Then rest, and I mean it. Drink plenty, eat what you can keep down, and sleep.', 'We pick training back up once you’ve had a full day of feeling normal. If it gets worse, see a doctor.'], {
        safety: { level: 'caution', reason: 'Illness was mentioned.' },
      });
    }
    if (EASE_ASK.test(text)) return easeReply(input);
    if (/how am i|this week|progress|\bdoing\b|did i log|my logs?\b|should i know/.test(text)) return progressReply(input);
    if (/\bmeal|food|\beat|calor|deficit|fuel|hungry|\bdiet|protein|swap|breakfast|lunch|dinner/.test(text)) return foodReply(input);
    if (/workout|\btrain|session|\blift|\brun\b|\bgym\b|exercise/.test(text)) return trainingReply(input);
    if (/sleep|\bbp\b|blood pressure|glucose|sugar level|vital/.test(text)) return vitalsReply(input);
    if (/\bmeds?\b|medicine|medication/.test(text)) return medsReply(input);
    if (/recover|\bsore|stress|check-?in|energy|tired|exhausted/.test(text)) return recoveryReply(input);
  }
  if (input.opening || /^\W*(hi|hello|hey|yo|salam|as+alam|aoa|sup|morning|evening|good (morning|afternoon|evening)|what[’']?s up)\b/.test(text)) {
    const next = nextThing(input);
    return answer(input, [joinSentences(hello(input), next.line)], { actions: next.actions });
  }

  const next = nextThing(input);
  return answer(input, ['I can’t give you a proper answer to that right now. Ask me again in a minute.', next.line], { actions: next.actions });
}

function answer(
  input: CoachContext,
  bubbles: string[],
  options: {
    safety?: CoachReply['safety'];
    actions?: CoachProposedAction[];
    quickReplies?: string[];
    dataCoverage?: CoachReply['dataCoverage'];
    confidence?: CoachReply['confidence'];
  } = {},
): CoachReply {
  const said = bubbles.map((bubble) => bubble.trim()).filter(Boolean);
  const coverage = options.dataCoverage ?? computeCoverage(input);
  return {
    message: said.join('\n\n'),
    bubbles: said,
    observations: [
      { metric: 'completed_sessions', value: input.completedSessionsThisWeek, unit: 'sessions', sourceId: 'local-workout-log' },
      { metric: 'planned_sessions', value: input.plannedSessionsThisWeek, unit: 'sessions', sourceId: 'local-plan' },
      { metric: 'meals_logged_today', value: input.mealsLoggedToday, unit: 'items', sourceId: 'local-meal-log' },
    ],
    dataCoverage: coverage,
    confidence: options.confidence ?? coverage,
    safety: options.safety ?? { level: 'normal' },
    proposedActions: (options.actions ?? []).slice(0, 1),
    followUpQuestions: (options.quickReplies ?? []).slice(0, 2),
  };
}

function joinSentences(...parts: (string | null | undefined | false)[]): string {
  return parts.filter(Boolean).join(' ');
}

function link(id: string, type: CoachActionType, title: string, href: string, rationale = ''): CoachProposedAction {
  return { id, type, title, rationale, payload: { href }, requiresConfirmation: true };
}

const openTrain = (title = 'Open today’s session') => link('open-train', 'open-train', title, '/(tabs)/train');
const openDiet = (title: string) => link('open-diet', 'open-diet', title, '/nutrition/meal-plan');

function hour(input: CoachContext): number {
  const told = Number(input.clock?.localTime.slice(0, 2));
  return Number.isInteger(told) ? told : new Date().getHours();
}

function weekdayIndex(input: CoachContext): number | null {
  const index = COACH_WEEKDAYS.findIndex((day) => day === input.clock?.weekday);
  return index < 0 ? null : index;
}

function hello(input: CoachContext): string {
  const name = (input.displayName ?? '').trim().split(/\s+/)[0] ?? '';
  const now = hour(input);
  const open = now >= 4 && now < 12 ? 'Morning' : now >= 17 && now < 23 ? 'Evening' : 'Hey';
  return name ? `${open} ${name}.` : `${open}.`;
}

function listed(items: string[]): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

function todaySession(input: CoachContext): string {
  const day = input.todayPlan;
  if (!day) return '';
  if (day.kind === 'rest') return 'Today’s a rest day.';
  return `Today is ${day.label}${day.minutes ? `, about ${day.minutes} minutes` : ''}${
    day.exerciseNames?.length ? `: ${listed(day.exerciseNames.slice(0, 4).map((name) => name.toLowerCase()))}` : ''
  }.`;
}

function weekCount(input: CoachContext): string {
  const sessions =
    input.plannedSessionsThisWeek > 0
      ? `You’re at ${input.completedSessionsThisWeek} of ${input.plannedSessionsThisWeek} sessions this week.`
      : 'You don’t have a training week set up yet.';
  return `${sessions}${runsLogged(input.runsThisWeek)}`;
}

/** The one thing worth doing next, and the button for it. */
function nextThing(input: CoachContext): { line: string; actions: CoachProposedAction[] } {
  if (input.activeSessionLabel) return { line: `You’ve still got ${input.activeSessionLabel} running. Go finish it.`, actions: [openTrain('Back to your workout')] };
  if (input.hasDietPlan === false) return { line: 'You still don’t have a meal plan. Let’s get that sorted first.', actions: [openDiet('Set up your meals')] };
  if (input.mealsLoggedToday === 0 && hour(input) >= 10) {
    return { line: 'Nothing logged to eat yet today. What have you had so far?', actions: [link('log-meal', 'log-meal', 'Log a meal', '/nutrition/meal-plan')] };
  }
  if (input.todayPlan?.kind === 'training' && input.completedSessionsThisWeek < input.plannedSessionsThisWeek) {
    return { line: `${todaySession(input)} When are you starting?`, actions: [openTrain()] };
  }
  if (input.todayPlan?.kind === 'rest') return { line: 'Today’s a rest day, so eat well and get to bed on time. How are you feeling?', actions: [] };
  return { line: `${weekCount(input)} What do you need?`, actions: [] };
}

function easeReply(input: CoachContext): CoachReply {
  if (input.todayPlan?.kind === 'rest') return answer(input, ['Today’s already a rest day, so there’s nothing to cut. What’s making it feel heavy?']);
  const move = readCoachMove('adjust-session', { weekday: weekdayIndex(input), maxExercises: 2, maxMinutes: 30 })!;
  return answer(
    input,
    [
      `Okay. Just know the trade: less work today means slower progress${input.goalLabel ? ` on ${input.goalLabel.toLowerCase()}` : ''}. A short session still beats a skipped one.`,
      'Want me to cut it to two exercises and 30 minutes?',
    ],
    { actions: [{ ...coachActionFrom(move, 'shorten-today'), title: 'Shorten today’s session' }], quickReplies: ['I’ll do the full session'] },
  );
}

const PATH_LINES: Partial<Record<GoalPath['status'], string>> = {
  reached: 'You’ve hit your target weight. Now we hold it.',
  'on-pace': 'Your weight is moving at the pace you need.',
  ahead: 'Your weight is moving faster than it needs to, so don’t cut any harder.',
  behind: 'Your weight is moving the right way, just slower than your date needs.',
  stalled: 'Your weight has been flat for about four weeks.',
  'wrong-way': 'Your weight has been going the wrong way these last few weeks.',
};

function pathLine(input: CoachContext): string {
  const path = input.path;
  if (!path) return '';
  const unit = (input.units ?? METRIC_PREFS).weightUnit;
  const togo = path.direction && path.remainingKg ? ` ${displayWeight(path.remainingKg, unit)} ${unit} to go.` : '';
  const line = PATH_LINES[path.status];
  return line ? `${line}${togo}` : '';
}

function progressReply(input: CoachContext): CoachReply {
  const food =
    input.mealsLoggedToday === 0
      ? 'Nothing logged to eat today yet.'
      : `${input.mealsLoggedToday} ${input.mealsLoggedToday === 1 ? 'thing' : 'things'} logged to eat today${
          input.macrosToday ? `, ${Math.round(input.macrosToday.proteinG)} g protein so far` : ''
        }.`;
  const behind = input.plannedSessionsThisWeek > input.completedSessionsThisWeek;
  const lever = input.path?.levers[0];
  const next =
    input.hasDietPlan === false
      ? { line: 'First job is a meal plan. Without one we’re guessing.', actions: [openDiet('Set up your meals')] }
      : behind && input.todayPlan?.kind !== 'rest'
        ? { line: 'Getting the next session done is what moves this week.', actions: [openTrain('Open training')] }
        : input.mealsLoggedToday === 0
          ? { line: 'Log what you’ve eaten so I can see where you stand.', actions: [link('log-meal', 'log-meal', 'Log a meal', '/nutrition/meal-plan')] }
          : { line: 'Keep it going.', actions: [] };
  return answer(
    input,
    [joinSentences(weekCount(input), food, pathLine(input)), lever ? `What’s holding you back most: ${lever.fact}. ${next.line}` : next.line],
    { actions: next.actions, quickReplies: ['What should I eat next?'] },
  );
}

function foodReply(input: CoachContext): CoachReply {
  if (input.hasDietPlan === false) {
    return answer(input, ['You don’t have a meal plan yet, so let’s fix that first. It takes a minute, then I can tell you exactly what’s next.'], {
      actions: [openDiet('Set up your meals')],
    });
  }
  const macros = input.macrosToday;
  const target = macros?.proteinTarget ?? null;
  const protein = macros
    ? target
      ? `You’re at ${Math.round(macros.proteinG)} of ${Math.round(target)} g protein today.`
      : `You’re at ${Math.round(macros.proteinG)} g protein today.`
    : '';
  const energy =
    !input.hideCalories && input.balance?.targetKcal
      ? `${Math.round(input.balance.loggedKcal)} of ${Math.round(input.balance.targetKcal)} kcal so far.`
      : '';
  const swap = input.suggestedDietSwap;
  const short = target !== null && macros !== null && macros !== undefined && macros.proteinG < target * 0.55;
  if (swap && (/swap|alternative|instead|change (my |the )?(meal|lunch|dinner|breakfast)|protein/i.test(input.message) || short)) {
    const move = readCoachMove('adjust-diet', swap);
    if (move) {
      return answer(input, [joinSentences(protein, `Switch ${swap.mealType.toLowerCase()} to ${swap.recipeName} instead of ${swap.fromRecipeName}. Want me to change it?`)], {
        actions: [coachActionFrom(move, 'adjust-diet-swap')],
      });
    }
  }
  const next = input.nextMeal ? `Next on your plan is ${input.nextMeal.mealType.toLowerCase()}: ${input.nextMeal.name}.` : '';
  return answer(input, [joinSentences(next, protein, energy) || 'Have the next meal on your plan, and log it when you’re done.'], {
    actions: [openDiet('Open your meals')],
  });
}

function trainingReply(input: CoachContext): CoachReply {
  if (input.activeSessionLabel) {
    return answer(input, [`You’ve already got ${input.activeSessionLabel} running. Finish that one, or end it, before you start something new.`], {
      actions: [openTrain('Back to your workout')],
    });
  }
  if (input.todayPlan?.kind === 'rest') {
    return answer(input, [joinSentences('Today’s a rest day, so let it be one. A walk is plenty.', weekCount(input))]);
  }
  const tired = input.latestCheckIn && input.latestCheckIn.energy <= 2;
  const journey = input.activeJourney;
  return answer(
    input,
    [
      joinSentences(todaySession(input), weekCount(input)),
      tired
        ? `I saw you logged your energy at ${input.latestCheckIn!.energy} out of 5. The session still stands. Warm up well, get the first two exercises done, then tell me how it feels.`
        : 'Yes, get it done. When are you starting?',
    ],
    {
      actions: [
        journey
          ? link('open-train', 'open-train', `Open ${journey.title}`, `/workout/journey/${journey.id}`)
          : openTrain(),
      ],
    },
  );
}

function glucoseLabel(input: CoachContext): string {
  return input.importedGlucoseLabel || input.latestGlucoseLabel || '';
}

/** Readings no coach should talk past. Also in the model's instructions. */
function vitalsWarning(input: CoachContext): string {
  const [systolic, diastolic] = (input.latestBpLabel ?? '').split('/').map(Number);
  if ((systolic ?? 0) >= 180 || (diastolic ?? 0) >= 120) {
    return 'That blood pressure is dangerously high. Rest five minutes and take it again. If it’s still up there, get medical help today, and right now if you have chest pain, a bad headache, blurred vision or trouble breathing.';
  }
  const glucose = /([\d.]+)\s*(mg|mmol)/i.exec(glucoseLabel(input));
  if (glucose) {
    const mgDl = glucose[2]!.toLowerCase() === 'mmol' ? Number(glucose[1]) * 18 : Number(glucose[1]);
    if (mgDl < 70) return 'That glucose is low. Have something sugary now, like juice, check it again in 15 minutes, and get help if it isn’t coming up.';
    if (mgDl > 300) return 'That glucose is very high. Call your doctor today, and go in straight away if you’re being sick, very thirsty or confused.';
  }
  return '';
}

function vitalsReply(input: CoachContext): CoachReply {
  const seen = [
    glucoseLabel(input) && `glucose ${glucoseLabel(input)}`,
    input.latestBpLabel && `blood pressure ${input.latestBpLabel}`,
    input.latestSleepLabel && `sleep ${input.latestSleepLabel}`,
    input.latestStepsLabel && `${input.latestStepsLabel.replace(/ today$/, '')} steps today`,
  ].filter((item): item is string => !!item);
  const warning = vitalsWarning(input);
  return answer(
    input,
    seen.length
      ? [`Last numbers I have: ${listed(seen)}.`, warning || 'Is something off, or just checking in?']
      : ['I don’t have any of those yet. Log your sleep, blood pressure or glucose and I’ll keep an eye on them.'],
    {
      actions: [link('log-vitals', 'open-health', 'Open your health numbers', '/settings/health')],
      ...(warning ? { safety: { level: 'caution' as const, reason: 'A logged reading is outside the safe range.' } } : {}),
    },
  );
}

function medsReply(input: CoachContext): CoachReply {
  return answer(
    input,
    [
      input.medRhythmToday
        ? 'You ticked them off today.'
        : 'You haven’t ticked them off today. If you can’t remember whether you took them, ask your pharmacist before taking any more.',
    ],
    { actions: input.medRhythmToday ? [] : [link('meds-rhythm', 'open-health', 'Open meds check-in', '/health/meds')] },
  );
}

function recoveryReply(input: CoachContext): CoachReply {
  const check = input.latestCheckIn;
  const openRecovery = link('open-recovery', 'open-recovery', check ? 'Open recovery' : 'Check in', '/recovery');
  if (!check) return answer(input, ['You haven’t checked in yet. Give me your energy, soreness and stress, and I’ll know what I’m working with.'], { actions: [openRecovery] });
  return answer(
    input,
    [
      joinSentences(
        `Your last check-in was energy ${check.energy}, soreness ${check.soreness} and stress ${check.stress}, out of 5.`,
        input.latestSleepLabel ? `You slept ${input.latestSleepLabel}.` : null,
      ),
      check.energy <= 2
        ? `Low energy happens. ${todaySession(input)} I’d still do it, and get to bed earlier tonight.`
        : 'Nothing there to stop you. How does your body feel right now?',
    ],
    { actions: [openRecovery] },
  );
}

function computeCoverage(input: CoachContext): CoachReply['dataCoverage'] {
  let score = 0;
  if (input.latestCheckIn) score += 1;
  if (input.mealsLoggedToday > 0) score += 1;
  if (input.plannedSessionsThisWeek > 0) score += 1;
  if (input.todayPlan) score += 1;
  if (input.hasDietPlan) score += 1;
  if (input.latestSleepLabel || input.latestBpLabel || glucoseLabel(input) || input.latestStepsLabel) score += 1;
  if (score >= 4) return 'high';
  if (score >= 2) return 'medium';
  return 'low';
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
export function sanitizeCoachMessage(raw: string, max = 1200): string {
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
    if (again && !looksLikeCoachSchemaJunk(again)) return again.slice(0, max);
    return '';
  }

  return text.slice(0, max);
}

/** Longest single text, and how many a reply can hold. */
export const COACH_BUBBLE_LIMITS = { count: 4, length: 1200 } as const;

/**
 * Turns whatever a model wrote into plain chat texts: no markdown, links, citations or leaked JSON.
 * Where a fact came from is kept apart from the reply and never shown.
 */
export function coachBubbles(raw: unknown): string[] {
  const given = (Array.isArray(raw) ? raw : [raw]).filter((item): item is string => typeof item === 'string');
  return given
    .flatMap((item) => plainText(item).split(/\n{2,}/))
    .map((item) => sanitizeCoachMessage(item, COACH_BUBBLE_LIMITS.length))
    .filter((item) => item && !looksLikeCoachSchemaJunk(item))
    .reduce<string[]>((out, item) => {
      // Past the last bubble, the rest joins it instead of getting lost.
      if (out.length < COACH_BUBBLE_LIMITS.count) return [...out, item];
      return [...out.slice(0, -1), `${out.at(-1)}\n${item}`.slice(0, COACH_BUBBLE_LIMITS.length)];
    }, []);
}

function plainText(value: string): string {
  return value
    .replace(/<\/?cite[^>]*>/gi, '')
    .replace(/【[^】]*】/g, '')
    // A bracket holding only links or a website is a citation, so it goes whole.
    .replace(/\s*\((?:(?:sources?|via|from):?\s*)?(?:!?\[[^\]]+\]\([^)]*\)[\s,;|·]*)+\)/gi, '')
    .replace(/\s*\((?:(?:sources?|via|from):?\s*)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s)]*)?\)/gi, '')
    .replace(/^\s*sources?\s*:.*$/gim, '')
    .replace(/!?\[([^\]]+)\]\((?:https?:)?[^)]*\)/g, '$1')
    .replace(/\s*\((?:source|via|from)?:?\s*https?:\/\/[^)]*\)/gi, '')
    .replace(/\s*https?:\/\/\S+/gi, '')
    .replace(/\s*\[\d+\](?=[\s.,;!?]|$)/g, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '$2')
    .replace(/(^|[\s(])\*(?=\S)([^*\n]*?\S)\*(?=[\s).,!?;:]|$)/g, '$1$2')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

/** An action card from a checked move. The words come from the numbers, not from the model. */
export function coachActionFrom(move: CoachMove, id: string, options: Parameters<typeof describeCoachMove>[1] = {}): CoachProposedAction {
  const card = describeCoachMove(move, options);
  return { id, type: move.type, title: card.title, rationale: card.lines.join('\n'), payload: coachMovePayload(move), requiresConfirmation: true };
}

const LINK_ACTIONS = new Set(['log-meal', 'open-train', 'open-health', 'open-recovery', 'weekly', 'open-diet']);
const SAFE_HREFS = new Set<string>(Object.values(COACH_SCREENS).map((screen) => screen.href));

function safeHref(href: unknown): boolean {
  return typeof href === 'string' && (SAFE_HREFS.has(href) || readCoachMove('open-screen', { href }) !== null);
}

/** Drops anything the app couldn't do, and links to anywhere it doesn't know. */
export function sanitizeProposedActions(actions: CoachProposedAction[] | undefined): CoachProposedAction[] {
  const out: CoachProposedAction[] = [];
  for (const action of (actions ?? []).slice(0, 4)) {
    if (!action?.id || !action.title || !(COACH_ACTION_TYPES as readonly string[]).includes(action.type)) continue;
    const given = action.payload && typeof action.payload === 'object' ? action.payload : {};
    let payload: Record<string, unknown>;
    if (LINK_ACTIONS.has(action.type)) {
      payload = safeHref(given.href) ? { href: given.href } : {};
    } else {
      const move = readCoachMove(action.type, given);
      if (!move) continue;
      payload = coachMovePayload(move);
    }
    out.push({
      id: String(action.id).slice(0, 64),
      type: action.type,
      title: String(action.title).slice(0, 80),
      rationale: String(action.rationale ?? '').slice(0, 800),
      payload,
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
