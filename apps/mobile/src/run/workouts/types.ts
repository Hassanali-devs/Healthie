import type { RunKind } from '../types';

export type RunTypeId =
  | 'walk-run'
  | 'power-walk'
  | 'easy-run'
  | 'recovery-run'
  | 'steady-burn'
  | 'ten-twenty-thirty'
  | 'incline-walk'
  | 'long-run'
  | 'build-up'
  | 'hill-repeats'
  | 'hill-sprints'
  | 'rolling-hills'
  | 'speed-play'
  | 'tempo'
  | 'cruise-intervals'
  | 'four-by-four'
  | 'strides';

export type RunGroupId = 'start' | 'burn' | 'endurance' | 'legs' | 'speed';
export type RunLength = 'short' | 'standard' | 'long';
export type Effort = 'walk' | 'easy' | 'steady' | 'hard' | 'max';

/** What the coach says when the phase starts. */
export type PhaseCue =
  | 'warmup'
  | 'walk'
  | 'jog'
  | 'easy'
  | 'steady'
  | 'tempo'
  | 'hard'
  | 'sprint'
  | 'uphill'
  | 'downhill'
  | 'recover'
  | 'stride'
  | 'strong'
  | 'incline'
  | 'cooldown';

export type Step = {
  cue: PhaseCue;
  label: string;
  effort: Effort;
  seconds: number;
  /** Counts towards "6 of 8 done". */
  work?: boolean;
  /** Too short for a sentence; the coach says one word. */
  brief?: boolean;
  /** Treadmill speed as a multiple of the athlete's easy speed. */
  speedX?: number;
  /** Fixed treadmill speed, used where the workout is defined by it. */
  kmh?: number;
  inclinePct?: number;
};

/** A group of steps done `repeat` times. The last recovery is dropped when the next block is easy anyway. */
export type Block = { repeat: number; steps: Step[]; dropLastStep?: boolean };

export type WorkoutPhase = {
  cue: PhaseCue;
  label: string;
  effort: Effort;
  seconds: number;
  work?: boolean;
  brief?: boolean;
  rep?: number;
  reps?: number;
  kmh: number;
  inclinePct: number;
  /** The athlete moved on early; `seconds` then holds the time actually spent. */
  skipped?: boolean;
};

/** Snapshot stored with the run, so a later catalogue change never rewrites history. */
export type RunWorkout = {
  typeId: RunTypeId;
  name: string;
  length: RunLength;
  phases: WorkoutPhase[];
};

/** `gentle`: the body check asks for a gentler start (shorter jogs, lower incline). */
export type BuildOptions = { beginner?: boolean; gentle?: boolean };

export type RunType = {
  id: RunTypeId;
  group: RunGroupId;
  name: string;
  /** The term runners use, shown small under the name. */
  term: string;
  kinds: readonly RunKind[];
  tagline: string;
  goodFor: string;
  feel: string;
  /** Vigorous sessions need an easy day after them and a health check for some people. */
  vigorous?: boolean;
  hills?: boolean;
  walking?: boolean;
  lengths: Record<RunLength, string>;
  blocks: (length: RunLength, options: BuildOptions) => Block[];
};
