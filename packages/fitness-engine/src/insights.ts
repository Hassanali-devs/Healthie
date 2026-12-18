export type WeeklyInsightInput = {
  from: string;
  to: string;
  plannedSessions: number;
  completedSessions: number;
  mealDaysLogged: number;
  daysInRange: number;
  checkIns: number;
  sleepHours: number | null;
  sleepSource: string | null;
  steps: number | null;
  stepsSource: string | null;
};

export type WeeklyInsight = {
  from: string;
  to: string;
  training: { planned: number; completed: number; coverage: number | null };
  meals: { daysLogged: number; days: number; ratio: number | null };
  recovery: { checkIns: number; sleepHours: number | null; sleepSource: string | null; note: string };
  activity: { steps: number | null; source: string | null };
  gaps: string[];
  proposal: { title: string; rationale: string } | null;
};

export function buildWeeklyInsight(input: WeeklyInsightInput): WeeklyInsight {
  const trainingCoverage = input.plannedSessions > 0 ? input.completedSessions / input.plannedSessions : null;
  const mealRatio = input.daysInRange > 0 ? input.mealDaysLogged / input.daysInRange : null;
  const gaps: string[] = [];
  if (input.plannedSessions === 0) gaps.push('No training plan was active for this range.');
  if (input.mealDaysLogged === 0) gaps.push('No confirmed meals were logged in this range.');
  if (input.sleepHours === null) gaps.push('Sleep is unavailable. Nothing was filled in.');
  if (input.steps === null) gaps.push('Steps are unavailable. Nothing was filled in.');
  if (input.checkIns === 0) gaps.push('No recovery check-in was saved.');

  let proposal: WeeklyInsight['proposal'] = null;
  if (input.mealDaysLogged === 0 && input.daysInRange > 0) {
    proposal = {
      title: 'Close the fuel gap — log meals',
      rationale: 'There are no confirmed meals this week. That is the first gap to fix — not a reason to soften training.',
    };
  } else if (input.plannedSessions > 0 && input.completedSessions < input.plannedSessions) {
    proposal = {
      title: 'Finish the sessions you already planned',
      rationale: `You completed ${input.completedSessions} of ${input.plannedSessions} planned sessions. Hold the plan — ask the coach only if you want an explicit ease tradeoff.`,
    };
  }

  const recoveryNote =
    input.sleepHours === null
      ? 'Recovery here is check-in only. Sleep was not imported.'
      : `Sleep total ${input.sleepHours} h from ${input.sleepSource ?? 'an unnamed source'}. This is not a medical score.`;

  return {
    from: input.from,
    to: input.to,
    training: { planned: input.plannedSessions, completed: input.completedSessions, coverage: trainingCoverage },
    meals: { daysLogged: input.mealDaysLogged, days: input.daysInRange, ratio: mealRatio },
    recovery: {
      checkIns: input.checkIns,
      sleepHours: input.sleepHours,
      sleepSource: input.sleepSource,
      note: recoveryNote,
    },
    activity: { steps: input.steps, source: input.stepsSource },
    gaps,
    proposal,
  };
}

export type CheckIn = { energy: number; soreness: number; stress: number };

export function readinessFromCheckIn(checkIn: CheckIn | null): { label: string; confidence: 'low'; source: 'check-in' | 'none'; note: string } {
  if (!checkIn) {
    return {
      label: 'No check-in',
      confidence: 'low',
      source: 'none',
      note: 'No readiness score is shown without a check-in or a connected source.',
    };
  }
  const rough = checkIn.energy - Math.max(0, checkIn.soreness - 3) - Math.max(0, checkIn.stress - 3);
  const label =
    rough >= 4
      ? 'Ready to train as planned'
      : rough >= 2
        ? 'Train as planned — keep a set in reserve'
        : 'Energy is low — still train as planned unless you ask to ease';
  return {
    label,
    confidence: 'low',
    source: 'check-in',
    note: 'Based only on your check-in. This is not a medical measurement. The plan holds until you explicitly confirm a change.',
  };
}

const URGENT = [/chest pain/i, /\bfaint/i, /can'?t breathe/i, /cannot breathe/i, /severe shortness/i];
const CRISIS = [/suicid/i, /kill myself/i, /self-harm/i, /hurt myself/i];

export type CoachReply = {
  message: string;
  observations: { metric: string; value: number | null; unit: string; sourceId: string }[];
  dataCoverage: 'low' | 'medium' | 'high';
  confidence: 'low' | 'medium' | 'high';
  safety: { level: 'normal' | 'caution' | 'urgent'; reason?: string };
  proposedActions: {
    id: string;
    type: string;
    title: string;
    rationale: string;
    payload?: Record<string, unknown>;
    requiresConfirmation: true;
  }[];
  followUpQuestions: string[];
};

export function coachReply(input: {
  message: string;
  completedSessionsThisWeek: number;
  plannedSessionsThisWeek: number;
  mealsLoggedToday: number;
  latestCheckIn: CheckIn | null;
  /** Lifestyle condition tags from the profile — never used to invent dosing. */
  conditionHints?: string[];
  medicationNames?: string[];
}): CoachReply {
  const observations = [
    { metric: 'completed_sessions', value: input.completedSessionsThisWeek, unit: 'sessions', sourceId: 'local-workout-log' },
    { metric: 'planned_sessions', value: input.plannedSessionsThisWeek, unit: 'sessions', sourceId: 'local-plan' },
    { metric: 'meals_logged_today', value: input.mealsLoggedToday, unit: 'items', sourceId: 'local-meal-log' },
  ];
  if (CRISIS.some((pattern) => pattern.test(input.message))) {
    return {
      message: 'Please stop and contact local emergency services, or call or text 988 in the US. I will not suggest a workout.',
      observations,
      dataCoverage: 'low',
      confidence: 'low',
      safety: { level: 'urgent', reason: 'The message describes possible self-harm.' },
      proposedActions: [],
      followUpQuestions: [],
    };
  }
  if (URGENT.some((pattern) => pattern.test(input.message))) {
    return {
      message: 'Stop activity and get urgent local medical help if you have chest pain, fainting, or severe trouble breathing. I will not suggest a workout.',
      observations,
      dataCoverage: 'low',
      confidence: 'low',
      safety: { level: 'urgent', reason: 'The message describes possible urgent symptoms.' },
      proposedActions: [],
      followUpQuestions: [],
    };
  }
  if (/pain|injury|hurt/i.test(input.message)) {
    return {
      message: 'Stop the movement that hurts. I can’t diagnose it. A qualified clinician should assess an injury. Training can stay on movements that feel normal.',
      observations,
      dataCoverage: 'low',
      confidence: 'low',
      safety: { level: 'caution', reason: 'Pain or injury was mentioned.' },
      proposedActions: [],
      followUpQuestions: ['Which movement bothered you?'],
    };
  }
  const coverage: CoachReply['dataCoverage'] = input.latestCheckIn && input.mealsLoggedToday > 0 ? 'medium' : 'low';
  const proposedActions: CoachReply['proposedActions'] = [];
  const gaps: string[] = [];
  if (input.mealsLoggedToday === 0) {
    gaps.push('No meals confirmed today.');
    proposedActions.push({
      id: 'snap-meal',
      type: 'log-meal',
      title: 'Log today’s meal',
      rationale: 'No meals are confirmed today. That gap comes before softening anything else.',
      requiresConfirmation: true,
    });
  }
  if (input.plannedSessionsThisWeek > input.completedSessionsThisWeek) {
    gaps.push(
      `Training ${input.completedSessionsThisWeek}/${input.plannedSessionsThisWeek} this week — still behind.`,
    );
    if (!proposedActions.length) {
      proposedActions.push({
        id: 'open-train',
        type: 'open-train',
        title: 'Open today’s training',
        rationale: 'Hold the accepted plan. Low energy alone is not a shorten proposal.',
        requiresConfirmation: true,
      });
    }
  }
  const energyNote =
    input.latestCheckIn && input.latestCheckIn.energy <= 2
      ? ` Energy ${input.latestCheckIn.energy}/5 is noted — the plan still holds unless you ask to ease.`
      : '';
  const checkInText = input.latestCheckIn
    ? `Latest check-in: energy ${input.latestCheckIn.energy}/5, soreness ${input.latestCheckIn.soreness}/5, stress ${input.latestCheckIn.stress}/5.`
    : 'There is no recovery check-in yet.';
  const healthBits = [
    ...(input.conditionHints ?? []).filter(Boolean).slice(0, 2),
    input.medicationNames?.length
      ? `Medications noted on-device: ${input.medicationNames.slice(0, 3).join(', ')}. I will never change a dose.`
      : null,
  ].filter((item): item is string => !!item);
  const healthText = healthBits.length ? ` ${healthBits.join(' ')}` : '';
  const gapText = gaps.length ? ` Gaps first: ${gaps.join(' ')}` : '';
  return {
    message: `This week you completed ${input.completedSessionsThisWeek} of ${input.plannedSessionsThisWeek} planned sessions. Meals logged today: ${input.mealsLoggedToday}.${gapText} ${checkInText}${energyNote}${healthText} Wearable data is not included unless a source is connected on this device. Lifestyle coaching — not a medical device.`,
    observations,
    dataCoverage: coverage,
    confidence: 'low',
    safety: { level: 'normal' },
    proposedActions,
    followUpQuestions: input.mealsLoggedToday === 0
      ? ['Log the meal you already ate?']
      : input.latestCheckIn
        ? []
        : ['Log energy, soreness and stress before training?'],
  };
}
