import { describe, expect, it } from 'vitest';
import { watchCandidates, watchDecisions, weeklyReviewTexts, type WatchInput } from './coachWatch';

const TODAY = '2026-12-20';
const day = (offset: number) => new Date(Date.parse(`${TODAY}T12:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);

function input(over: Partial<WatchInput> = {}): WatchInput {
  return {
    today: TODAY,
    weekday: 6,
    body: { signature: 'standard:any', lowImpact: false, conditionIds: [] },
    fittedTo: { signature: 'standard:any', conditionIds: [] },
    weightGoal: 'lose',
    weights: [],
    kcal: 1900,
    kcalFloor: 1400,
    hideCalories: false,
    runs: [],
    plannedRuns: [],
    workouts: [],
    checkIns: [],
    restingHr: [],
    sleep: [],
    bp: [],
    glucose: [],
    trainingToday: true,
    hardRunToday: false,
    log: [],
    ...over,
  };
}

const rules = (value: WatchInput) => watchCandidates(value).map((decision) => decision.rule);

describe('coach watch rules', () => {
  it('says nothing when nothing changed', () => {
    expect(watchCandidates(input())).toEqual([]);
  });

  it('refits the plan both ways when the body check changes', () => {
    const easier = watchCandidates(input({ body: { signature: 'gentle:low', lowImpact: true, conditionIds: [] } }))[0]!;
    expect(easier.change).toMatchObject({ kind: 'body', lowImpact: true });
    expect(easier.reason).not.toMatch(/weight/i);
    const back = watchCandidates(input({ fittedTo: { signature: 'gentle:low', conditionIds: [] } }))[0]!;
    expect(back.change).toMatchObject({ kind: 'body', lowImpact: false });
    const condition = watchCandidates(input({ body: { signature: 'standard:any', lowImpact: false, conditionIds: ['hypertension'] } }))[0]!;
    expect(condition.change).toMatchObject({ kind: 'body', conditionsChanged: true });
  });

  it('raises calories after two weeks of losing too fast', () => {
    const weights = [{ date: day(-14), kg: 100 }, { date: day(-7), kg: 98.5 }, { date: day(0), kg: 97 }];
    const decision = watchCandidates(input({ weights })).find((item) => item.rule === 'fast-loss')!;
    expect(decision.change).toEqual({ kind: 'move', move: { type: 'set-targets', kcal: 2050, proteinG: null } });
    expect(rules(input({ weights: [{ date: day(-14), kg: 100 }, { date: day(-7), kg: 99.5 }, { date: day(0), kg: 99 }] }))).not.toContain('fast-loss');
  });

  it('trims calories on a plateau, never under the floor, and adds walks at the floor', () => {
    const weights = [{ date: day(-21), kg: 90 }, { date: day(-10), kg: 90.2 }, { date: day(0), kg: 89.9 }];
    const trim = watchCandidates(input({ weights })).find((item) => item.rule === 'plateau')!;
    expect(trim.change).toEqual({ kind: 'move', move: { type: 'set-targets', kcal: 1775, proteinG: null } });
    const near = watchCandidates(input({ weights, kcal: 1420 })).find((item) => item.rule === 'plateau')!;
    expect(near.change).toMatchObject({ kind: 'runs', nudge: 'easier' });
    const floor = watchCandidates(input({ weights, kcal: 1500 })).find((item) => item.rule === 'plateau')!;
    expect(floor.change).toEqual({ kind: 'move', move: { type: 'set-targets', kcal: 1400, proteinG: null } });
  });

  it('eases runs when heart rate runs high on two easy runs', () => {
    const run = (date: string, share: number) => ({ date, type: 'easy-run', hrAboveEasy: share, avgHr: 160, paceSecPerKm: 400, durationMin: 25 });
    expect(rules(input({ runs: [run(day(-5), 0.7), run(day(-2), 0.6)] }))).toContain('easy-hr-high');
    expect(rules(input({ runs: [run(day(-5), 0.7), run(day(-2), 0.3)] }))).not.toContain('easy-hr-high');
  });

  it('steps up after three faster runs at a steady heart rate', () => {
    const run = (date: string, pace: number, hr: number) => ({ date, type: 'easy-run', hrAboveEasy: 0.1, avgHr: hr, paceSecPerKm: pace, durationMin: 25 });
    expect(rules(input({ runs: [run(day(-9), 400, 140), run(day(-5), 390, 142), run(day(-1), 380, 141)] }))).toContain('run-step-up');
    expect(rules(input({ runs: [run(day(-9), 400, 140), run(day(-5), 390, 152), run(day(-1), 380, 141)] }))).not.toContain('run-step-up');
  });

  it('lightens today after two sore or tired check-ins', () => {
    const checkIns = [{ date: day(-1), energy: 2, soreness: 3 }, { date: day(0), energy: 3, soreness: 4 }];
    const tired = watchCandidates(input({ checkIns })).find((item) => item.rule === 'tired')!;
    expect(tired.change).toMatchObject({ kind: 'move', move: { type: 'adjust-session', weekday: 6 } });
    expect(rules(input({ checkIns, trainingToday: false }))).not.toContain('tired');
  });

  it('turns a hard run easy after short sleep or a raised resting heart rate', () => {
    expect(rules(input({ hardRunToday: true, sleep: [{ date: TODAY, hours: 5 }] }))).toContain('recovery-low');
    const restingHr = [...Array.from({ length: 10 }, (_, index) => ({ date: day(-14 + index), bpm: 55 })), { date: day(-2), bpm: 63 }, { date: day(-1), bpm: 64 }, { date: day(0), bpm: 63 }];
    expect(rules(input({ hardRunToday: true, restingHr }))).toContain('recovery-low');
    expect(rules(input({ hardRunToday: false, sleep: [{ date: TODAY, hours: 5 }] }))).not.toContain('recovery-low');
  });

  it('shortens sessions after two missed workouts, and runs after two missed weeks', () => {
    expect(rules(input({ workouts: [{ date: day(-5), done: false }, { date: day(-3), done: false }, { date: day(-1), done: true }] }))).toContain('workouts-missed');
    expect(rules(input({ plannedRuns: [{ date: day(-10), done: false }, { date: day(-3), done: false }] }))).toContain('runs-missed');
  });

  it('flags high blood pressure and glucose for a doctor', () => {
    const bp = watchCandidates(input({ bp: [{ date: day(-2), systolic: 150, diastolic: 95 }, { date: day(0), systolic: 145, diastolic: 88 }] }))[0]!;
    expect(bp.rule).toBe('bp-high');
    expect(bp.reason).toMatch(/doctor/);
    expect(bp.reason).not.toMatch(/medic|dose/i);
    const glucose = watchCandidates(input({ glucose: [{ date: day(-1), mgDl: 140, fasting: true }, { date: day(0), mgDl: 210, fasting: false }] }))[0]!;
    expect(glucose.rule).toBe('glucose-high');
  });
});

describe('coach watch guard rails', () => {
  const weights = [{ date: day(-21), kg: 90 }, { date: day(-10), kg: 90.2 }, { date: day(0), kg: 89.9 }];
  const checkIns = [{ date: day(-1), energy: 2, soreness: 3 }, { date: day(0), energy: 3, soreness: 4 }];

  it('never redoes a change that was undone', () => {
    expect(watchDecisions(input({ weights })).map((item) => item.rule)).toEqual(['plateau']);
    const log = [{ rule: 'plateau', area: 'diet' as const, key: 'kcal:1775', status: 'undone' as const, createdAt: `${day(-1)}T08:00:00Z` }];
    expect(watchDecisions(input({ weights, log }))).toEqual([]);
  });

  it('makes one change per area a week, except for safety', () => {
    const log = [{ rule: 'plateau', area: 'diet' as const, key: 'kcal:2000', status: 'applied' as const, createdAt: `${day(-3)}T08:00:00Z` }];
    expect(watchDecisions(input({ weights, log }))).toEqual([]);
    const trainingLog = [{ rule: 'workouts-missed', area: 'training' as const, key: 'x', status: 'applied' as const, createdAt: `${day(-2)}T08:00:00Z` }];
    expect(watchDecisions(input({ checkIns, log: trainingLog })).map((item) => item.rule)).toEqual(['tired']);
  });

  it('picks only one change per area at a time', () => {
    const checks = input({ checkIns, workouts: [{ date: day(-5), done: false }, { date: day(-3), done: false }] });
    expect(watchCandidates(checks).filter((item) => item.area === 'training')).toHaveLength(2);
    expect(watchDecisions(checks).filter((item) => item.area === 'training').map((item) => item.rule)).toEqual(['tired']);
  });
});

describe('weekly review', () => {
  it('sums up the week and what changed', () => {
    const texts = weeklyReviewTexts({ runs: 2, runKm: 7.5, workoutsDone: 3, workoutsPlanned: 4, weightChangeKg: -0.4, changes: ['Trimmed calories to 1775.'] }, { name: 'Sam', nextUp: 'Legs on Monday' });
    expect(texts[0]).toBe('Sam, here’s your week: 3 of 4 sessions, 2 runs (7.5 km). Your weight moved down 0.4 kg.');
    expect(texts).toContain('Next up: Legs on Monday.');
  });
});
