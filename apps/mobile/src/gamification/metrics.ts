import { exerciseById } from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import type { AchievementId } from '../brand';
import { achievementCatalog } from '../brand';
import { getCurrentPlan, getProfile, personalRecords } from '../data/db';
import { todayISO } from '../data/dates';
import { countEvents, getStreakSnapshot, listChallengeEnrollments, listEventDates } from './store';
import { addLocalDays, consecutiveStreak, longestRun, xpFromQualifyingDays } from './streakMath';

type Db = SQLite.SQLiteDatabase;

const MOBILITY_IDS = new Set([
  'bird-dog',
  'dead-bug',
  'plank',
  'side-plank',
  'band-pull-apart',
  'face-pull',
  'good-morning',
  'wall-sit',
  'glute-bridge',
]);

const CARDIO_IDS = new Set(['jumping-jack', 'mountain-climber']);

const MORNING_START = 5;
const MORNING_END = 11;

type CatalogEntry = {
  id: string;
  target: number;
  title: string;
  category: string;
  unlockRule: string;
  unit: string;
  number: number;
  optional?: boolean;
};

export function catalogById(): Map<AchievementId, CatalogEntry> {
  const map = new Map<AchievementId, CatalogEntry>();
  for (const entry of achievementCatalog as CatalogEntry[]) {
    map.set(entry.id as AchievementId, entry);
  }
  return map;
}

async function completedSessionRows(db: Db, userId: string) {
  return db.getAllAsync<{ id: string; local_date: string; started_at: string; finished_at: string | null; label: string }>(
    `SELECT id, local_date, started_at, finished_at, label FROM workout_sessions
     WHERE user_id = ? AND status = 'completed' ORDER BY local_date ASC`,
    userId,
  );
}

async function finishedRunDates(db: Db, userId: string): Promise<string[]> {
  const rows = await db.getAllAsync<{ local_date: string }>(`SELECT local_date FROM run_sessions WHERE user_id = ? AND status = 'finished'`, userId);
  return rows.map((row) => row.local_date);
}

async function sessionExerciseIds(db: Db, sessionId: string): Promise<string[]> {
  const rows = await db.getAllAsync<{ exercise_id: string }>(
    'SELECT exercise_id FROM session_exercises WHERE session_id = ?',
    sessionId,
  );
  return rows.map((row) => row.exercise_id);
}

async function sessionHasCompletedEquipment(db: Db, sessionId: string, equipment: string): Promise<boolean> {
  const ids = await sessionExerciseIds(db, sessionId);
  for (const id of ids) {
    const exercise = exerciseById(id);
    if (!exercise) continue;
    if (exercise.equipment.includes(equipment as never)) {
      const set = await db.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) AS count FROM workout_sets ws
         JOIN session_exercises se ON se.id = ws.session_exercise_id
         WHERE se.session_id = ? AND se.exercise_id = ? AND ws.completed_at IS NOT NULL`,
        sessionId,
        id,
      );
      if ((set?.count ?? 0) > 0) return true;
    }
  }
  return false;
}

async function isPowerSession(db: Db, sessionId: string): Promise<boolean> {
  const blocks = await db.getAllAsync<{ id: string; target_sets: number }>(
    'SELECT id, target_sets FROM session_exercises WHERE session_id = ?',
    sessionId,
  );
  if (blocks.length === 0) return false;
  for (const block of blocks) {
    const done = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM workout_sets WHERE session_exercise_id = ? AND completed_at IS NOT NULL',
      block.id,
    );
    if ((done?.count ?? 0) < block.target_sets) return false;
  }
  return true;
}

function isMobilitySession(exerciseIds: string[]): boolean {
  if (exerciseIds.length === 0) return false;
  const mobility = exerciseIds.filter((id) => MOBILITY_IDS.has(id)).length;
  return mobility / exerciseIds.length >= 0.6;
}

function isCardioSession(exerciseIds: string[]): boolean {
  if (exerciseIds.length === 0) return false;
  const cardio = exerciseIds.filter((id) => CARDIO_IDS.has(id) || exerciseById(id)?.pattern === 'cardio').length;
  return cardio / exerciseIds.length >= 0.5;
}

function isStrengthSession(exerciseIds: string[]): boolean {
  if (exerciseIds.length === 0) return false;
  return !isMobilitySession(exerciseIds) && !isCardioSession(exerciseIds);
}

function localHourFromIso(iso: string): number {
  return new Date(iso).getHours();
}

async function distinctDates(db: Db, sql: string, ...params: (string | number)[]): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(sql, ...params);
  return row?.count ?? 0;
}

export async function collectQualifyingDates(db: Db, userId: string): Promise<Set<string>> {
  const dates = new Set<string>();
  const sessions = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM workout_sessions WHERE user_id = ? AND status = 'completed'`,
    userId,
  );
  for (const row of sessions) dates.add(row.local_date);
  for (const date of await finishedRunDates(db, userId)) dates.add(date);

  const checkIns = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM recovery_checkins WHERE user_id = ?`,
    userId,
  );
  for (const row of checkIns) dates.add(row.local_date);

  for (const date of await listEventDates(db, userId, ['rest_day_confirmed', 'movement_logged'])) {
    dates.add(date);
  }
  return dates;
}

export async function computeStreakAndXp(db: Db, userId: string): Promise<{
  current: number;
  longest: number;
  lastQualifyingDate: string | null;
  xp: number;
  paused: boolean;
  qualifyingDates: Set<string>;
}> {
  const prior = await getStreakSnapshot(db, userId);
  const qualifyingDates = await collectQualifyingDates(db, userId);
  const today = todayISO();
  const { current, last } = consecutiveStreak(qualifyingDates, today, prior.paused);
  const longest = Math.max(prior.longest, longestRun(qualifyingDates), current);
  const { xp } = xpFromQualifyingDays(qualifyingDates.size);

  return {
    current,
    longest,
    lastQualifyingDate: last,
    xp,
    paused: prior.paused,
    qualifyingDates,
  };
}

export async function computeAllMetrics(db: Db, userId: string): Promise<Record<AchievementId, number>> {
  const sessions = await completedSessionRows(db, userId);
  const runDates = await finishedRunDates(db, userId);
  const workoutCount = sessions.length;
  const streak = await computeStreakAndXp(db, userId);

  let barbellSessions = 0;
  let kettlebellSessions = 0;
  let strengthSessions = 0;
  let powerSessions = 0;
  let mobilitySessions = 0;
  let runSessions = runDates.length;
  let morningDays = new Set<string>();
  let timeWellSpent = 0;

  const profile = await getProfile(db, userId);
  const sessionCap = profile?.sessionMinutes ?? 60;

  for (const session of sessions) {
    const exerciseIds = await sessionExerciseIds(db, session.id);
    if (await sessionHasCompletedEquipment(db, session.id, 'barbell')) barbellSessions += 1;
    if (await sessionHasCompletedEquipment(db, session.id, 'kettlebell')) kettlebellSessions += 1;
    if (isStrengthSession(exerciseIds)) strengthSessions += 1;
    if (await isPowerSession(db, session.id)) powerSessions += 1;
    if (isMobilitySession(exerciseIds)) mobilitySessions += 1;
    if (isCardioSession(exerciseIds) || session.label.toLowerCase().includes('run')) runSessions += 1;

    const hour = localHourFromIso(session.started_at);
    if (hour >= MORNING_START && hour <= MORNING_END) morningDays.add(session.local_date);

    if (session.finished_at && session.started_at) {
      const minutes = (new Date(session.finished_at).getTime() - new Date(session.started_at).getTime()) / 60000;
      if (minutes > 0 && minutes <= sessionCap * 1.35) timeWellSpent += 1;
    }
  }

  const records = await personalRecords(db, userId);
  const personalBest = workoutCount >= 2 && records.length > 0 ? 1 : 0;

  const hydrationDays = await distinctDates(
    db,
    'SELECT COUNT(DISTINCT local_date) AS count FROM hydration_logs WHERE user_id = ?',
    userId,
  );
  const foodDays = await distinctDates(
    db,
    'SELECT COUNT(DISTINCT local_date) AS count FROM meal_items WHERE user_id = ?',
    userId,
  );
  const proteinDays = await distinctDates(
    db,
    'SELECT COUNT(DISTINCT local_date) AS count FROM meal_items WHERE user_id = ? AND protein_g > 0',
    userId,
  );
  const sleepDays = await distinctDates(
    db,
    'SELECT COUNT(DISTINCT local_date) AS count FROM sleep_logs WHERE user_id = ?',
    userId,
  );
  const recoveryDays = await distinctDates(
    db,
    'SELECT COUNT(DISTINCT local_date) AS count FROM recovery_checkins WHERE user_id = ?',
    userId,
  );

  const planAccepts = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM plans WHERE user_id = ? AND accepted_at IS NOT NULL`,
    userId,
  );

  const health = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM health_status WHERE user_id = ? AND state IN ('available', 'noData')`,
    userId,
  );

  const enrollments = await listChallengeEnrollments(db, userId);
  const completedChallenges = enrollments.filter((row) => row.state === 'completed');
  const ironChain = completedChallenges.some((row) => row.challengeId === 'strength-consistency') ? 1 : 0;

  const recipeSaved = await countEvents(db, userId, 'recipe_saved');
  const goals = await countEvents(db, userId, 'behavior_goal_completed');
  const programs = await countEvents(db, userId, 'program_completed');
  const weekPlans = await countEvents(db, userId, 'week_plan_completed');
  const mealPlans = await countEvents(db, userId, 'meal_plan_confirmed', { distinctDates: true });
  // meal-prep uses weeks — count distinct ISO weeks via events; approximate with distinct dates/7 ceil and raw count
  const mealPlanWeeks = await countEvents(db, userId, 'meal_plan_confirmed');
  const weeklyReports = await countEvents(db, userId, 'weekly_report_viewed');
  const restConfirms = await countEvents(db, userId, 'rest_day_confirmed');
  const movementDays = new Set<string>([
    ...sessions.map((s) => s.local_date),
    ...runDates,
    ...(await listEventDates(db, userId, ['movement_logged'])),
  ]);

  // locked-in / weekly plan completion heuristic
  let lockedIn = weekPlans;
  const plan = await getCurrentPlan(db, userId);
  if (plan && weekPlans === 0) {
    const trainingDays = plan.plan.days.filter((day) => day.kind === 'training');
    const restDays = plan.plan.days.filter((day) => day.kind !== 'training');
    const sessionDates = new Set(sessions.map((s) => s.local_date));
    // Check most recent Monday-start week covered by sessions matching weekday labels is hard;
    // instead: if user completed >= training day count sessions in last 7 local days and rest confirms cover rest days.
    const today = todayISO();
    const last7 = new Set(Array.from({ length: 7 }, (_, i) => addLocalDays(today, -i)));
    const trained = [...sessionDates].filter((d) => last7.has(d)).length;
    const rested = restConfirms + recoveryDays;
    if (trainingDays.length > 0 && trained >= trainingDays.length && rested >= Math.min(1, restDays.length)) {
      lockedIn = Math.max(lockedIn, 1);
    }
  }

  const calendarDays = streak.qualifyingDates.size;

  const completedPrograms = Math.max(programs, lockedIn >= 1 ? 1 : 0);

  const metrics: Record<string, number> = {
    'first-spark': Math.min(workoutCount, 1),
    'on-fire': streak.current,
    unstoppable: streak.current,
    'early-rise': morningDays.size,
    'iron-mode': strengthSessions,
    'barbell-club': barbellSessions,
    'kettlebell-club': kettlebellSessions,
    'personal-best': personalBest,
    'power-session': powerSessions,
    'peak-performer': completedPrograms >= 1 ? 1 : 0,
    'goal-crusher': goals >= 1 ? 1 : 0,
    'locked-in': lockedIn >= 1 ? 1 : 0,
    'hydration-habit': hydrationDays,
    'protein-aware': proteinDays,
    'food-journal': foodDays,
    'balanced-plate': recipeSaved,
    'sleep-awareness': sleepDays,
    'recovery-first': recoveryDays,
    'move-freely': mobilitySessions,
    'run-club': runSessions,
    'step-by-step': movementDays.size,
    'week-planner': planAccepts?.count ?? 0,
    'sync-ready': (health?.count ?? 0) > 0 ? 1 : 0,
    elite: workoutCount,
    'challenge-spark': completedChallenges.length > 0 ? 1 : 0,
    'iron-chain': ironChain,
    'calendar-master': calendarDays,
    'target-master': goals,
    momentum: workoutCount + runDates.length,
    legend: workoutCount,
    summit: completedPrograms,
    'time-well-spent': timeWellSpent,
    'monthly-momentum': Math.max(weekPlans, lockedIn),
    'growth-mindset': weeklyReports,
    'rest-and-reset': restConfirms > 0 ? restConfirms : recoveryDays,
    'meal-prep-master': mealPlanWeeks || mealPlans,
  };

  const out = {} as Record<AchievementId, number>;
  for (const entry of achievementCatalog as CatalogEntry[]) {
    out[entry.id as AchievementId] = metrics[entry.id] ?? 0;
  }
  return out;
}
