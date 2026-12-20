import type { Movement } from './movement';
import type { Effort, PhaseCue } from './workouts/types';

/**
 * Personal pace ranges and heart-rate zones, and the timing rules for when the coach speaks up.
 * Paces are seconds per km; a lower number is faster.
 */

export type PaceBand = { fastSecPerKm: number; slowSecPerKm: number };
export type BandKind = 'veryEasy' | 'easy' | 'steady' | 'tempo' | 'hard';

/** Each band as a share of easy pace: [fast end, slow end]. */
export const BAND_RATIO: Record<BandKind, [number, number]> = {
  veryEasy: [1.1, 1.25],
  easy: [0.97, 1.1],
  steady: [0.9, 0.97],
  tempo: [0.82, 0.9],
  hard: [0.75, 0.84],
};

/** Paces outside this are walks or GPS errors, not runs. */
const RUN_PACE_MIN = 180;
const RUN_PACE_MAX = 600;
const EASY_TYPES = new Set(['easy-run', 'recovery-run', 'long-run']);

export type PaceHistoryRun = { runType: string | null; distanceM: number; durationMs: number; kind?: 'outdoor' | 'indoor' };

/**
 * Easy pace from history: the median of recent easy or free runs of 10 min or more (free runs tend to be
 * a little quicker than easy, so they're slowed by 5%). Falls back to the saved easy treadmill speed.
 */
export function easyPaceFrom(runs: readonly PaceHistoryRun[], easyKmh: number | null = null): number | null {
  const paces: number[] = [];
  for (const run of runs.slice(0, 20)) {
    if (run.durationMs < 10 * 60_000 || run.distanceM < 500) continue;
    if (run.runType != null && !EASY_TYPES.has(run.runType)) continue;
    const pace = run.durationMs / 1000 / (run.distanceM / 1000);
    if (pace < RUN_PACE_MIN || pace > RUN_PACE_MAX) continue;
    paces.push(run.runType == null ? pace * 1.05 : pace);
  }
  if (paces.length) {
    paces.sort((a, b) => a - b);
    const mid = Math.floor(paces.length / 2);
    return Math.round(paces.length % 2 ? paces[mid]! : (paces[mid - 1]! + paces[mid]!) / 2);
  }
  if (easyKmh && easyKmh > 0) return Math.round(3600 / easyKmh);
  return null;
}

/** Which band a phase is coached to, or null when it has no pace target (walking, hills, all-out bursts). */
export function bandKindFor(phase: { cue: PhaseCue; effort: Effort }): BandKind | null {
  switch (phase.cue) {
    case 'walk':
    case 'uphill':
    case 'downhill':
    case 'incline':
    case 'sprint':
    case 'stride':
      return null;
    case 'recover':
    case 'cooldown':
      return 'veryEasy';
    case 'warmup':
    case 'jog':
    case 'easy':
      return 'easy';
    case 'steady':
    case 'strong':
      return 'steady';
    case 'tempo':
      return 'tempo';
    case 'hard':
      return 'hard';
  }
  return phase.effort === 'easy' ? 'easy' : phase.effort === 'steady' ? 'steady' : phase.effort === 'hard' ? 'hard' : null;
}

export function bandFor(kind: BandKind, easyPace: number): PaceBand {
  const [fast, slow] = BAND_RATIO[kind];
  return { fastSecPerKm: Math.round(easyPace * fast), slowSecPerKm: Math.round(easyPace * slow) };
}

export type PaceVerdict = 'fast' | 'slow' | 'on';

export function paceVerdict(paceSecPerKm: number, band: PaceBand): PaceVerdict {
  if (paceSecPerKm < band.fastSecPerKm) return 'fast';
  if (paceSecPerKm > band.slowSecPerKm) return 'slow';
  return 'on';
}

/* Heart rate ---------------------------------------------------------------------------------- */

/** Zone 1–5 by share of max heart rate: <60, 60–70, 70–80, 80–90, 90+. */
export function hrZone(bpm: number, maxHr: number): 1 | 2 | 3 | 4 | 5 {
  const share = bpm / maxHr;
  if (share < 0.6) return 1;
  if (share < 0.7) return 2;
  if (share < 0.8) return 3;
  if (share < 0.9) return 4;
  return 5;
}

/** Heart-rate share of max each band is meant to sit in. */
const BAND_HR: Record<BandKind, [number, number]> = {
  veryEasy: [0, 0.72],
  easy: [0, 0.8],
  steady: [0.72, 0.87],
  tempo: [0.82, 0.92],
  hard: [0.85, 1],
};

export function hrInBand(bpm: number, maxHr: number, kind: BandKind): boolean {
  const [low, high] = BAND_HR[kind];
  const share = bpm / maxHr;
  return share >= low && share <= high;
}

export type HrSample = { t: number; bpm: number };

/** Milliseconds spent in each zone (index 0 = zone 1). Gaps over 30 s aren't counted. */
export function zoneTimes(samples: readonly HrSample[], maxHr: number): [number, number, number, number, number] {
  const out: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (let index = 1; index < samples.length; index += 1) {
    const prev = samples[index - 1]!;
    const gap = samples[index]!.t - prev.t;
    if (gap <= 0 || gap > 30_000) continue;
    out[hrZone(prev.bpm, maxHr) - 1] += gap;
  }
  return out;
}

export function hrSummary(samples: readonly HrSample[]): { avg: number; max: number } | null {
  if (!samples.length) return null;
  let sum = 0;
  let max = 0;
  for (const sample of samples) {
    sum += sample.bpm;
    if (sample.bpm > max) max = sample.bpm;
  }
  return { avg: Math.round(sum / samples.length), max: Math.round(max) };
}

/** Keytel et al. (2005) energy from heart rate, kcal per minute. Needs age, weight and sex. */
export function keytelKcalPerMin(bpm: number, weightKg: number, ageYears: number, sex: 'female' | 'male'): number {
  const kj =
    sex === 'male'
      ? -55.0969 + 0.6309 * bpm + 0.1988 * weightKg + 0.2017 * ageYears
      : -20.4022 + 0.4472 * bpm - 0.1263 * weightKg + 0.074 * ageYears;
  return Math.max(0, kj / 4.184);
}

/* Coach timing -------------------------------------------------------------------------------- */

export type PaceCue = 'paceTooFast' | 'paceTooSlow' | 'paceOnTarget' | 'hrHigh' | 'walkingInRun' | 'runningInWalk';

export type PaceTick = {
  /** Active (pause-free) run time in ms. */
  t: number;
  /** Which phase is running, and when it began on the same clock. */
  phaseIndex: number;
  phaseStartMs: number;
  phaseSeconds: number;
  /** Null for phases with no pace target. */
  band: PaceBand | null;
  bandKind: BandKind | null;
  walkPhase: boolean;
  allOut: boolean;
  /** Pace over the last 30 s. */
  paceSecPerKm: number | null;
  movement: Movement | null;
  bpm: number | null;
  maxHr: number;
  hrCapPct: number;
  /** Treadmill: the belt sets the pace, so only heart-rate cues apply. */
  belt: boolean;
};

export const PACE_RULES = {
  outOfBandMs: 45_000,
  gapMs: 90_000,
  phaseSettleMs: 60_000,
  minPhaseSec: 60,
  hrHighMs: 60_000,
  hrGapMs: 120_000,
  walkingMs: 60_000,
  runningInWalkMs: 30_000,
};

/**
 * Decides, tick by tick, whether the coach should say something about pace or heart rate.
 * Heart rate comes first: a safety cue beats any pace cue, and a slow pace with heart rate already in
 * range (a hill, a hot day) gets no "speed up".
 */
export function createPaceCoach() {
  let phaseIndex = -1;
  let offSince: number | null = null;
  let offWay: PaceVerdict | null = null;
  let lastCueAt = -Infinity;
  let lastHrCueAt = -Infinity;
  let hrHighSince: number | null = null;
  let walkingSince: number | null = null;
  let runningSince: number | null = null;
  let warned = false;
  let movementCued = false;

  return (tick: PaceTick): PaceCue | null => {
    if (tick.phaseIndex !== phaseIndex) {
      phaseIndex = tick.phaseIndex;
      offSince = null;
      offWay = null;
      walkingSince = null;
      runningSince = null;
      warned = false;
      movementCued = false;
    }

    if (tick.bpm != null && !tick.allOut) {
      const high = tick.bpm / tick.maxHr > tick.hrCapPct;
      hrHighSince = high ? (hrHighSince ?? tick.t) : null;
      if (hrHighSince != null && tick.t - hrHighSince >= PACE_RULES.hrHighMs && tick.t - lastHrCueAt >= PACE_RULES.hrGapMs) {
        lastHrCueAt = tick.t;
        lastCueAt = tick.t;
        return 'hrHigh';
      }
    } else {
      hrHighSince = null;
    }

    const inPhase = tick.t - tick.phaseStartMs;
    if (!tick.belt && tick.movement) {
      if (!tick.walkPhase && !tick.allOut && tick.movement === 'walking') {
        walkingSince ??= tick.t;
        if (!movementCued && tick.t - walkingSince >= PACE_RULES.walkingMs && tick.t - lastCueAt >= PACE_RULES.gapMs) {
          movementCued = true;
          lastCueAt = tick.t;
          return 'walkingInRun';
        }
      } else walkingSince = null;
      if (tick.walkPhase && tick.movement === 'running') {
        runningSince ??= tick.t;
        if (!movementCued && tick.t - runningSince >= PACE_RULES.runningInWalkMs && tick.t - lastCueAt >= PACE_RULES.gapMs) {
          movementCued = true;
          lastCueAt = tick.t;
          return 'runningInWalk';
        }
      } else runningSince = null;
    }

    if (tick.belt || !tick.band || !tick.bandKind || tick.paceSecPerKm == null) return null;
    if (tick.phaseSeconds < PACE_RULES.minPhaseSec || inPhase < PACE_RULES.phaseSettleMs) return null;
    if (tick.movement === 'stopped' || tick.movement === 'vehicle') return null;

    let verdict = paceVerdict(tick.paceSecPerKm, tick.band);
    if (verdict === 'slow' && tick.bpm != null && hrInBand(tick.bpm, tick.maxHr, tick.bandKind)) verdict = 'on';

    if (verdict === 'on') {
      const wasOff = warned;
      offSince = null;
      offWay = null;
      if (wasOff && tick.t - lastCueAt >= PACE_RULES.gapMs) {
        warned = false;
        lastCueAt = tick.t;
        return 'paceOnTarget';
      }
      return null;
    }
    if (verdict !== offWay) {
      offWay = verdict;
      offSince = tick.t;
    }
    if (offSince != null && tick.t - offSince >= PACE_RULES.outOfBandMs && tick.t - lastCueAt >= PACE_RULES.gapMs) {
      lastCueAt = tick.t;
      offSince = tick.t;
      warned = true;
      return verdict === 'fast' ? 'paceTooFast' : 'paceTooSlow';
    }
    return null;
  };
}
