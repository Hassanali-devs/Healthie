import type { RunKind } from '../types';
import type { Block, Effort, PhaseCue, RunGroupId, RunLength, RunType, RunTypeId, Step } from './types';

const MIN = 60;

export const RUN_GROUPS: { id: RunGroupId; title: string; chip: string }[] = [
  { id: 'start', title: 'Start & recover', chip: 'Easy' },
  { id: 'burn', title: 'Lose weight', chip: 'Lose weight' },
  { id: 'endurance', title: 'Go longer', chip: 'Go longer' },
  { id: 'legs', title: 'Stronger legs', chip: 'Legs' },
  { id: 'speed', title: 'Get faster', chip: 'Speed' },
];

const by = <T,>(short: T, standard: T, long: T) => (length: RunLength): T => ({ short, standard, long })[length];

function step(cue: PhaseCue, label: string, effort: Effort, seconds: number, extra: Partial<Step> = {}): Step {
  return { cue, label, effort, seconds, ...extra };
}

const one = (...steps: Step[]): Block => ({ repeat: 1, steps });
const reps = (repeat: number, ...steps: Step[]): Block => ({ repeat, steps, dropLastStep: true });

const warmup = (minutes = 10) => one(step('warmup', 'Warm up', 'easy', minutes * MIN, { speedX: 0.9 }));
const cooldown = (minutes = 5) => one(step('cooldown', 'Cool down', 'walk', minutes * MIN));

const BOTH: readonly RunKind[] = ['outdoor', 'indoor'];
const OUTDOOR: readonly RunKind[] = ['outdoor'];
const TREADMILL: readonly RunKind[] = ['indoor'];

export const RUN_TYPES: readonly RunType[] = [
  {
    id: 'walk-run',
    group: 'start',
    name: 'Walk & Run',
    term: 'Run-walk',
    kinds: BOTH,
    tagline: 'Short jogs with walking breaks',
    goodFor: 'Your first weeks of running, or coming back after a break. Walk breaks let you run more without wearing out.',
    feel: 'Jog slowly enough to talk. Walk when the coach says so, even if you feel fine.',
    lengths: { short: '6 jogs', standard: '8 jogs', long: '10 jogs' },
    // A gentler start: half-minute jogs with longer walks, easier on joints while the body adapts.
    blocks: (length, { gentle }) => [
      one(step('warmup', 'Warm-up walk', 'walk', 5 * MIN)),
      gentle
        ? reps(by(6, 8, 10)(length), step('jog', 'Jog', 'easy', 30, { work: true }), step('walk', 'Walk', 'walk', 120))
        : reps(by(6, 8, 10)(length), step('jog', 'Jog', 'easy', 60, { work: true }), step('walk', 'Walk', 'walk', 90)),
      cooldown(5),
    ],
  },
  {
    id: 'power-walk',
    group: 'start',
    name: 'Power Walk',
    term: 'Brisk walk',
    kinds: BOTH,
    walking: true,
    tagline: 'Brisk walking, easy on your joints',
    goodFor: 'Staying active with little impact. Good on rest days or if running hurts.',
    feel: 'Walk as if you are late. You can talk, but you are breathing deeper.',
    lengths: { short: '20 min', standard: '30 min', long: '45 min' },
    blocks: (length) => [one(step('walk', 'Brisk walk', 'walk', by(20, 30, 45)(length) * MIN, { kmh: 5.6 }))],
  },
  {
    id: 'easy-run',
    group: 'start',
    name: 'Easy Run',
    term: 'Zone 2',
    kinds: BOTH,
    tagline: 'A relaxed run you can chat through',
    goodFor: 'Your base fitness. Most of your weekly running should feel like this.',
    feel: 'You can speak in full sentences the whole way. If you cannot, slow down.',
    lengths: { short: '20 min', standard: '30 min', long: '45 min' },
    blocks: (length) => [one(step('easy', 'Easy run', 'easy', by(20, 30, 45)(length) * MIN))],
  },
  {
    id: 'recovery-run',
    group: 'start',
    name: 'Recovery Run',
    term: 'Recovery',
    kinds: BOTH,
    tagline: 'Very slow, for the day after a hard run',
    goodFor: 'Keeping the habit while your legs recover.',
    feel: 'It should feel almost too slow. Stop if you are sore.',
    lengths: { short: '15 min', standard: '20 min', long: '30 min' },
    blocks: (length) => [one(step('easy', 'Very easy run', 'easy', by(15, 20, 30)(length) * MIN, { speedX: 0.9 }))],
  },
  {
    id: 'steady-burn',
    group: 'burn',
    name: 'Steady Burn',
    term: 'Moderate run',
    kinds: BOTH,
    tagline: 'One steady pace, plenty of calories',
    goodFor: 'Losing weight with a run you can repeat several times a week. Total weekly minutes matter most.',
    feel: 'You can say a short sentence, but not tell a story.',
    lengths: { short: '25 min', standard: '40 min', long: '55 min' },
    blocks: (length) => [
      warmup(5),
      one(step('steady', 'Steady run', 'steady', by(15, 30, 45)(length) * MIN, { work: true })),
      cooldown(5),
    ],
  },
  {
    id: 'ten-twenty-thirty',
    group: 'burn',
    name: '10-20-30',
    term: 'Speed intervals',
    kinds: OUTDOOR,
    vigorous: true,
    tagline: '30s easy, 20s steady, 10s fast, on repeat',
    goodFor: 'A lot of work in little time. In one 7-week study it improved 5K times with about half the usual training.',
    feel: 'Jog the 30, run the 20, go fast on the 10. Ten seconds is over before it hurts.',
    lengths: { short: '2 blocks', standard: '3 blocks', long: '4 blocks' },
    blocks: (length) => {
      const block = by(2, 3, 4)(length);
      const set: Step[] = Array.from({ length: 5 }, () => [
        step('easy', 'Easy', 'easy', 30, { brief: true }),
        step('steady', 'Steady', 'steady', 20, { brief: true }),
        step('sprint', 'Fast', 'max', 10, { brief: true, work: true }),
      ]).flat();
      return [warmup(), reps(block, ...set, step('recover', 'Recover', 'walk', 2 * MIN)), cooldown()];
    },
  },
  {
    id: 'incline-walk',
    group: 'burn',
    name: 'Incline Walk',
    term: '12-3-30',
    kinds: TREADMILL,
    vigorous: true,
    hills: true,
    walking: true,
    tagline: 'Steep treadmill walk, no running',
    goodFor: 'Burning calories with less impact than running. It takes longer than a run to burn the same amount.',
    feel: 'Breathing hard but in control. Do not hold the rails; lower the incline instead.',
    lengths: { short: '20 min climb', standard: '30 min climb', long: '40 min climb' },
    blocks: (length, { beginner, gentle }) => [
      one(step('warmup', 'Warm-up walk', 'walk', 3 * MIN, { kmh: 4.8, inclinePct: 1 })),
      one(step('incline', 'Incline walk', 'steady', by(20, 30, 40)(length) * MIN, { kmh: 4.8, inclinePct: beginner || gentle ? 6 : 12, work: true })),
      one(step('cooldown', 'Cool down', 'walk', 3 * MIN, { kmh: 4, inclinePct: 0 })),
    ],
  },
  {
    id: 'long-run',
    group: 'endurance',
    name: 'Long Run',
    term: 'Long slow distance',
    kinds: BOTH,
    tagline: 'Your longest run of the week, kept easy',
    goodFor: 'Stamina for a 5K, 10K or more. Once a week is enough.',
    feel: 'Slower than you think. You should finish feeling you could do a little more.',
    lengths: { short: '45 min', standard: '60 min', long: '90 min' },
    blocks: (length) => [one(step('easy', 'Long easy run', 'easy', by(45, 60, 90)(length) * MIN))],
  },
  {
    id: 'build-up',
    group: 'endurance',
    name: 'Build-Up Run',
    term: 'Progression run',
    kinds: BOTH,
    tagline: 'Start easy, finish strong',
    goodFor: 'Learning to pace yourself and run well on tired legs.',
    feel: 'Three gears: chatty, short sentences, then only a few words.',
    lengths: { short: '23 min', standard: '33 min', long: '48 min' },
    blocks: (length) => [
      one(
        step('easy', 'Easy', 'easy', by(10, 15, 20)(length) * MIN),
        step('steady', 'Steady', 'steady', by(7, 10, 15)(length) * MIN),
        step('strong', 'Strong finish', 'hard', by(3, 5, 10)(length) * MIN, { work: true }),
      ),
      cooldown(3),
    ],
  },
  {
    id: 'hill-repeats',
    group: 'legs',
    name: 'Hill Repeats',
    term: 'Uphill intervals',
    kinds: BOTH,
    vigorous: true,
    hills: true,
    tagline: 'Run up, walk down, repeat',
    goodFor: 'Stronger legs and faster running. It supports strength training but does not replace it.',
    feel: 'Hard but even. The last climb should look like the first.',
    lengths: { short: '6 hills', standard: '8 hills', long: '10 hills' },
    blocks: (length) => [
      warmup(),
      reps(
        by(6, 8, 10)(length),
        step('uphill', 'Uphill', 'hard', 45, { work: true, speedX: 0.9, inclinePct: 6 }),
        step('downhill', 'Walk down', 'walk', 90, { inclinePct: 0 }),
      ),
      cooldown(),
    ],
  },
  {
    id: 'hill-sprints',
    group: 'legs',
    name: 'Hill Sprints',
    term: 'Short hill sprints',
    kinds: OUTDOOR,
    vigorous: true,
    hills: true,
    tagline: '10 seconds all-out, full rest',
    goodFor: 'Leg power and a stronger push-off. Short sprints with long rests.',
    feel: 'Nearly all-out for 10 seconds, then walk until you are fully recovered.',
    lengths: { short: '4 sprints', standard: '6 sprints', long: '8 sprints' },
    blocks: (length) => [
      warmup(),
      reps(by(4, 6, 8)(length), step('sprint', 'Hill sprint', 'max', 10, { work: true }), step('recover', 'Walk & recover', 'walk', 2 * MIN)),
      cooldown(),
    ],
  },
  {
    id: 'rolling-hills',
    group: 'legs',
    name: 'Rolling Hills',
    term: 'Incline intervals',
    kinds: TREADMILL,
    hills: true,
    tagline: 'The incline goes up and down',
    goodFor: 'Hill strength without needing a hill. Your speed stays the same while the slope changes.',
    feel: 'Comfortable on the flats, working on the climbs.',
    lengths: { short: '2 rounds', standard: '3 rounds', long: '4 rounds' },
    blocks: (length) => [
      warmup(5),
      {
        repeat: by(2, 3, 4)(length),
        steps: [
          step('easy', 'Flat', 'easy', 2 * MIN, { speedX: 0.9, inclinePct: 1 }),
          step('incline', 'Climb', 'steady', 2 * MIN, { speedX: 0.9, inclinePct: 3 }),
          step('incline', 'Steep climb', 'hard', 2 * MIN, { speedX: 0.9, inclinePct: 5, work: true }),
          step('easy', 'Ease off', 'easy', 2 * MIN, { speedX: 0.9, inclinePct: 2 }),
        ],
      },
      cooldown(3),
    ],
  },
  {
    id: 'speed-play',
    group: 'speed',
    name: 'Speed Play',
    term: 'Fartlek',
    kinds: BOTH,
    vigorous: true,
    tagline: 'Fast and slow bursts of mixed length',
    goodFor: 'Speed and fitness without chasing exact paces. A fun first step into faster running.',
    feel: 'Fast, not flat out. Jog the easy parts until your breathing settles.',
    lengths: { short: '1 round', standard: '2 rounds', long: '2 big rounds' },
    blocks: (length) => {
      const ladder = length === 'long' ? [1, 2, 3, 3, 2, 1] : [1, 2, 3, 2, 1];
      return [
        warmup(),
        reps(
          length === 'short' ? 1 : 2,
          ...ladder.flatMap((minutes) => [
            step('hard', 'Fast', 'hard', minutes * MIN, { work: true }),
            step('recover', 'Easy jog', 'easy', minutes * MIN, { speedX: 0.85 }),
          ]),
        ),
        cooldown(),
      ];
    },
  },
  {
    id: 'tempo',
    group: 'speed',
    name: 'Tempo Run',
    term: 'Threshold',
    kinds: BOTH,
    vigorous: true,
    tagline: 'Comfortably hard, held steady',
    goodFor: 'Holding a faster pace for longer, like a 5K or 10K.',
    feel: 'A few words at a time. Hard, but you could keep going for an hour if you had to.',
    lengths: { short: '15 min tempo', standard: '20 min tempo', long: '30 min tempo' },
    blocks: (length) => [
      warmup(),
      one(step('tempo', 'Tempo', 'hard', by(15, 20, 30)(length) * MIN, { work: true, speedX: 1.17 })),
      cooldown(),
    ],
  },
  {
    id: 'cruise-intervals',
    group: 'speed',
    name: 'Cruise Intervals',
    term: 'Threshold repeats',
    kinds: BOTH,
    vigorous: true,
    tagline: 'A tempo run split into pieces',
    goodFor: 'The same benefit as a tempo run, with short breaks that make it easier to finish.',
    feel: 'Same effort as a tempo: a few words at a time. Do not speed up because of the breaks.',
    lengths: { short: '3 × 5 min', standard: '4 × 5 min', long: '5 × 5 min' },
    blocks: (length) => [
      warmup(),
      reps(
        by(3, 4, 5)(length),
        step('tempo', 'Tempo', 'hard', 5 * MIN, { work: true, speedX: 1.17 }),
        step('recover', 'Easy jog', 'easy', 60, { speedX: 0.85 }),
      ),
      cooldown(),
    ],
  },
  {
    id: 'four-by-four',
    group: 'speed',
    name: '4×4 Intervals',
    term: 'Norwegian 4×4',
    kinds: BOTH,
    vigorous: true,
    tagline: '4 minutes hard, 3 minutes easy',
    goodFor: 'Raising your top fitness (VO2 max). Once a week is plenty.',
    feel: 'By the last minute of each one you can only say a word or two.',
    lengths: { short: '3 × 4 min', standard: '4 × 4 min', long: '5 × 4 min' },
    blocks: (length) => [
      warmup(),
      reps(
        by(3, 4, 5)(length),
        step('hard', 'Hard', 'hard', 4 * MIN, { work: true, speedX: 1.25 }),
        step('recover', 'Easy jog', 'easy', 3 * MIN, { speedX: 0.85 }),
      ),
      cooldown(),
    ],
  },
  {
    id: 'strides',
    group: 'speed',
    name: 'Easy + Strides',
    term: 'Strides',
    kinds: OUTDOOR,
    tagline: 'An easy run with quick 20s pick-ups',
    goodFor: 'Quick feet and better form without a tiring session.',
    feel: 'Strides are fast and relaxed, not a sprint. Walk or jog until you feel fresh.',
    lengths: { short: '4 strides', standard: '6 strides', long: '8 strides' },
    blocks: (length) => [
      one(step('easy', 'Easy run', 'easy', by(15, 25, 35)(length) * MIN)),
      reps(by(4, 6, 8)(length), step('stride', 'Stride', 'hard', 20, { work: true }), step('recover', 'Easy', 'walk', 60)),
      cooldown(3),
    ],
  },
];

const BY_ID = new Map<string, RunType>(RUN_TYPES.map((type) => [type.id, type]));

export function runTypeById(id: string | null | undefined): RunType | null {
  return (id && BY_ID.get(id)) || null;
}

export function isRunTypeId(id: string | null | undefined): id is RunTypeId {
  return !!id && BY_ID.has(id);
}

export function runTypesFor(kind: RunKind): RunType[] {
  return RUN_TYPES.filter((type) => type.kinds.includes(kind));
}
