import type { EnergyBalance } from './balance';
import type { CheckIn, CoachReply } from './insights';
import { coachReply as baseSafetyCoach } from './insights';
import type { WeeklyPlan } from './training';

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
};

const DOSE = [
  /dos(e|ing)/i,
  /how much insulin/i,
  /units of insulin/i,
  /change my (metformin|ozempic|mounjaro|wegovy)/i,
  /should i (stop|skip) (my )?med/i,
];

const ALLOWED_ACTION_TYPES = new Set([
  'log-meal',
  'open-train',
  'adjust-session',
  'open-health',
  'open-recovery',
  'weekly',
]);

/**
 * Conversational on-device coach. Safety gates always run first.
 * Speaks from local logs + health map — never diagnoses or doses.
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
      followUpQuestions: ['Want help planning a protein-forward meal instead?'],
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
  ].filter(Boolean);
  const healthLine = [
    ...(input.conditionHints ?? []).filter(Boolean).slice(0, 1),
    input.medicationNames?.length ? `Meds on file stay clinician-owned.` : null,
    input.medRhythmToday ? 'Meds rhythm checked in today.' : null,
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

  if (/how am i|this week|progress|doing/i.test(text)) {
    const sessionBit =
      input.plannedSessionsThisWeek > 0
        ? `You’ve completed ${input.completedSessionsThisWeek} of ${input.plannedSessionsThisWeek} planned sessions this week.`
        : `There’s no active weekly plan count to score yet.`;
    const mealBit =
      input.mealsLoggedToday === 0
        ? 'No meals are confirmed today — balance coaching is waiting on a log.'
        : `${input.mealsLoggedToday} meal item${input.mealsLoggedToday === 1 ? '' : 's'} logged today.`;
    const macroBit =
      input.macrosToday && input.mealsLoggedToday > 0
        ? ` Macros so far: ${Math.round(input.macrosToday.proteinG)}g protein, ${Math.round(input.macrosToday.carbsG)}g carbs, ${Math.round(input.macrosToday.fatG)}g fat.`
        : '';
    const balanceBit = input.balance && input.balance.status !== 'hidden' ? ` Fuel: ${input.balance.headline}.` : '';
    message = `${greet}${sessionBit} ${mealBit}${macroBit}${balanceBit} ${todayBit} ${healthLine} This is lifestyle coaching from your on-device logs — not a medical assessment.`;
    // Status check-ins stay conversational — no action-card dump.
  } else if (/meal|food|eat|calor|deficit|fuel|hungry|diet|protein/i.test(text)) {
    const balanceBit =
      input.balance && input.balance.targetKcal
        ? `${input.balance.headline} — ${input.balance.detail}`
        : 'No calorie target is saved, so I won’t invent one. Logging still works.';
    const allergenBit = input.allergens?.length
      ? ` Allergen filters on file: ${input.allergens.slice(0, 4).join(', ')}.`
      : '';
    const dietBit = input.dietPattern ? ` Diet pattern: ${input.dietPattern}.` : '';
    const proteinBit =
      input.macrosToday?.proteinTarget != null
        ? ` Protein so far ${Math.round(input.macrosToday.proteinG)}g vs ~${Math.round(input.macrosToday.proteinTarget)}g target.`
        : input.macrosToday
          ? ` Protein logged so far: ${Math.round(input.macrosToday.proteinG)}g.`
          : '';
    message = `${greet}${balanceBit}${proteinBit}${allergenBit}${dietBit} Snap a plate and confirm items before they hit the diary. ${healthLine}`;
    proposedActions.push({
      id: 'snap-meal',
      type: 'log-meal',
      title: 'Open Meal Snap',
      rationale: 'Photo drafts stay local until you confirm each food.',
      payload: { href: '/nutrition/scan' },
      requiresConfirmation: true,
    });
    followUps.push('Want a protein-forward plate idea using your allergen filters?');
  } else if (/workout|train|deload|session|lift|run|gym/i.test(text)) {
    if (input.latestCheckIn && input.latestCheckIn.energy <= 2) {
      message = `${greet}Energy is logged at ${input.latestCheckIn.energy}/5. A shorter session is reasonable — only if you accept a proposal. ${todayBit} ${healthLine}`;
      proposedActions.push({
        id: 'shorten-today',
        type: 'adjust-session',
        title: 'Shorten today’s session',
        rationale: 'Low check-in energy. Plan does not change until you confirm.',
        payload: { mode: 'shorten', maxExercises: 2, maxMinutes: 30 },
        requiresConfirmation: true,
      });
    } else if (input.activeSessionLabel) {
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
      const journeyBit = input.activeJourney
        ? ` You’re on “${input.activeJourney.title}” (week ${input.activeJourney.week}/${input.activeJourney.durationWeeks}${
            input.activeJourney.phaseName ? `, ${input.activeJourney.phaseName}` : ''
          }).`
        : '';
      message = `${greet}Training sits at ${input.completedSessionsThisWeek}/${input.plannedSessionsThisWeek || '—'} this week${
        input.goalLabel ? ` with a ${input.goalLabel.toLowerCase()} focus` : ''
      }.${journeyBit} ${todayBit} Open Train when you’re ready — I won’t invent wearable readiness. ${healthLine}`;
      proposedActions.push({
        id: 'open-train',
        type: 'open-train',
        title: input.activeJourney ? 'Open your journey' : 'Open today’s training',
        rationale: input.activeJourney
          ? 'Continue the enrolled multi-week journey.'
          : 'Jump to your plan or program catalog.',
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
        : 'No vitals are logged yet on this device. '
    }I can help you remember to log sleep, BP, or glucose — I won’t invent wearable reads or interpret them as a diagnosis. ${healthLine}`;
    proposedActions.push({
      id: 'log-vitals',
      type: 'open-health',
      title: 'Open health map',
      rationale: 'Manual vitals stay local until a native sync exists.',
      payload: { href: '/settings/health' },
      requiresConfirmation: true,
    });
    followUps.push('Log sleep', 'Meds rhythm check');
  } else if (/meds? rhythm|did i take|medication reminder/i.test(text)) {
    message = `${greet}${
      input.medRhythmToday
        ? 'You already logged a meds rhythm check-in today. '
        : 'No meds rhythm check-in yet today. '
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
        : 'No recovery check-in is saved yet.';
    message = `${greet}${check} ${todayBit} ${healthLine} Log a fresh check-in before we rewrite readiness.`;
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
    // No action cards or chip spam on a hello.
  } else {
    const fuelBit = input.balance?.headline ? ` Fuel-wise, ${input.balance.headline.toLowerCase()}.` : '';
    const sessionBit =
      input.plannedSessionsThisWeek > 0
        ? `You’re at ${input.completedSessionsThisWeek} of ${input.plannedSessionsThisWeek} sessions this week.`
        : `We don’t have a weekly session count locked in yet.`;
    message = `${name ? `${name} — ` : ''}${sessionBit}${
      input.mealsLoggedToday > 0 ? ` ${input.mealsLoggedToday} meal${input.mealsLoggedToday === 1 ? '' : 's'} logged today.` : ' No meals logged yet today.'
    }${fuelBit} ${todayBit} What’s on your mind — training, food, or recovery?`.replace(/\s+/g, ' ').trim();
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
  if (input.latestSleepLabel || input.latestBpLabel || input.latestGlucoseLabel) score += 1;
  if (score >= 4) return 'high';
  if (score >= 2) return 'medium';
  return 'low';
}

/** Offline / fallback hello — should feel like a person, never a capability brochure. */
function humanGreeting(input: CoachContext, name: string, todayBit: string): string {
  const hour = new Date().getHours();
  const timeHi =
    hour < 12 ? 'Morning' : hour < 17 ? 'Hey' : hour < 22 ? 'Evening' : 'Hey';
  const open = name ? `${timeHi} ${name}` : timeHi === 'Hey' ? 'Hey' : `${timeHi}`;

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
    input.latestCheckIn &&
    (input.latestCheckIn.energy <= 2 || input.latestCheckIn.soreness >= 4 || input.latestCheckIn.stress >= 4)
      ? `last check-in looked a bit heavy (energy ${input.latestCheckIn.energy}/5)`
      : null;
  const memory = (input.memoryNotes ?? []).find(Boolean)?.replace(/\.$/, '');

  const detail = [check, sessionLine, mealLine, planLine].filter(Boolean)[0] ?? mealLine;
  const remember = memory ? ` Still remembering: ${memory}.` : '';
  const ask =
    input.mealsLoggedToday === 0 && input.plannedSessionsThisWeek > 0
      ? 'Want to start with food or training?'
      : input.todayPlan?.kind === 'training'
        ? 'You diving into the session, or something else on your mind?'
        : 'What’s on your mind?';

  return `${open} — good to hear from you. ${detail.charAt(0).toUpperCase()}${detail.slice(1)}.${remember} ${ask}`.replace(
    /\s+/g,
    ' ',
  );
}

/** Deterministic plan patch for shorten proposals. */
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

  // Broken / truncated JSON: pull the "message":"..." value with a string matcher.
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

  // Cut off any leaked schema tail, even mid-sentence. Use the earliest cut > 0.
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

  // Remove wrappers like message": "Hello or {"message":"Hello
  text = text
    .replace(/^[\s{,]*(?:```(?:json)?\s*)?/i, '')
    .replace(/^["']?message["']?\s*[:=]\s*/i, '')
    .replace(/^["']+/, '')
    .replace(/["'\s,}\]]+$/g, '')
    .trim();

  if (!text || looksLikeCoachSchemaJunk(text)) {
    // Last pass: if junk remains, try extraction again on the original raw input only.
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
  mealDaysLogged: number;
  daysInRange: number;
  conditionIds?: string[];
  avgKcal?: number | null;
  targetKcal?: number | null;
  avgSleepHours?: number | null;
  medCheckIns?: number | null;
  glucoseLogs?: number | null;
}): WeeklyHealthReview {
  const coverage = input.plannedSessions > 0 ? input.completedSessions / input.plannedSessions : null;
  const mealRatio = input.daysInRange > 0 ? input.mealDaysLogged / input.daysInRange : null;
  const bullets: string[] = [];
  if (coverage != null) bullets.push(`Training coverage ${Math.round(coverage * 100)}% (${input.completedSessions}/${input.plannedSessions}).`);
  else bullets.push('No planned sessions to score this week.');
  if (mealRatio != null) bullets.push(`Meals logged on ${input.mealDaysLogged} of ${input.daysInRange} days.`);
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
        : 'Diabetes-aware tip: keep after-meal walks as a habit — not a glucose reading.',
    );
  }

  const strong = (coverage ?? 0) >= 0.7 && (mealRatio ?? 0) >= 0.4;
  return {
    title: strong ? 'Solid week on the board' : 'This week’s health review',
    summary: strong
      ? 'Training and fuel both showed up. Keep the streak honest — not perfect.'
      : 'A clear picture from what you actually logged. Gaps are invitations, not failures.',
    bullets: bullets.slice(0, 5),
    ctaLabel: 'Ask the coach',
    ctaHref: '/(tabs)/coach',
  };
}
