import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { composeClips, distanceClips, durationClips, numberClips, paceClips, secondsClips } from './compose';
import { RUN_TYPES } from '../run/workouts/catalog';
import { buildWorkout } from '../run/workouts/engine';
import { remember, type History, type VoiceContext, type VoiceEvent } from './lines';
import { ALL_CLIPS, EVENTS, POOLS, VOICE_PACKS, hasClip } from './pack/spec';

const SAMPLES: [VoiceEvent, VoiceContext][] = [
  ['sessionStart', { vars: { exerciseId: 'barbell-squat', total: 4 } }],
  ['setStart', { flags: ['firstSet'], vars: { set: 1, total: 4, repLow: 8, repHigh: 10 } }],
  ['setStart', { flags: ['hold'], vars: { set: 2, total: 3, hold: 45 } }],
  ['setStart', { vars: { set: 12, total: 14, repLow: 7, repHigh: 23 } }],
  ['setLogged', { flags: ['beatTarget', 'weightUp'], vars: { reps: 12, weight: 62.5, unit: 'metric' } }],
  ['setLogged', { flags: ['missedTarget'], vars: { reps: 4 } }],
  ['restStart', { flags: ['nextExercise'], vars: { rest: 90, nextExerciseId: 'not-a-real-exercise' } }],
  ['restStart', { vars: { rest: 47 } }],
  ['restGo', { flags: ['firstSet'], vars: { exerciseId: 'barbell-squat', set: 1, total: 3 } }],
  ['sessionFinish', { vars: { sets: 18 } }],
  ['runStart', { flags: ['goalDistance'], vars: { goalKind: 'distance', goalValue: 5 } }],
  ['kmSplit', { flags: ['fasterSplit'], vars: { km: 3, splitPace: 305 } }],
  ['kmSplit', { vars: { km: 72, splitPace: 360 } }],
  ['kmSplit', { vars: { km: 3, splitPace: 490, distanceUnit: 'mi' } }],
  ['goalHalfway', { vars: { leftM: 2500 } }],
  ['goalHalfway', { vars: { leftM: 1609, distanceUnit: 'mi' } }],
  ['timeMilestone', { vars: { timeMs: 70 * 60_000 } }],
  ['runFinish', { vars: { distanceM: 10_240, timeMs: 3_120_000, avgPace: 304.7 } }],
  ['runFinish', { vars: { distanceM: 8046, timeMs: 3_120_000, avgPace: 490, distanceUnit: 'mi' } }],
  ['runStart', { flags: ['goalDistance', 'mi'], vars: { goalKind: 'distance', goalValue: 4.828, distanceUnit: 'mi' } }],
];

describe('composeClips', () => {
  it('only emits clips that exist in the pack spec', () => {
    for (const [event, ctx] of SAMPLES) {
      for (let i = 0; i < 20; i += 1) {
        const line = composeClips(event, ctx, {}, { hype: true });
        expect(line, event).not.toBeNull();
        for (const clip of line!.clips) expect(hasClip(clip), `${event}: ${clip}`).toBe(true);
      }
    }
  });

  it('uses combined fact clips and falls back to building blocks', () => {
    const line = composeClips('setStart', { vars: { set: 2, total: 4, repLow: 8, repHigh: 10 } }, {}, { hype: false });
    expect(line!.clips.slice(0, 2)).toEqual(['setOf.2.4', 'target.8.10']);
    const odd = composeClips('setStart', { vars: { set: 12, total: 14, repLow: 7, repHigh: 23 } }, {}, { hype: false });
    expect(odd!.clips).toEqual(['w.set', 'n.12', 'w.of', 'n.14', 'n.7', 'w.to', 'n.23', 'w.reps']);
    const unknown = composeClips('restStart', { flags: ['nextExercise'], vars: { rest: 90, nextExerciseId: 'nope' } }, {}, { hype: false });
    expect(unknown!.clips).toEqual(['rest.90', 'w.nextExercise']);
  });

  it('essentials mode drops hype events and generic hype sentences', () => {
    expect(composeClips('restSkipped', {}, {}, { hype: false })).toBeNull();
    const rest = composeClips('restStart', { vars: { rest: 60 } }, {}, { hype: false });
    expect(rest!.clips).toEqual(['rest.60']);
    for (const event of Object.keys(EVENTS) as VoiceEvent[]) {
      if (EVENTS[event].kind === 'hype') expect(composeClips(event, {}, {}, { hype: false }), event).toBeNull();
    }
  });

  it('rotates through every sentence before repeating', () => {
    const history: History = {};
    const pool = POOLS.restSkipped;
    const seen: string[] = [];
    for (let i = 0; i < pool.length; i += 1) {
      const line = composeClips('restSkipped', {}, history, { hype: true });
      for (const use of line!.used) history[use.key] = remember(history[use.key] ?? [], use.id, use.cap);
      seen.push(line!.used[0]!.id);
    }
    expect(new Set(seen).size).toBe(pool.length);
  });
});

describe('guided runs', () => {
  it('has a matching line for every phase of every run', () => {
    for (const type of RUN_TYPES) {
      for (const phase of buildWorkout(type, 'standard', { easyKmh: 8.7 }).phases) {
        const line = composeClips(
          'runPhase',
          {
            flags: [`phase:${phase.cue}`, ...(phase.brief ? (['brief'] as const) : [])],
            vars: { phaseSec: phase.seconds, beltSpeed: phase.kmh, beltIncline: phase.inclinePct },
          },
          {},
          { hype: false },
        );
        const template = POOLS.runPhase.find((item) => item.id === line!.clips[0]);
        expect(template?.if, `${type.id}: ${phase.label}`).toContain(`phase:${phase.cue}`);
        if (phase.brief) expect(line!.clips).toHaveLength(1);
        for (const clip of line!.clips) expect(hasClip(clip), clip).toBe(true);
      }
    }
    expect(composeClips('runWorkoutDone', {}, {}, { hype: false })).not.toBeNull();
  });

  it('speaks phase lengths', () => {
    expect(secondsClips(45)).toEqual(['n.45', 'w.seconds']);
    expect(secondsClips(240)).toEqual(['n.4', 'w.minutes']);
    expect(secondsClips(90)).toEqual(['n.1', 'w.minute', 'n.30', 'w.seconds']);
  });
});

describe('number helpers', () => {
  it('speaks numbers, durations and pace with recorded words', () => {
    expect(numberClips(250)).toEqual(['n.h2', 'n.50']);
    expect(durationClips(65 * 60_000)).toEqual(['n.1', 'w.hour', 'w.and', 'n.5', 'w.minutes']);
    expect(paceClips(305)).toEqual(['n.5', 'w.oh', 'n.5', 'w.pace']);
    expect(paceClips(300)).toEqual(['n.5', 'w.flat', 'w.pace']);
    expect(distanceClips(1609.344, 'mi')).toEqual(['n.1', 'w.mile']);
    expect(distanceClips(5000, 'km')).toEqual(['n.5', 'w.kilometers']);
  });
});

describe('voice pack assets', () => {
  const generated = join(__dirname, 'pack/assets.generated.ts');
  it.skipIf(!existsSync(generated))('bundles every clip for every voice', () => {
    const source = readFileSync(generated, 'utf8');
    for (const pack of VOICE_PACKS) {
      for (const id of Object.keys(ALL_CLIPS)) {
        expect(source.includes(`assets/voice/${pack.id}/${id}.m4a`), `${pack.id}/${id}`).toBe(true);
      }
    }
  });
});
