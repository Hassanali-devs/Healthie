import { addDays, conditionCoachLines, journeyById, phaseForWeek, type CoachFacts } from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { getStreakSnapshot, listChallengeViews } from '@/src/gamification';
import { listRuns } from '@/src/run/db';
import { energyEstimate, GOAL_LABEL } from '@/src/ui/cinematic/narrative';
import { mealForNow } from '@/src/ui/food/foodText';
import { unitsOf } from '@/src/units/prefs';
import { listDecisions } from './coachCare';
import { messageDay, recentCards, recentSources, reminderWhen } from './coachChat';
import { isToldToCoach } from './coachMemory';
import { listCoachReminders } from './coachReminders';
import { formatLongDate, todayISO } from './dates';
import {
  firstPlanAcceptedAt,
  getActiveJourneyEnrollment,
  getActiveSession,
  getCoachMemoryByKey,
  getCurrentDietPlan,
  getDietPlanAdherence,
  getTargets,
  latestBp,
  latestGlucose,
  latestMedCheckIn,
  listCheckIns,
  listCoachMemories,
  listDailyAggregates,
  listFinishedWorkouts,
  listMeals,
  listMeasurements,
  listSleepLogs,
  listSnaps,
  listWeights,
  syncJourneyEnrollmentWeek,
  waterByDay,
  type CoachMessageRow,
  type Profile,
  type StoredPlan,
} from './db';
import { INTAKE_BRIEF_KEY } from './intakeBrief';
import { supplementFacts } from './labs';

/** Numbers that came from Apple Health or Health Connect. The coach hears that they exist, never what they are. */
const KEPT_ON_PHONE: Record<string, string> = {
  steps: 'Steps',
  active_energy: 'Calories burned',
  heart_rate: 'Heart rate',
  resting_heart_rate: 'Resting heart rate',
  hrv: 'Heart rate variability',
  blood_glucose: 'Glucose readings from their device',
};

/** Everything the phone knows that a coach would want to know, read fresh from the local logs. */
export async function loadCoachFacts(input: {
  db: SQLite.SQLiteDatabase;
  userId: string;
  profile: Profile | null;
  plan: StoredPlan | null;
  /** The chat so far, oldest first. */
  messages: CoachMessageRow[];
}): Promise<CoachFacts> {
  const { db, userId, profile, plan, messages } = input;
  const today = todayISO();
  const units = unitsOf(profile);
  const [
    diet,
    targets,
    active,
    workouts,
    meals,
    adherence,
    water,
    runs,
    checkIns,
    sleepLogs,
    imported,
    bp,
    glucose,
    meds,
    weights,
    measurements,
    streak,
    challenges,
    journey,
    snaps,
    memories,
    note,
    reminders,
    startedAt,
    decisions,
    care,
  ] = await Promise.all([
    getCurrentDietPlan(db, userId),
    getTargets(db, userId),
    getActiveSession(db, userId),
    listFinishedWorkouts(db, userId, addDays(today, -120)),
    listMeals(db, userId, addDays(today, -21), today),
    getDietPlanAdherence(db, userId, today),
    waterByDay(db, userId, addDays(today, -14), today),
    listRuns(db, userId, 10),
    listCheckIns(db, userId, 10),
    listSleepLogs(db, userId, 14),
    listDailyAggregates(db, userId, addDays(today, -7), today),
    latestBp(db, userId),
    latestGlucose(db, userId),
    latestMedCheckIn(db, userId),
    listWeights(db, userId),
    listMeasurements(db, userId),
    getStreakSnapshot(db, userId),
    listChallengeViews(db, userId),
    activeJourney(db, userId),
    listSnaps(db, userId, 8),
    listCoachMemories(db, userId, 200),
    getCoachMemoryByKey(db, userId, INTAKE_BRIEF_KEY),
    listCoachReminders(userId),
    firstPlanAcceptedAt(db, userId),
    listDecisions(db, userId, 12),
    supplementFacts(db, userId, profile),
  ]);

  const hideCalories = !!(profile?.hideCalorieTargets || targets?.hideCalories);
  const weightKg = weights.at(-1)?.weightKg ?? profile?.weightKg ?? null;
  const estimate = energyEstimate(profile && { ...profile, weightKg });
  const earlierWater = water.filter((day) => day.localDate !== today);
  // Newest first, and the last entry for a night is the one that counts.
  const sleeps = sleepLogs.filter((log, index) => sleepLogs.findIndex((other) => other.localDate === log.localDate) === index);

  return {
    today,
    units,
    person: {
      name: profile?.displayName?.trim() || null,
      sex: profile?.sex ?? null,
      ageYears: profile?.ageYears ?? null,
      heightCm: profile?.heightCm ?? null,
      weightKg: profile?.weightKg ?? null,
      targetWeightKg: profile?.targetWeightKg ?? null,
      timelineWeeks: profile?.timelineChosen ? profile.timelineWeeks : null,
      goal: profile?.goal ?? null,
      goalLabel: profile?.goal ? GOAL_LABEL[profile.goal] : null,
      experience: profile?.experience ?? null,
      daysPerWeek: profile?.daysPerWeek ?? null,
      sessionMinutes: profile?.sessionMinutes ?? null,
      equipment: profile?.equipment ?? [],
      limitationTags: profile?.limitationTags ?? [],
      conditionHints: conditionCoachLines(profile?.conditionIds ?? []),
      medications: (profile?.medications ?? []).map((item) => item.name),
      allergens: profile?.allergens ?? [],
      dietPattern: profile?.dietPattern ?? '',
      hideCalories,
      note,
    },
    startedOn: startedAt ? messageDay({ createdAt: startedAt }) : null,
    plan: plan?.plan ?? null,
    diet: diet?.plan ?? null,
    targets: { kcal: targets?.kcal ?? null, proteinG: targets?.proteinG ?? null },
    estimate: estimate?.status === 'estimate' ? { kcal: estimate.suggestedKcal, proteinG: estimate.proteinG } : null,
    activeSessionLabel: active?.label ?? null,
    sessions: workouts.map(({ localDate, label, exercises }) => ({ localDate, label, exercises })),
    meals: meals.map((meal) => ({
      localDate: meal.localDate,
      // Snap doesn't ask which meal it was, but the clock usually gives it away.
      mealType: meal.mealType === 'snap' && meal.createdAt ? mealForNow(new Date(meal.createdAt)) : meal.mealType,
      name: meal.foodName,
      grams: meal.grams,
      kcal: meal.kcal,
      proteinG: meal.proteinG,
      plannedRecipeId: meal.plannedRecipeId,
    })),
    plannedMealsDone: adherence.matchedSlots,
    water: {
      todayMl: water.find((day) => day.localDate === today)?.ml ?? 0,
      averageMl: earlierWater.length ? Math.round(earlierWater.reduce((sum, day) => sum + day.ml, 0) / earlierWater.length) : null,
    },
    runs: runs.map((run) => ({ localDate: run.localDate, title: run.title, meters: run.distanceM, ms: run.durationMs })),
    checkIns,
    sleeps: sleeps.map((log) => ({ localDate: log.localDate, hours: log.hours, quality: log.quality })),
    sleepLabel: sleepLabel(imported.find((row) => row.metric === 'sleep' && row.localDate === today)?.value, sleeps[0], today),
    bp: bp && { localDate: bp.localDate, systolic: bp.systolic, diastolic: bp.diastolic },
    glucose: glucose && { localDate: glucose.localDate, mgDl: glucose.mgDl, context: glucose.context },
    medsCheckedToday: meds?.localDate === today && meds.status === 'taken',
    keptOnPhone: Object.keys(KEPT_ON_PHONE)
      .filter((metric) => imported.some((row) => row.metric === metric && row.value > 0))
      .map((metric) => KEPT_ON_PHONE[metric]!),
    weights: weights.map((row) => ({ localDate: row.localDate, weightKg: row.weightKg })),
    measurements: measurements.slice(0, 5).map(({ localDate, waistCm, chestCm, hipsCm }) => ({ localDate, waistCm, chestCm, hipsCm })),
    streak: { current: streak.current, longest: streak.longest },
    challenges: challenges.filter((item) => item.enrollment?.state === 'active').map((item) => `${item.title}, ${item.progressLabel}`),
    journey,
    snaps: snaps.map((snap) => ({ localDate: snap.localDate, title: snap.title, verdict: snap.verdict, logged: snap.logged })),
    memories: memories
      .filter(isToldToCoach)
      .map((memory) => ({ key: memory.key, value: memory.value, kind: memory.kind, savedOn: messageDay({ createdAt: memory.updatedAt }) })),
    reminders: reminders.map((reminder) => `${reminder.text}: ${reminderWhen(reminder, today).toLowerCase()}`),
    cards: recentCards(messages, today, { units, hideCalories }),
    sources: recentSources(messages),
    coachChanges: [...decisions].reverse().map((row) => ({ localDate: todayISO(new Date(row.createdAt)), reason: row.reason, status: row.status })),
    labs: care.labs,
    supplements: care.supplements,
  };
}

function sleepLabel(importedHours: number | undefined, log: { localDate: string; hours: number } | undefined, today: string): string | null {
  if (importedHours && importedHours > 0) return `${Math.round(importedHours * 10) / 10} h last night`;
  if (!log) return null;
  if (log.localDate === today) return `${log.hours} h last night`;
  return `${log.hours} h on ${formatLongDate(log.localDate)}`;
}

async function activeJourney(db: SQLite.SQLiteDatabase, userId: string): Promise<CoachFacts['journey']> {
  const enrolled = await getActiveJourneyEnrollment(db, userId);
  const journey = enrolled && journeyById(enrolled.journeyId);
  if (!enrolled || !journey) return null;
  const current = (await syncJourneyEnrollmentWeek(db, userId, enrolled.id, journey.durationWeeks)) ?? enrolled;
  if (current.status !== 'active') return null;
  const phase = phaseForWeek(journey, current.currentWeek);
  return {
    id: journey.id,
    title: journey.title,
    week: current.currentWeek,
    durationWeeks: journey.durationWeeks,
    phase: phase?.name ?? null,
    focus: phase?.focus ?? null,
  };
}
