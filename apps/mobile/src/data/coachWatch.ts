import {
  adaptPlanForBody,
  addDays,
  coachMovePayload,
  estimateAdultEnergy,
  labConditionIds,
  maxHeartRate,
  roundTo,
  scheduledDay,
  trainingStatus,
  watchDecisions,
  type BodyCare,
  type WatchDecision,
  type WatchInput,
  type WatchRun,
} from '@flex/fitness-engine';
import { listRunHeart, listRuns } from '@/src/run/db';
import { runTypeById } from '@/src/run/workouts/catalog';
import { recommendRun } from '@/src/run/workouts/recommend';
import { energyInput } from '@/src/ui/cinematic/narrative';
import { createId } from './auth';
import { bodyCareOf } from './bodyCare';
import { addDecision, getCoachSettings, listDecisions, setCoachSetting, watchLog } from './coachCare';
import { previewCoachChange } from './coachChanges';
import type { CoachCard, CoachChangeUndo, CoachUndo } from './coachChat';
import { loadTrainingCalendar } from './calendar';
import { todayISO, weekdayIndex } from './dates';
import {
  acceptDietPlan,
  acceptPlan,
  addCoachTexts,
  getCurrentDietPlan,
  getCurrentPlan,
  getProfile,
  getTargets,
  listBpLogs,
  listCheckIns,
  listDailyAggregates,
  listGlucoseLogs,
  listWeights,
  refreshDietFollowUps,
  type Db,
  type Profile,
} from './db';
import { notifyCoachChange } from './coachNotes';
import { latestLabs } from './labs';
import { firstDietPlan } from './firstWeek';

/*
 * Flex Coach keeping watch. Runs on app open, after weigh-ins, runs, workouts, check-ins and profile changes.
 * The rules (fitness-engine/coachWatch) decide; this file gathers what they read and carries out what they decide.
 */

/** The card type for a change that isn't one of the chat coach's moves. */
export const COACH_UPDATE = 'coach-update';

const RUN_AREAS = new Set(['runs']);

/** Only one check at a time, so two triggers in a row can't make the same change twice. */
let running: Promise<WatchDecision[]> | null = null;

export type WatchTrigger = 'open' | 'weight' | 'run' | 'workout' | 'check-in' | 'profile' | 'daily';

export function coachKeepWatch(db: Db, userId: string, trigger: WatchTrigger = 'open'): Promise<WatchDecision[]> {
  if (running) return running;
  running = keepWatch(db, userId, trigger)
    .catch(() => [] as WatchDecision[])
    .finally(() => {
      running = null;
    });
  return running;
}

async function keepWatch(db: Db, userId: string, trigger: WatchTrigger): Promise<WatchDecision[]> {
  const today = todayISO();
  const [stored, settings, labs] = await Promise.all([getProfile(db, userId), getCoachSettings(db, userId), latestLabs(db, userId)]);
  if (!stored?.onboardingComplete) return [];
  // A report with a high HbA1c or fasting glucose counts like a condition: the meals turn carb-aware.
  const profile = { ...stored, conditionIds: labConditionIds(labs, stored.conditionIds) };
  // Opening the app looks once a day; anything the person just did looks right away.
  if (trigger === 'open' && settings.watchedOn === today) return [];
  const input = await gatherWatchInput(db, userId, profile, settings.fittedTo, today);
  const decisions = watchDecisions(input.watch);
  for (const decision of decisions) await carryOut(db, userId, profile, input.care, decision, settings.autoApply);
  // A plan fitted before the body check existed is taken as fitted to the standard level, once.
  if (!settings.fittedTo && !decisions.some((item) => item.rule === 'body')) {
    await setCoachSetting(db, userId, 'fittedTo', { signature: input.care.signature, conditionIds: profile.conditionIds });
  }
  await setCoachSetting(db, userId, 'watchedOn', today);
  return decisions;
}

/** Everything the rules read, from the phone's own records. */
export async function gatherWatchInput(
  db: Db,
  userId: string,
  profile: Profile,
  fittedTo: WatchInput['fittedTo'],
  today = todayISO(),
): Promise<{ watch: WatchInput; care: BodyCare }> {
  const monthAgo = addDays(today, -35);
  const [weights, targets, runs, calendar, checkIns, bp, glucose, resting, sleep, decisions] = await Promise.all([
    listWeights(db, userId),
    getTargets(db, userId),
    listRuns(db, userId, 30),
    loadTrainingCalendar(db, userId),
    listCheckIns(db, userId, 6),
    listBpLogs(db, userId, 20),
    listGlucoseLogs(db, userId, 20),
    listDailyAggregates(db, userId, monthAgo, today, 'resting_heart_rate'),
    listDailyAggregates(db, userId, addDays(today, -2), today, 'sleep'),
    listDecisions(db, userId),
  ]);
  const latest = weights.at(-1)?.weightKg ?? profile.weightKg;
  const care = bodyCareOf(profile, latest);
  const maxHr = maxHeartRate(profile.ageYears, Math.max(0, ...runs.map((run) => run.maxHr ?? 0)) || null);

  const watchRuns: WatchRun[] = [];
  for (const run of [...runs].reverse()) {
    if (run.status !== 'finished' || run.localDate < monthAgo) continue;
    const heart = run.avgHr ? await listRunHeart(db, run.id) : [];
    const easyTop = maxHr * 0.8;
    watchRuns.push({
      date: run.localDate,
      type: run.runType,
      hrAboveEasy: heart.length >= 5 ? heart.filter((sample) => sample.bpm > easyTop).length / heart.length : null,
      avgHr: run.avgHr,
      paceSecPerKm: run.distanceM >= 500 && run.kind !== 'indoor' ? (run.durationMs / run.distanceM) : null,
      durationMin: run.durationMs / 60_000,
    });
  }

  const pastDays = (count: number) => Array.from({ length: count }, (_, index) => addDays(today, -count + index));
  const runDays = new Set(calendar.runs.map((run) => run.date));
  const workouts = pastDays(7)
    .map((date) => ({ date, status: trainingStatus(calendar, date) }))
    .filter((day) => day.status === 'done' || day.status === 'missed')
    .map((day) => ({ date: day.date, done: day.status === 'done' }));
  const todayDay = scheduledDay(calendar, today);
  const trainingToday = todayDay?.kind === 'training' && trainingStatus(calendar, today) !== 'done';

  const runner = {
    goal: profile.goal,
    experience: profile.experience,
    conditionIds: profile.conditionIds,
    medicationIds: profile.medications.map((item) => item.id),
    limitationTags: profile.limitationTags,
    care: care.level,
  };
  const pick = recommendRun(runner, runs, 'outdoor', Date.now());
  const hardRunToday = !runDays.has(today) && !!runTypeById(pick.typeId)?.vigorous;

  const energy = energyInput({ ...profile, weightKg: latest });
  const estimate = energy ? estimateAdultEnergy(energy) : null;
  const kcalFloor = estimate && estimate.status !== 'unavailable' ? Math.max(1200, roundTo(estimate.bmr * 1.2, 0)) : 1200;
  const weightGoal = latest && profile.targetWeightKg ? (profile.targetWeightKg < latest - 0.5 ? 'lose' : profile.targetWeightKg > latest + 0.5 ? 'gain' : null) : null;

  return {
    care,
    watch: {
      today,
      weekday: weekdayIndex(today),
      body: { signature: care.signature, lowImpact: care.lowImpact, conditionIds: profile.conditionIds },
      fittedTo: fittedTo ?? { signature: 'standard:any', conditionIds: profile.conditionIds },
      weightGoal,
      weights: weights.map((row) => ({ date: row.localDate, kg: row.weightKg })),
      kcal: targets?.kcal ?? null,
      kcalFloor,
      hideCalories: !!(profile.hideCalorieTargets || targets?.hideCalories),
      runs: watchRuns,
      plannedRuns: calendar.plannedRuns.filter((run) => run.date < today && run.date >= addDays(today, -14)).map((run) => ({ date: run.date, done: runDays.has(run.date) })),
      workouts,
      checkIns: [...checkIns].reverse().map((row) => ({ date: row.localDate, energy: row.energy, soreness: row.soreness })),
      restingHr: resting.map((row) => ({ date: row.localDate, bpm: row.value })),
      sleep: sleep.map((row) => ({ date: row.localDate, hours: row.unit === 'min' ? row.value / 60 : row.value })),
      bp: bp.map((row) => ({ date: row.localDate, systolic: row.systolic, diastolic: row.diastolic })),
      glucose: glucose.map((row) => ({ date: row.localDate, mgDl: row.mgDl, fasting: row.context === 'fasting' })),
      trainingToday,
      hardRunToday,
      log: watchLog(decisions),
    },
  };
}

/** Makes the change (or offers it, when the person turned that off), logs it, and tells them in the chat. */
async function carryOut(db: Db, userId: string, profile: Profile, care: BodyCare, decision: WatchDecision, autoApply: boolean): Promise<void> {
  const id = createId();
  const log = (status: 'applied' | 'suggested') =>
    addDecision(db, userId, { id, rule: decision.rule, area: decision.area, key: decision.key, reason: decision.reason, seen: decision.seen, change: decision.change, status });
  const say = async (cards?: CoachCard[]) => {
    await addCoachTexts(db, userId, [decision.reason], cards?.length ? { cards } : null);
    await notifyCoachChange(db, userId, decision.reason);
  };
  const { change } = decision;

  if (change.kind === 'note') {
    await log('applied');
    await say();
    return;
  }

  if (change.kind === 'runs') {
    // Run picks are steered, never locked, so this one applies even with the switch off.
    await setCoachSetting(db, userId, 'runNudge', { nudge: change.nudge, until: change.until, reason: shortReason(decision), decisionId: id });
    await log('applied');
    await say([updateCard(id, runTitle(change.nudge), { decisionId: id })]);
    return;
  }

  if (change.kind === 'body') {
    const undo = await refitForBody(db, userId, profile, care, change.conditionsChanged);
    await setCoachSetting(db, userId, 'fittedTo', { signature: change.signature, conditionIds: profile.conditionIds });
    if (!undo) return;
    await log('applied');
    await say([updateCard(id, change.lowImpact ? 'Low-impact moves in your plan' : 'Plan refitted', { decisionId: id }, { change: undo, decisionId: id })]);
    return;
  }

  const payload = { ...coachMovePayload(change.move), decisionId: id };
  const preview = await previewCoachChange(db, userId, change.move.type, payload);
  if (!preview.ok) return;
  if (!autoApply) {
    await log('suggested');
    await say([{ id: createId(), type: change.move.type, title: preview.title, payload, status: 'open' }]);
    return;
  }
  const undo = await preview.apply();
  await log('applied');
  await say([{ id: createId(), type: change.move.type, title: preview.title, payload, status: 'done', undo: { ...undo, decisionId: id } }]);
}

/** Swaps jumping moves for low-impact ones (or back) and refits the meals when health details changed. */
async function refitForBody(db: Db, userId: string, profile: Profile, care: BodyCare, conditionsChanged: boolean): Promise<CoachChangeUndo | null> {
  const [training, diet, targets] = await Promise.all([getCurrentPlan(db, userId), getCurrentDietPlan(db, userId), getTargets(db, userId)]);
  const undo: CoachChangeUndo = {};
  let plan = training?.plan ?? null;
  if (training) {
    const adapted = adaptPlanForBody(training.plan, care.lowImpact, profile.limitationTags);
    if (adapted.plan !== training.plan) {
      const stored = await acceptPlan(db, userId, adapted.plan, 'Refitted by your coach');
      undo.plan = { was: training.id, now: stored.id };
      plan = adapted.plan;
    }
  }
  if (conditionsChanged && diet) {
    const next = firstDietPlan(profile, plan, { kcal: targets?.kcal ?? null, proteinG: targets?.proteinG ?? null });
    const stored = await acceptDietPlan(db, userId, next, 'Refitted by your coach');
    undo.diet = { was: diet.id, now: stored.id };
    await refreshDietFollowUps(db, userId);
  }
  return undo.plan || undo.diet ? undo : null;
}

function updateCard(cardId: string, title: string, payload: Record<string, unknown>, undo?: CoachUndo): CoachCard {
  return { id: cardId, type: COACH_UPDATE, title, payload, status: 'done', undo: undo ?? { decisionId: payload.decisionId as string } };
}

function runTitle(nudge: string): string {
  if (nudge === 'easier') return 'Gentler runs for now';
  if (nudge === 'step-up') return 'Runs step up';
  if (nudge === 'shorter') return 'Shorter runs for now';
  return 'Easy run today';
}

/** The first sentence, for the "Picked for you" card. */
function shortReason(decision: WatchDecision): string {
  const first = decision.reason.split(/(?<=\.)\s/)[0] ?? decision.reason;
  return RUN_AREAS.has(decision.area) && first.length <= 90 ? first.replace(/\.$/, '') : runTitle(decision.change.kind === 'runs' ? decision.change.nudge : '');
}
