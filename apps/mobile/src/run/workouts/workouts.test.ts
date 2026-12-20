import { describe, expect, it } from 'vitest';
import { RUN_GROUPS, RUN_TYPES, runTypeById, runTypesFor } from './catalog';
import { buildWorkout, describeBlocks, phaseAt, resultLabel, retargetPhases, skipPhaseAt, workoutResult, workoutSeconds } from './engine';
import { recommendRun, runNotes, type PastRun, type Runner } from './recommend';
import type { RunLength, RunTypeId } from './types';

const LENGTHS: RunLength[] = ['short', 'standard', 'long'];
const NOW = Date.parse('2026-12-20T12:00:00Z');
const runner = (patch: Partial<Runner> = {}): Runner => ({
  goal: 'fitness',
  experience: 'intermediate',
  conditionIds: [],
  medicationIds: [],
  limitationTags: [],
  ...patch,
});
const daysAgo = (days: number, runType: string | null, minutes = 30): PastRun => ({
  runType,
  startedAt: new Date(NOW - days * 86_400_000).toISOString(),
  durationMs: minutes * 60_000,
});
const type = (id: RunTypeId) => runTypeById(id)!;

describe('catalogue', () => {
  it('has 17 unique runs: 15 outdoor, 14 treadmill, every group filled', () => {
    expect(new Set(RUN_TYPES.map((item) => item.id)).size).toBe(17);
    expect(runTypesFor('outdoor')).toHaveLength(15);
    expect(runTypesFor('indoor')).toHaveLength(14);
    for (const kind of ['outdoor', 'indoor'] as const)
      for (const group of RUN_GROUPS) expect(runTypesFor(kind).some((item) => item.group === group.id)).toBe(true);
  });

  it('builds sane phases for every run and length, longer each time', () => {
    for (const item of RUN_TYPES) {
      const totals = LENGTHS.map((length) => {
        const workout = buildWorkout(item, length, { easyKmh: 10 });
        for (const phase of workout.phases) {
          expect(phase.seconds).toBeGreaterThan(0);
          expect(phase.kmh).toBeGreaterThan(2);
          expect(phase.kmh).toBeLessThanOrEqual(18);
          expect(phase.inclinePct).toBeLessThanOrEqual(15);
        }
        expect(describeBlocks(item, length).length).toBeGreaterThan(0);
        return workoutSeconds(workout);
      });
      expect(totals[0]!, item.id).toBeLessThan(totals[1]!);
      expect(totals[1]!, item.id).toBeLessThan(totals[2]!);
      if (item.vigorous) expect(['warmup']).toContain(buildWorkout(item, 'standard').phases[0]!.cue);
    }
  });

  it('matches the promised recipes', () => {
    const work = (id: RunTypeId) => buildWorkout(type(id), 'standard').phases.filter((phase) => phase.work);
    expect(work('four-by-four').map((phase) => phase.seconds)).toEqual([240, 240, 240, 240]);
    expect(work('ten-twenty-thirty')).toHaveLength(15);
    expect(work('hill-repeats').map((phase) => phase.rep)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(work('incline-walk')[0]).toMatchObject({ seconds: 1800, inclinePct: 12, kmh: 4.8 });
    expect(buildWorkout(type('incline-walk'), 'standard', { beginner: true }).phases[1]!.inclinePct).toBe(6);
  });
});

describe('engine', () => {
  const workout = buildWorkout(type('hill-repeats'), 'standard');

  it('finds the phase at each boundary', () => {
    expect(phaseAt(workout, 0)).toMatchObject({ index: 0, remainingMs: 600_000 });
    expect(phaseAt(workout, 599_999).index).toBe(0);
    expect(phaseAt(workout, 600_000)).toMatchObject({ index: 1, remainingMs: 45_000 });
    const end = workoutSeconds(workout) * 1000;
    expect(phaseAt(workout, end - 1).done).toBe(false);
    expect(phaseAt(workout, end + 60_000)).toMatchObject({ index: workout.phases.length, done: true, progress: 1 });
  });

  it('skips straight to the next phase and survives a save and restore', () => {
    const at = 610_000;
    const skipped = JSON.parse(JSON.stringify(skipPhaseAt(workout, at)));
    expect(phaseAt(skipped, at)).toMatchObject({ index: 2, remainingMs: 90_000 });
    expect(skipped.phases[1]).toMatchObject({ seconds: 10, skipped: true });
    expect(phaseAt(skipPhaseAt(skipped, at), at).index).toBe(3);
  });

  it('counts only full efforts', () => {
    expect(workoutResult(workout, 600_000 + 45_000)).toEqual({ done: 1, total: 8, finished: false });
    expect(resultLabel(workout, 600_000 + 45_000)).toBe('1 of 8 efforts done');
    expect(resultLabel(workout, workoutSeconds(workout) * 1000)).toBe('Full workout done');
    const skipped = skipPhaseAt(workout, 610_000);
    expect(workoutResult(skipped, workoutSeconds(skipped) * 1000)).toEqual({ done: 7, total: 8, finished: false });
  });

  it('keeps a belt change for later phases of the same kind only', () => {
    const next = retargetPhases(workout, 3, { kmh: 9.9, inclinePct: 4 });
    expect(next.phases[1]!.inclinePct).toBe(6);
    expect(next.phases[2]!.inclinePct).toBe(0);
    expect(next.phases[5]).toMatchObject({ kmh: 9.9, inclinePct: 4 });
  });
});

describe('recommendations', () => {
  it('never gives beginners or people with health flags a vigorous run', () => {
    for (const kind of ['outdoor', 'indoor'] as const)
      for (const goal of ['strength', 'fitness', 'composition', 'consistency'] as const)
        for (const runs of [[], Array.from({ length: 8 }, (_, i) => daysAgo(i + 3, 'easy-run'))])
          for (const person of [
            runner({ goal, experience: 'beginner' }),
            runner({ goal, experience: null }),
            runner({ goal, conditionIds: ['hypertension'] }),
            runner({ goal, medicationIds: ['insulin'] }),
          ]) {
            const pick = type(recommendRun(person, runs, kind, NOW).typeId);
            expect(pick.vigorous, pick.id).toBeFalsy();
            expect(pick.kinds).toContain(kind);
          }
  });

  it('follows a hard run with recovery, then rotates', () => {
    expect(recommendRun(runner(), [daysAgo(1, 'tempo')], 'outdoor', NOW).typeId).toBe('recovery-run');
    expect(recommendRun(runner(), [daysAgo(3, 'speed-play')], 'outdoor', NOW).typeId).toBe('easy-run');
    expect(recommendRun(runner({ goal: 'strength', limitationTags: ['knee'] }), [], 'indoor', NOW).typeId).toBe('easy-run');
  });

  it('warns about spikes, health, knees and back-to-back hard runs', () => {
    const ids = (id: RunTypeId, person: Runner, runs: PastRun[]) => runNotes(type(id), 'standard', person, runs, NOW).map((note) => note.id);
    expect(ids('long-run', runner(), [daysAgo(4, 'easy-run', 30)])).toEqual(['spike']);
    expect(ids('long-run', runner(), [daysAgo(4, 'easy-run', 58)])).toEqual([]);
    expect(ids('long-run', runner(), [daysAgo(40, 'easy-run', 90)])).toEqual(['break']);
    expect(ids('hill-repeats', runner({ conditionIds: ['asthma'], limitationTags: ['knee'] }), [daysAgo(1, 'tempo', 60)])).toEqual(['health', 'knee', 'rest']);
    expect(ids('power-walk', runner({ experience: 'beginner' }), [])).toEqual([]);
  });
});
