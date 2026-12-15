/**
 * Geometry for the muscle map: a front and a back figure built from soft segments,
 * one segment per muscle group, so the worked muscle can light up on its own.
 * Plain data — no React Native imports — so it can be rendered and checked outside the app.
 */
export type MuscleGroup =
  | 'chest'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'core'
  | 'upperBack'
  | 'back'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves';

/** `group: null` is anatomy that never lights up (head, neck, hips, hands, feet). */
export type BodyShape =
  | { kind: 'circle'; cx: number; cy: number; r: number; group: MuscleGroup | null }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r: number; group: MuscleGroup | null }
  /** A capsule: a round-capped line `w` thick. */
  | { kind: 'limb'; x1: number; y1: number; x2: number; y2: number; w: number; group: MuscleGroup | null };

export const BODY_VIEWBOX = { width: 120, height: 256 } as const;

const MID = BODY_VIEWBOX.width / 2;

function mirror(shape: BodyShape): BodyShape {
  if (shape.kind === 'circle') return { ...shape, cx: MID * 2 - shape.cx };
  if (shape.kind === 'rect') return { ...shape, x: MID * 2 - shape.x - shape.w };
  return { ...shape, x1: MID * 2 - shape.x1, x2: MID * 2 - shape.x2 };
}

/** Shapes are drawn for the viewer's left side and mirrored across the midline. */
const both = (shapes: BodyShape[]): BodyShape[] => shapes.flatMap((shape) => [shape, mirror(shape)]);

const HEAD: BodyShape[] = [
  { kind: 'circle', cx: MID, cy: 22, r: 13, group: null },
  { kind: 'rect', x: 54.5, y: 37, w: 11, h: 6, r: 3, group: null },
];

/** Arms and legs share one silhouette front and back; only what they stand for changes. */
function limbs(upperArm: MuscleGroup, thigh: MuscleGroup): BodyShape[] {
  return both([
    { kind: 'circle', cx: 30, cy: 56, r: 10.5, group: 'shoulders' },
    { kind: 'limb', x1: 27, y1: 76, x2: 24, y2: 100, w: 13, group: upperArm },
    { kind: 'limb', x1: 22, y1: 116, x2: 19, y2: 140, w: 11, group: 'forearms' },
    { kind: 'circle', cx: 18, cy: 154, r: 6, group: null },
    { kind: 'limb', x1: 50, y1: 141, x2: 48, y2: 178, w: 17, group: thigh },
    { kind: 'limb', x1: 47, y1: 198, x2: 46, y2: 232, w: 13, group: 'calves' },
    { kind: 'limb', x1: 45, y1: 246, x2: 41, y2: 246, w: 8, group: null },
  ]);
}

export const FRONT_BODY: BodyShape[] = [
  ...HEAD,
  ...both([{ kind: 'rect', x: 43.5, y: 46, w: 15.5, h: 22, r: 7, group: 'chest' }]),
  { kind: 'rect', x: 45, y: 71, w: 30, h: 42, r: 9, group: 'core' },
  { kind: 'rect', x: 44, y: 116, w: 32, h: 13, r: 6.5, group: null },
  ...limbs('biceps', 'quads'),
];

export const BACK_BODY: BodyShape[] = [
  ...HEAD,
  { kind: 'rect', x: 43.5, y: 46, w: 33, h: 17, r: 7, group: 'upperBack' },
  ...both([{ kind: 'rect', x: 43.5, y: 66, w: 15.5, h: 28, r: 7, group: 'back' }]),
  { kind: 'rect', x: 47, y: 97, w: 26, h: 12, r: 6, group: 'back' },
  ...both([{ kind: 'rect', x: 43.5, y: 112, w: 15.5, h: 18, r: 7.5, group: 'glutes' }]),
  ...limbs('triceps', 'hamstrings'),
];

const ALL: MuscleGroup[] = [
  'chest',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'core',
  'upperBack',
  'back',
  'glutes',
  'quads',
  'hamstrings',
  'calves',
];

/** Catalog `primaryMuscle` labels → the segments that light up. */
const BY_LABEL: Record<string, MuscleGroup[]> = {
  quads: ['quads'],
  chest: ['chest'],
  glutes: ['glutes'],
  core: ['core'],
  calves: ['calves'],
  hamstrings: ['hamstrings'],
  back: ['back'],
  shoulders: ['shoulders'],
  grip: ['forearms'],
  'upper back': ['upperBack'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  'full body': ALL,
};

/** Empty when the label is not one the map knows — the figure then stays neutral. */
export function muscleGroups(primaryMuscle: string): MuscleGroup[] {
  return BY_LABEL[primaryMuscle.trim().toLowerCase()] ?? [];
}
