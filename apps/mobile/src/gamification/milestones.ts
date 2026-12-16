import type * as SQLite from 'expo-sqlite';
import { milestoneAssets, milestoneCatalog, type MilestoneCount } from '../brand';
import { MILESTONE_COUNTS, milestonesReached, nextMilestone } from './streakMath';

type Db = SQLite.SQLiteDatabase;

export type MilestoneView = {
  count: MilestoneCount;
  displayLabel: string;
  rule: string;
  reached: boolean;
  asset: number;
  currentWorkouts: number;
};

export async function countLifetimeWorkouts(db: Db, userId: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM workout_sessions WHERE user_id = ? AND status = 'completed'`,
    userId,
  );
  return row?.count ?? 0;
}

export async function listMilestoneViews(db: Db, userId: string): Promise<MilestoneView[]> {
  const currentWorkouts = await countLifetimeWorkouts(db, userId);
  const reached = new Set(milestonesReached(currentWorkouts));
  const catalog = milestoneCatalog as { count: number; displayLabel: string; rule: string }[];

  return MILESTONE_COUNTS.map((count) => {
    const meta = catalog.find((row) => row.count === count);
    return {
      count,
      displayLabel: meta?.displayLabel ?? `${count} workouts`,
      rule: meta?.rule ?? `${count} unique valid completed workouts; lifetime count`,
      reached: reached.has(count),
      asset: milestoneAssets[count],
      currentWorkouts,
    };
  });
}

export async function getMilestoneSummary(db: Db, userId: string): Promise<{
  currentWorkouts: number;
  reached: MilestoneCount[];
  next: MilestoneCount | null;
}> {
  const currentWorkouts = await countLifetimeWorkouts(db, userId);
  return {
    currentWorkouts,
    reached: milestonesReached(currentWorkouts),
    next: nextMilestone(currentWorkouts),
  };
}
