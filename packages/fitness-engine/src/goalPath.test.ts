import { describe, expect, it } from 'vitest';
import { addDays, buildGoalPath, goalPace, type GoalHabits, type GoalPathInput } from './goalPath';

const today = '2026-12-20';
const steady: GoalHabits = {
  days: 14,
  sessionsDone: 6,
  sessionsPlanned: 6,
  foodDays: 14,
  fullFoodDays: 14,
  avgKcal: 2000,
  avgProteinG: 140,
  targetKcal: 2000,
  targetProteinG: 140,
  sleepNights: 10,
  avgSleepHours: 7.5,
};

function path(over: Partial<GoalPathInput> = {}) {
  return buildGoalPath({
    goal: 'composition',
    today,
    profileWeightKg: 90,
    targetWeightKg: 80,
    timelineWeeks: 24,
    startedOn: addDays(today, -28),
    weights: weighIns(90, -0.5),
    habits: steady,
    ...over,
  });
}

/** Five weekly weigh-ins ending today. */
function weighIns(startKg: number, perWeek: number) {
  return [0, 1, 2, 3, 4].map((week) => ({ localDate: addDays(today, (week - 4) * 7), weightKg: startKg + perWeek * week }));
}

describe('goal path', () => {
  it('reads the direction and pace from the weigh-ins', () => {
    const found = path();
    expect(found).toMatchObject({ status: 'on-pace', direction: 'lose', startKg: 90, currentKg: 88, remainingKg: 8, weeksIn: 4, weeksLeft: 20, trendKgPerWeek: -0.5, neededKgPerWeek: 0.4 });
    expect(found.etaAtTrend).toBe(addDays(today, 16 * 7));
    expect(found.levers).toEqual([]);
  });

  it('tells behind, stalled, wrong way and ahead apart', () => {
    expect(path({ weights: weighIns(90, -0.2) }).status).toBe('behind');
    expect(path({ weights: weighIns(90, 0) }).status).toBe('stalled');
    expect(path({ weights: weighIns(90, 0.4) }).status).toBe('wrong-way');
    expect(path({ weights: weighIns(90, -0.7) }).status).toBe('ahead');
  });

  it('won’t guess a trend from a couple of weigh-ins', () => {
    const found = path({ weights: [{ localDate: addDays(today, -2), weightKg: 90 }, { localDate: today, weightKg: 87 }] });
    expect(found).toMatchObject({ status: 'no-trend', trendKgPerWeek: null, etaAtTrend: null });
  });

  it('flags a date that would need an unsafe pace, and gives an honest one', () => {
    const found = path({ timelineWeeks: 8 });
    expect(found.neededKgPerWeek).toBe(2);
    expect(found.safeKgPerWeek).toBe(0.75);
    expect(found.etaAtSafePace).toBe(addDays(today, Math.ceil((8 / 0.75) * 7)));
    expect(found.checkpointKg).toBe(85);
  });

  it('notices weight dropping too fast', () => {
    expect(path({ weights: weighIns(90, -1.5) }).losingTooFast).toBe(true);
    expect(path().losingTooFast).toBe(false);
  });

  it('handles gaining, reaching the goal, and having no target', () => {
    expect(path({ goal: 'strength', profileWeightKg: 60, targetWeightKg: 68, timelineWeeks: 36, weights: weighIns(60, 0.25) })).toMatchObject({ status: 'on-pace', direction: 'gain', safeKgPerWeek: 0.35, remainingKg: 7 });
    expect(path({ targetWeightKg: 88 })).toMatchObject({ status: 'reached', remainingKg: 0 });
    expect(path({ targetWeightKg: null })).toMatchObject({ status: 'no-target', direction: null });
  });

  it('puts the habit that costs the most first, by goal', () => {
    const slipping = { ...steady, sessionsDone: 3, avgKcal: 2500, avgSleepHours: 6 };
    expect(path({ habits: slipping }).levers.map((lever) => lever.id)).toEqual(['calories', 'training', 'sleep']);
    expect(path({ goal: 'strength', targetWeightKg: null, habits: { ...slipping, avgKcal: 2000 } }).levers[0]?.id).toBe('training');
  });
});

describe('goalPace', () => {
  it('flags a timeline faster than is safe and says how long it takes', () => {
    expect(goalPace(90, 80, 20)).toMatchObject({ direction: 'lose', realistic: true, neededKgPerWeek: 0.5 });
    const rushed = goalPace(90, 70, 10)!;
    expect(rushed.realistic).toBe(false);
    expect(rushed.safeWeeks).toBe(27);
    expect(goalPace(60, 64, 4)).toMatchObject({ direction: 'gain', realistic: false });
    expect(goalPace(80, 80, 10)).toBeNull();
  });
});
