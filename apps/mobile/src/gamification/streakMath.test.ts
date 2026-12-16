import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  consecutiveStreak,
  longestRun,
  milestonesReached,
  nextMilestone,
  xpFromQualifyingDays,
} from './streakMath';

describe('streakMath', () => {
  it('counts consecutive days ending today', () => {
    const today = '2026-12-15';
    const dates = new Set(['2026-12-13', '2026-12-14', '2026-12-15']);
    expect(consecutiveStreak(dates, today, false)).toEqual({ current: 3, last: today });
  });

  it('allows streak to continue from yesterday when today is unknown', () => {
    const today = '2026-12-15';
    const dates = new Set(['2026-12-13', '2026-12-14']);
    expect(consecutiveStreak(dates, today, false).current).toBe(2);
  });

  it('returns 0 when paused or gap before today', () => {
    const today = '2026-12-15';
    const dates = new Set(['2026-12-10', '2026-12-11']);
    expect(consecutiveStreak(dates, today, false).current).toBe(0);
    expect(consecutiveStreak(dates, today, true).current).toBe(0);
  });

  it('computes longest historical run', () => {
    expect(longestRun(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-10', '2026-01-11'])).toBe(3);
  });

  it('maps XP and levels', () => {
    expect(xpFromQualifyingDays(0)).toEqual({ xp: 0, level: 1 });
    expect(xpFromQualifyingDays(10)).toEqual({ xp: 100, level: 2 });
    expect(xpFromQualifyingDays(25)).toEqual({ xp: 250, level: 3 });
  });

  it('lists workout milestones', () => {
    expect(milestonesReached(49)).toEqual([10, 25]);
    expect(milestonesReached(500)).toEqual([10, 25, 50, 100, 250, 500]);
    expect(nextMilestone(49)).toBe(50);
    expect(nextMilestone(500)).toBeNull();
  });

  it('adds local calendar days across month boundaries', () => {
    expect(addLocalDays('2026-01-31', 1)).toBe('2026-02-01');
  });
});
