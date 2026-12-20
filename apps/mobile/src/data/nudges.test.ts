import { describe, expect, it } from 'vitest';
import { NUDGES, activeNudges, dueNudges, inQuietHours, type NudgePrefs } from './nudges';

const ON: NudgePrefs = { workouts: true, meals: true, health: true, quietStart: '22:00', quietEnd: '07:00' };
const ids = (rows: { nudge: { id: string } }[]) => rows.map((row) => row.nudge.id);

describe('nudges', () => {
  it('lists the catalogue in the order it fires', () => {
    const stamps = NUDGES.map((nudge) => nudge.hour * 60 + nudge.minute);
    expect(stamps).toEqual([...stamps].sort((a, b) => a - b));
    expect(new Set(NUDGES.map((nudge) => nudge.id)).size).toBe(NUDGES.length);
  });

  it('handles overnight quiet hours', () => {
    expect(inQuietHours(23 * 60, '22:00', '07:00')).toBe(true);
    expect(inQuietHours(7 * 60, '22:00', '07:00')).toBe(false);
  });

  it('drops switched-off kinds and quiet hours', () => {
    expect(activeNudges({ ...ON, meals: false, health: false }).map((nudge) => nudge.id)).toEqual(['flex.workouts.morning']);
    expect(activeNudges({ ...ON, quietEnd: '10:00' }).some((nudge) => nudge.hour < 10)).toBe(false);
    expect(activeNudges({ ...ON, workouts: false, meals: false, health: false })).toEqual([]);
  });

  it('returns only what came due inside the window', () => {
    const rows = dueNudges(ON, new Date(2026, 11, 20, 8, 0), new Date(2026, 11, 20, 12, 30));
    expect(ids(rows)).toEqual(['flex.workouts.morning', 'flex.meals.lunch']);
  });

  it('does not repeat a nudge across back-to-back windows, and spans days', () => {
    const start = new Date(2026, 11, 30, 19, 0);
    const noon = new Date(2026, 11, 31, 12, 0);
    const end = new Date(2027, 0, 1, 8, 30);
    const split = [...dueNudges(ON, start, noon), ...dueNudges(ON, noon, end)];
    expect(split).toEqual(dueNudges(ON, start, end));
    expect(split).toHaveLength(1 + NUDGES.length + 1);
  });

  it('is empty when the clock moved backwards', () => {
    expect(dueNudges(ON, new Date(2026, 11, 20, 12), new Date(2026, 11, 19, 12))).toEqual([]);
  });
});
