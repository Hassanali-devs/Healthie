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
