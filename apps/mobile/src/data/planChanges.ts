import { moveWorkout, type DayChange, type PlannedRun, type PlannedWorkout, type TrainingCalendar } from '@flex/fitness-engine';
import { runTypeById } from '../run/workouts/catalog';
import { createId } from './auth';
import type { Db } from './db';

/*
 * What the member changed on single dates. The weekly plan itself stays as it is.
 * Days that were moved together share a group, so undoing one undoes them all.
 */

export async function ensurePlanChangesSchema(db: Db): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS plan_changes (
      user_id TEXT NOT NULL,
      local_date TEXT NOT NULL,
      workout_json TEXT,
      group_id TEXT NOT NULL,
      PRIMARY KEY (user_id, local_date)
    );
    CREATE TABLE IF NOT EXISTS planned_runs (
      user_id TEXT NOT NULL,
      local_date TEXT NOT NULL,
      km REAL NOT NULL,
      PRIMARY KEY (user_id, local_date)
    );
  `);
  // The coach plans a guided run, not just a distance.
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(planned_runs)');
  if (!columns.some((column) => column.name === 'run_type')) await db.execAsync('ALTER TABLE planned_runs ADD COLUMN run_type TEXT');
}

export async function listPlanChanges(db: Db, userId: string): Promise<DayChange[]> {
  const rows = await db.getAllAsync<{ local_date: string; workout_json: string | null }>('SELECT local_date, workout_json FROM plan_changes WHERE user_id = ?', userId);
  return rows.map((row) => ({ date: row.local_date, workout: row.workout_json ? (JSON.parse(row.workout_json) as PlannedWorkout) : null }));
}

export async function listPlannedRuns(db: Db, userId: string): Promise<PlannedRun[]> {
  const rows = await db.getAllAsync<{ date: string; km: number; run_type: string | null }>('SELECT local_date AS date, km, run_type FROM planned_runs WHERE user_id = ?', userId);
  return rows.map((row) => ({ date: row.date, km: row.km, runType: row.run_type, label: runTypeById(row.run_type)?.name ?? null }));
}

async function saveChanges(db: Db, userId: string, changes: DayChange[]): Promise<void> {
  const group = createId();
  await db.withTransactionAsync(async () => {
    for (const { date, workout } of changes) {
      await db.runAsync(
        `UPDATE plan_changes SET group_id = ? WHERE user_id = ? AND group_id = (SELECT group_id FROM plan_changes WHERE user_id = ? AND local_date = ?)`,
        group,
        userId,
        userId,
        date,
      );
      await db.runAsync(
        `INSERT INTO plan_changes (user_id, local_date, workout_json, group_id) VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, local_date) DO UPDATE SET workout_json = excluded.workout_json, group_id = excluded.group_id`,
        userId,
        date,
        workout && JSON.stringify(workout),
        group,
      );
    }
  });
}

/** Puts a workout on a date in place of what was planned. Null takes the day off. */
export async function setWorkout(db: Db, userId: string, date: string, workout: PlannedWorkout | null): Promise<void> {
  await saveChanges(db, userId, [{ date, workout }]);
}

export async function saveWorkoutMove(db: Db, userId: string, calendar: TrainingCalendar, from: string, to: string): Promise<void> {
  await saveChanges(db, userId, moveWorkout(calendar, from, to));
}

/** Back to the weekly plan, for this date and every date it was moved with. */
export async function undoChange(db: Db, userId: string, date: string): Promise<void> {
  await db.runAsync(
    `DELETE FROM plan_changes WHERE user_id = ? AND group_id = (SELECT group_id FROM plan_changes WHERE user_id = ? AND local_date = ?)`,
    userId,
    userId,
    date,
  );
}

/** Null removes the run from the plan. */
export async function setPlannedRun(db: Db, userId: string, date: string, km: number | null, runType: string | null = null): Promise<void> {
  if (km === null) {
    await db.runAsync('DELETE FROM planned_runs WHERE user_id = ? AND local_date = ?', userId, date);
    return;
  }
  await db.runAsync(
    'INSERT INTO planned_runs (user_id, local_date, km, run_type) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, local_date) DO UPDATE SET km = excluded.km, run_type = excluded.run_type',
    userId,
    date,
    km,
    runType,
  );
}

export async function movePlannedRun(db: Db, userId: string, run: PlannedRun, to: string): Promise<void> {
  await setPlannedRun(db, userId, to, run.km, run.runType ?? null);
  await setPlannedRun(db, userId, run.date, null);
}
