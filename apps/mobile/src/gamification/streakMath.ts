/** Pure streak / XP helpers — unit-testable without SQLite or React Native. */

export function addLocalDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

export function consecutiveStreak(
  dates: Iterable<string>,
  today: string,
  paused: boolean,
): { current: number; last: string | null } {
  const set = dates instanceof Set ? dates : new Set(dates);
  if (paused) return { current: 0, last: null };
  const sorted = [...set].sort();
  if (sorted.length === 0) return { current: 0, last: null };
  let cursor = set.has(today) ? today : set.has(addLocalDays(today, -1)) ? addLocalDays(today, -1) : null;
  if (!cursor) return { current: 0, last: sorted[sorted.length - 1] ?? null };
  let count = 0;
  while (cursor && set.has(cursor)) {
    count += 1;
    cursor = addLocalDays(cursor, -1);
  }
  return { current: count, last: set.has(today) ? today : addLocalDays(today, -1) };
}

export function longestRun(dates: Iterable<string>): number {
  const sorted = [...new Set(dates)].sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const date of sorted) {
    if (prev && addLocalDays(prev, 1) === date) run += 1;
    else run = 1;
    longest = Math.max(longest, run);
    prev = date;
  }
  return longest;
}

/** 10 XP per distinct qualifying day; 100 XP per level. */
export function xpFromQualifyingDays(dayCount: number): { xp: number; level: number } {
  const xp = Math.max(0, dayCount) * 10;
  return { xp, level: Math.floor(xp / 100) + 1 };
}

export const MILESTONE_COUNTS = [10, 25, 50, 100, 250, 500] as const;
export type MilestoneCount = (typeof MILESTONE_COUNTS)[number];

export function milestonesReached(workoutCount: number): MilestoneCount[] {
  return MILESTONE_COUNTS.filter((count) => workoutCount >= count);
}

export function nextMilestone(workoutCount: number): MilestoneCount | null {
  return MILESTONE_COUNTS.find((count) => workoutCount < count) ?? null;
}
