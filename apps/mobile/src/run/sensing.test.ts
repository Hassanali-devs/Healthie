import { describe, expect, it } from 'vitest';
import { createMovementTracker, lastOnFootIndex, rawMovement, type Movement } from './movement';
import { bandFor, bandKindFor, createPaceCoach, easyPaceFrom, hrSummary, hrZone, keytelKcalPerMin, paceVerdict, zoneTimes, type PaceTick } from './paceZones';

/** Feeds one sample a second; `spm` is cadence, `mps` GPS speed. */
function trace(parts: { secs: number; mps: number | null; spm: number | null }[], start: Movement = 'running') {
  const tracker = createMovementTracker(start, 0);
  let steps = 0;
  let t = 0;
  const labels: Movement[] = [];
  for (const part of parts) {
    for (let i = 0; i < part.secs; i += 1) {
      t += 1000;
      if (part.spm != null) steps += part.spm / 60;
      labels.push(tracker.push({ t, speedMps: part.mps, accuracyM: 8, steps: part.spm == null ? null : steps }));
    }
  }
  return { labels, tracker, last: labels[labels.length - 1] };
}

describe('movement', () => {
  it('reads the raw label from speed and cadence', () => {
    expect(rawMovement(3, 165)).toBe('running');
    expect(rawMovement(1.4, 110)).toBe('walking');
    expect(rawMovement(0.2, 0)).toBe('stopped');
    expect(rawMovement(9, 0)).toBe('vehicle');
    expect(rawMovement(9, 180)).toBe('running');
    expect(rawMovement(15, 180)).toBe('vehicle');
    expect(rawMovement(null, null)).toBeNull();
  });

  it('stays running through a short stop at a crossing', () => {
    const { labels } = trace([
      { secs: 30, mps: 3, spm: 165 },
      { secs: 5, mps: 0.1, spm: 0 },
      { secs: 20, mps: 3, spm: 165 },
    ]);
    expect(labels).not.toContain('stopped');
  });

  it('stops after a real stop and resumes within seconds', () => {
    const { labels } = trace([
      { secs: 30, mps: 3, spm: 165 },
      { secs: 40, mps: 0.1, spm: 0 },
      { secs: 15, mps: 3, spm: 165 },
    ]);
    expect(labels[30 + 25]).toBe('stopped');
    expect(labels[labels.length - 1]).toBe('running');
    const firstRunningAgain = labels.findIndex((label, index) => index > 70 && label === 'running');
    expect(firstRunningAgain - 70).toBeLessThanOrEqual(12);
  });

  it('flags a car after 20 s at car speed with no steps', () => {
    const { labels, tracker } = trace([
      { secs: 30, mps: 3, spm: 165 },
      { secs: 40, mps: 11, spm: 0 },
    ]);
    expect(labels[30 + 15]).not.toBe('vehicle');
    expect(labels[labels.length - 1]).toBe('vehicle');
    expect(tracker.since).toBeLessThanOrEqual(41_000);
  });

  it('flags motorway speed quickly', () => {
    const { labels } = trace([
      { secs: 30, mps: 3, spm: 165 },
      { secs: 15, mps: 25, spm: 0 },
    ]);
    expect(labels[30 + 12]).toBe('vehicle');
  });

  it('ignores a single GPS spike', () => {
    const { labels } = trace([
      { secs: 30, mps: 3, spm: 165 },
      { secs: 1, mps: 40, spm: 165 },
      { secs: 30, mps: 3, spm: 165 },
    ]);
    expect(labels).not.toContain('vehicle');
  });

  it('works without a step counter', () => {
    const { last } = trace([
      { secs: 30, mps: 3, spm: null },
      { secs: 30, mps: 0.1, spm: null },
    ]);
    expect(last).toBe('stopped');
  });

  it('tells walking from running', () => {
    const { last } = trace([{ secs: 40, mps: 1.4, spm: 110 }]);
    expect(last).toBe('walking');
  });

  it('finds the last point on foot before a car', () => {
    const at = (s: number) => new Date(s * 1000).toISOString();
    const points = [
      { recordedAt: at(10), speed: 3 },
      { recordedAt: at(20), speed: 3.1 },
      { recordedAt: at(30), speed: 9 },
      { recordedAt: at(40), speed: 12 },
    ];
    expect(lastOnFootIndex(points, 30_000)).toBe(1);
  });
});

describe('pace ranges', () => {
  it('takes easy pace from easy and free runs, not hard ones', () => {
    const runs = [
      { runType: 'easy-run', distanceM: 5000, durationMs: 5 * 390_000 },
      { runType: 'tempo', distanceM: 5000, durationMs: 5 * 300_000 },
      { runType: null, distanceM: 4000, durationMs: 4 * 380_000 },
      { runType: 'easy-run', distanceM: 300, durationMs: 120_000 },
    ];
    expect(easyPaceFrom(runs)).toBe(Math.round((390 + 380 * 1.05) / 2));
    expect(easyPaceFrom([], 9)).toBe(400);
    expect(easyPaceFrom([])).toBeNull();
  });

  it('maps phases to bands', () => {
    expect(bandKindFor({ cue: 'walk', effort: 'walk' })).toBeNull();
    expect(bandKindFor({ cue: 'sprint', effort: 'max' })).toBeNull();
    expect(bandKindFor({ cue: 'uphill', effort: 'hard' })).toBeNull();
    expect(bandKindFor({ cue: 'tempo', effort: 'hard' })).toBe('tempo');
    expect(bandKindFor({ cue: 'recover', effort: 'easy' })).toBe('veryEasy');
  });

  it('builds a band and judges pace against it', () => {
    const band = bandFor('easy', 400);
    expect(band).toEqual({ fastSecPerKm: 388, slowSecPerKm: 440 });
    expect(paceVerdict(360, band)).toBe('fast');
    expect(paceVerdict(450, band)).toBe('slow');
    expect(paceVerdict(410, band)).toBe('on');
  });
});

describe('heart rate', () => {
  it('sorts heart rate into zones and sums time in each', () => {
    expect(hrZone(100, 190)).toBe(1);
    expect(hrZone(150, 190)).toBe(3);
    expect(hrZone(180, 190)).toBe(5);
    const samples = [
      { t: 0, bpm: 120 },
      { t: 5000, bpm: 150 },
      { t: 10000, bpm: 175 },
      { t: 60000, bpm: 175 },
    ];
    expect(zoneTimes(samples, 190)).toEqual([0, 5000, 5000, 0, 0]);
    expect(hrSummary(samples)).toEqual({ avg: 155, max: 175 });
  });

  it('estimates energy from heart rate', () => {
    expect(keytelKcalPerMin(150, 80, 35, 'male')).toBeGreaterThan(10);
    expect(keytelKcalPerMin(150, 65, 35, 'female')).toBeGreaterThan(7);
  });
});

describe('pace coach', () => {
  const base: Omit<PaceTick, 't' | 'paceSecPerKm'> = {
    phaseIndex: 0,
    phaseStartMs: 0,
    phaseSeconds: 1200,
    band: bandFor('easy', 400),
    bandKind: 'easy',
    walkPhase: false,
    allOut: false,
    movement: 'running',
    bpm: null,
    maxHr: 190,
    hrCapPct: 0.9,
    belt: false,
  };

  function run(coach: ReturnType<typeof createPaceCoach>, from: number, to: number, tick: Partial<PaceTick>) {
    const cues: { t: number; cue: string }[] = [];
    for (let t = from; t <= to; t += 1000) {
      const cue = coach({ ...base, t, paceSecPerKm: 400, ...tick });
      if (cue) cues.push({ t, cue });
    }
    return cues;
  }

  it('waits out the first minute and 45 s off pace before speaking', () => {
    const coach = createPaceCoach();
    const cues = run(coach, 0, 200_000, { paceSecPerKm: 340 });
    expect(cues[0]).toEqual({ t: 60_000 + 45_000, cue: 'paceTooFast' });
    expect(cues.every((cue, i) => i === 0 || cue.t - cues[i - 1]!.t >= 90_000)).toBe(true);
  });

  it('says nothing in short phases and on a treadmill', () => {
    expect(run(createPaceCoach(), 0, 120_000, { paceSecPerKm: 340, phaseSeconds: 45 })).toEqual([]);
    expect(run(createPaceCoach(), 0, 200_000, { paceSecPerKm: 340, belt: true })).toEqual([]);
  });

  it('trusts heart rate over a slow pace', () => {
    expect(run(createPaceCoach(), 0, 200_000, { paceSecPerKm: 470, bpm: 140 })).toEqual([]);
    expect(run(createPaceCoach(), 0, 200_000, { paceSecPerKm: 470 })[0]?.cue).toBe('paceTooSlow');
  });

  it('warns about a high heart rate first, at the lower cap for the care group', () => {
    const cues = run(createPaceCoach(), 0, 70_000, { bpm: 168, hrCapPct: 0.85 });
    expect(cues[0]).toEqual({ t: 60_000, cue: 'hrHigh' });
    expect(run(createPaceCoach(), 0, 70_000, { bpm: 168 })).toEqual([]);
    expect(run(createPaceCoach(), 0, 70_000, { bpm: 185, allOut: true })).toEqual([]);
  });

  it('notices walking in a run part and running in a walk break', () => {
    expect(run(createPaceCoach(), 0, 70_000, { movement: 'walking', band: null, bandKind: null })[0]?.cue).toBe('walkingInRun');
    expect(run(createPaceCoach(), 0, 40_000, { movement: 'running', walkPhase: true, band: null, bandKind: null })[0]?.cue).toBe('runningInWalk');
  });

  it('says "on pace" once after a correction', () => {
    const coach = createPaceCoach();
    const off = run(coach, 0, 110_000, { paceSecPerKm: 340 });
    const back = run(coach, 111_000, 300_000, { paceSecPerKm: 400 });
    expect(off.map((cue) => cue.cue)).toEqual(['paceTooFast']);
    expect(back.map((cue) => cue.cue)).toEqual(['paceOnTarget']);
  });
});

describe('run insights', () => {
  // Runs east along the equator: 1 m every 0.4 s = 2.5 m/s = 400 s/km.
  const route = (seconds: number, startMs = 0, paceSecPerKm = 400) =>
    Array.from({ length: seconds + 1 }, (_, i) => ({
      lat: 0,
      lng: (i * (1000 / paceSecPerKm)) / 111_320,
      altitude: null,
      accuracy: 5,
      speed: 1000 / paceSecPerKm,
      recordedAt: new Date(startMs + i * 1000).toISOString(),
    }));

  it('leaves pauses out of the run clock', async () => {
    const { activeTimeline } = await import('./insights');
    const first = route(60);
    const later = route(60, 600_000).map((point) => ({ ...point, lng: point.lng + first[first.length - 1]!.lng }));
    const line = activeTimeline([...first, ...later]);
    expect(line[line.length - 1]!.ms).toBe(120_000);
  });

  it('charts pace over distance', async () => {
    const { paceSeries } = await import('./insights');
    const series = paceSeries(route(600));
    expect(series.length).toBeGreaterThan(5);
    for (const item of series) expect(Math.abs(item.paceSecPerKm - 400)).toBeLessThan(5);
  });

  it('counts guided parts run on pace', async () => {
    const { phasesOnTarget } = await import('./insights');
    const workout = {
      typeId: 'easy-run' as const,
      name: 'Easy Run',
      length: 'standard' as const,
      phases: [
        { cue: 'easy' as const, label: 'Easy', effort: 'easy' as const, seconds: 300, kmh: 9, inclinePct: 1 },
        { cue: 'tempo' as const, label: 'Tempo', effort: 'hard' as const, seconds: 300, kmh: 11, inclinePct: 1 },
      ],
    };
    expect(phasesOnTarget(workout, route(600), 400)).toEqual({ hit: 1, total: 2 });
    expect(phasesOnTarget(workout, route(600), null)).toBeNull();
  });
});
