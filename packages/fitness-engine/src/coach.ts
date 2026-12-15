import type { EnergyBalance } from './balance';
import type { CheckIn, CoachReply } from './insights';
import { coachReply as baseSafetyCoach } from './insights';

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
};

const DOSE = [/dos(e|ing)/i, /how much insulin/i, /units of insulin/i, /change my (metformin|ozempic|mounjaro|wegovy)/i, /should i (stop|skip) (my )?med/i];

/**
 * Conversational on-device coach. Safety gates always run first.
 * Speaks from local logs + health map — never diagnoses or doses.
 */
export function coachConversation(input: CoachContext): CoachReply {
  const gated = baseSafetyCoach(input);
  if (gated.safety.level === 'urgent' || gated.safety.level === 'caution') {
    // Keep injury caution; for dosing questions override below.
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
  const coverage: CoachReply['dataCoverage'] = input.latestCheckIn && input.mealsLoggedToday > 0 ? 'medium' : 'low';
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
  ]
    .filter(Boolean)
    .join(' ');

  const proposedActions: CoachReply['proposedActions'] = [];
  const followUps: string[] = [];
  let message = '';

  const text = input.message.toLowerCase();

  if (/how am i|this week|progress|doing/i.test(text)) {
    const sessionBit =
      input.plannedSessionsThisWeek > 0
        ? `You’ve completed ${input.completedSessionsThisWeek} of ${input.plannedSessionsThisWeek} planned sessions this week.`
        : `There’s no active weekly plan count to score yet.`;
    const mealBit =
      input.mealsLoggedToday === 0
        ? 'No meals are confirmed today — balance coaching is waiting on a log.'
        : `${input.mealsLoggedToday} meal item${input.mealsLoggedToday === 1 ? '' : 's'} logged today.`;
    const balanceBit = input.balance && input.balance.status !== 'hidden' ? ` Fuel: ${input.balance.headline}.` : '';
    message = `${greet}${sessionBit} ${mealBit}${balanceBit} ${healthLine} This is lifestyle coaching from your on-device logs — not a medical assessment.`;
    if (input.mealsLoggedToday === 0) {
      proposedActions.push({
        id: 'snap-meal',
        type: 'log-meal',
        title: 'Snap or log a meal',
        rationale: 'A confirmed meal unlocks today’s energy balance.',
        requiresConfirmation: true,
      });
    }
    if (!input.latestCheckIn) followUps.push('Want a quick energy / soreness / stress check-in?');
  } else if (/meal|food|eat|calor|deficit|fuel|hungry|diet/i.test(text)) {
    const balanceBit =
      input.balance && input.balance.targetKcal
        ? `${input.balance.headline} — ${input.balance.detail}`
        : 'No calorie target is saved, so I won’t invent one. Logging still works.';
    message = `${greet}${balanceBit} Snap a plate and confirm items before they hit the diary. ${healthLine}`;
    proposedActions.push({
      id: 'snap-meal',
      type: 'log-meal',
      title: 'Open Meal Snap',
      rationale: 'Photo drafts stay local until you confirm each food.',
      requiresConfirmation: true,
    });
    followUps.push('Want a protein-forward plate idea using your allergen filters?');
  } else if (/workout|train|deload|session|lift|run/i.test(text)) {
    if (input.latestCheckIn && input.latestCheckIn.energy <= 2) {
      message = `${greet}Energy is logged at ${input.latestCheckIn.energy}/5. A shorter session is reasonable — only if you accept a proposal. ${healthLine}`;
      proposedActions.push({
        id: 'shorten-today',
        type: 'adjust-session',
        title: 'Shorten today’s session',
        rationale: 'Low check-in energy. Plan does not change until you confirm.',
        requiresConfirmation: true,
      });
    } else {
      message = `${greet}Training sits at ${input.completedSessionsThisWeek}/${input.plannedSessionsThisWeek || '—'} this week${
        input.goalLabel ? ` with a ${input.goalLabel.toLowerCase()} focus` : ''
      }. Open Train when you’re ready — I won’t invent wearable readiness. ${healthLine}`;
      proposedActions.push({
        id: 'open-train',
        type: 'open-train',
        title: 'Open today’s training',
        rationale: 'Jump to your plan or program catalog.',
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
      requiresConfirmation: true,
    });
  } else if (/hello|hi\b|hey|good morning|good evening/i.test(text)) {
    message = `${greet || 'Hey — '}I’m your FORMIQ coach. Ask about this week’s training, today’s fuel balance, or habits around your health map. I won’t dose meds or diagnose.`;
    followUps.push('How am I doing this week?', 'What should I eat next?');
  } else {
    // Richer default than the old single template.
    message = `${greet}I heard you. From this device: you completed ${input.completedSessionsThisWeek} of ${input.plannedSessionsThisWeek} planned sessions this week, ${input.mealsLoggedToday} meals today${
      input.balance?.headline ? `, fuel says “${input.balance.headline}”` : ''
    }. ${healthLine} Ask about training, meals, or recovery and I’ll stay inside lifestyle coaching.`;
    if (input.mealsLoggedToday === 0) {
      proposedActions.push({
        id: 'snap-meal',
        type: 'log-meal',
        title: 'Log a meal',
        rationale: 'Fuel guidance improves after the first confirmed log.',
        requiresConfirmation: true,
      });
    }
  }

  return {
    message: message.trim(),
    observations: gated.observations,
    dataCoverage: coverage,
    confidence: coverage === 'medium' ? 'medium' : 'low',
    safety: { level: 'normal' },
    proposedActions,
    followUpQuestions: followUps.slice(0, 2),
  };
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
