export type Equipment = 'dumbbells' | 'barbell' | 'kettlebell' | 'machines' | 'bodyweight' | 'bands';

export type Exercise = {
  id: string;
  name: string;
  equipment: Equipment[];
  pattern: string;
  primaryMuscle: string;
  difficulty: 'beginner' | 'intermediate';
  contraindicationTags: string[];
  setup: string[];
  execution: string[];
  tips: string[];
  mistakes: string[];
  alternatives: string[];
  cameraMode: 'none' | 'pending';
  measure: 'reps' | 'seconds';
  sets: number;
  repLow: number;
  repHigh: number;
  restSeconds: number;
};

const draft = 'Draft text. Not trainer-reviewed. No video is licensed for this exercise.';

export const EXERCISES: Exercise[] = [
  ex('bodyweight-squat', 'Bodyweight squat', ['bodyweight'], 'squat', 'Quads', 'beginner', ['knee'], ['pending'], 3, 8, 12),
  ex('push-up', 'Push-up', ['bodyweight'], 'push', 'Chest', 'beginner', ['wrist', 'shoulder'], ['pending'], 3, 6, 12),
  ex('incline-push-up', 'Incline push-up', ['bodyweight'], 'push', 'Chest', 'beginner', ['wrist'], ['none'], 3, 8, 12),
  ex('glute-bridge', 'Glute bridge', ['bodyweight'], 'hinge', 'Glutes', 'beginner', [], ['none'], 3, 10, 15),
  ex('bird-dog', 'Bird dog', ['bodyweight'], 'core', 'Core', 'beginner', [], ['none'], 3, 6, 10),
  ex('dead-bug', 'Dead bug', ['bodyweight'], 'core', 'Core', 'beginner', [], ['none'], 3, 6, 10),
  ex('plank', 'Plank', ['bodyweight'], 'core', 'Core', 'beginner', ['wrist'], ['none'], 3, 20, 40),
  ex('calf-raise', 'Calf raise', ['bodyweight'], 'squat', 'Calves', 'beginner', [], ['none'], 3, 10, 15),
  ex('walking-lunge', 'Walking lunge', ['bodyweight'], 'squat', 'Quads', 'beginner', ['knee'], ['none'], 3, 8, 12),
  ex('step-up', 'Step-up', ['bodyweight'], 'squat', 'Quads', 'beginner', ['knee'], ['none'], 3, 8, 12),
  ex('goblet-squat', 'Goblet squat', ['dumbbells'], 'squat', 'Quads', 'beginner', ['knee'], ['none'], 3, 8, 12),
  ex('dumbbell-rdl', 'Dumbbell Romanian deadlift', ['dumbbells'], 'hinge', 'Hamstrings', 'beginner', ['back'], ['none'], 3, 8, 12),
  ex('dumbbell-press', 'Dumbbell press', ['dumbbells'], 'push', 'Chest', 'beginner', [], ['none'], 3, 8, 12),
  ex('one-arm-row', 'One-arm dumbbell row', ['dumbbells'], 'pull', 'Back', 'beginner', [], ['none'], 3, 8, 12),
  ex('dumbbell-shoulder-press', 'Dumbbell shoulder press', ['dumbbells'], 'push', 'Shoulders', 'beginner', ['shoulder'], ['none'], 3, 8, 12),
  ex('split-squat', 'Split squat', ['dumbbells'], 'squat', 'Quads', 'beginner', ['knee'], ['none'], 3, 8, 12),
  ex('farmer-carry', 'Farmer carry', ['dumbbells'], 'carry', 'Grip', 'beginner', [], ['none'], 3, 20, 40),
  ex('band-row', 'Band row', ['bands'], 'pull', 'Back', 'beginner', [], ['none'], 3, 10, 15),
  ex('band-pull-apart', 'Band pull-apart', ['bands'], 'pull', 'Upper back', 'beginner', ['shoulder'], ['none'], 3, 12, 20),
  ex('lat-pulldown', 'Lat pulldown', ['machines'], 'pull', 'Back', 'beginner', ['shoulder'], ['none'], 3, 8, 12),
  ex('seated-row', 'Seated machine row', ['machines'], 'pull', 'Back', 'beginner', [], ['none'], 3, 8, 12),
  ex('leg-press', 'Leg press', ['machines'], 'squat', 'Quads', 'beginner', ['knee'], ['none'], 3, 8, 12),
  ex('barbell-squat', 'Barbell back squat', ['barbell'], 'squat', 'Quads', 'intermediate', ['knee', 'back'], ['none'], 3, 5, 8),
  ex('barbell-bench', 'Barbell bench press', ['barbell'], 'push', 'Chest', 'intermediate', ['shoulder'], ['none'], 3, 5, 8),
  ex('hip-thrust', 'Hip thrust', ['dumbbells'], 'hinge', 'Glutes', 'beginner', [], ['none'], 3, 8, 12),
  ex('lateral-raise', 'Dumbbell lateral raise', ['dumbbells'], 'push', 'Shoulders', 'beginner', ['shoulder'], ['none'], 3, 10, 15),
  ex('bicep-curl', 'Dumbbell curl', ['dumbbells'], 'pull', 'Biceps', 'beginner', [], ['none'], 3, 8, 12),
  ex('tricep-extension', 'Overhead tricep extension', ['dumbbells'], 'push', 'Triceps', 'beginner', ['shoulder'], ['none'], 3, 8, 12),
  ex('reverse-lunge', 'Reverse lunge', ['bodyweight'], 'squat', 'Quads', 'beginner', ['knee'], ['none'], 3, 8, 12),
  ex('side-plank', 'Side plank', ['bodyweight'], 'core', 'Core', 'beginner', [], ['none'], 3, 20, 40),
  ex('mountain-climber', 'Mountain climber', ['bodyweight'], 'core', 'Core', 'intermediate', ['wrist'], ['none'], 3, 20, 40),
  ex('jumping-jack', 'Jumping jack', ['bodyweight'], 'cardio', 'Full body', 'beginner', [], ['none'], 3, 30, 45),
  ex('wall-sit', 'Wall sit', ['bodyweight'], 'squat', 'Quads', 'beginner', ['knee'], ['none'], 3, 20, 40),
  ex('good-morning', 'Band good morning', ['bands'], 'hinge', 'Hamstrings', 'beginner', ['back'], ['none'], 3, 10, 15),
  ex('chest-fly', 'Dumbbell chest fly', ['dumbbells'], 'push', 'Chest', 'beginner', ['shoulder'], ['none'], 3, 10, 15),
  ex('face-pull', 'Band face pull', ['bands'], 'pull', 'Upper back', 'beginner', ['shoulder'], ['none'], 3, 12, 15),
  ex('kettlebell-swing', 'Kettlebell swing', ['kettlebell'], 'hinge', 'Glutes', 'beginner', ['back'], ['none'], 3, 10, 15),
  ex('kettlebell-goblet-squat', 'Kettlebell goblet squat', ['kettlebell'], 'squat', 'Quads', 'beginner', ['knee'], ['none'], 3, 8, 12),
  ex('kettlebell-row', 'Kettlebell row', ['kettlebell'], 'pull', 'Back', 'beginner', [], ['none'], 3, 8, 12),
];

function ex(
  id: string,
  name: string,
  equipment: Equipment[],
  pattern: string,
  primaryMuscle: string,
  difficulty: 'beginner' | 'intermediate',
  contraindicationTags: string[],
  camera: Array<'none' | 'pending'>,
  sets: number,
  repLow: number,
  repHigh: number,
): Exercise {
  return {
    id,
    name,
    equipment,
    pattern,
    primaryMuscle,
    difficulty,
    contraindicationTags,
    setup: [`Set up for ${name.toLowerCase()}.`, draft],
    execution: ['Move in a range you can control.', 'Stop if you feel pain, dizziness, or numbness.'],
    tips: ['Keep a steady breath.', 'Use the same setup when you compare sessions.'],
    mistakes: ['Rushing the range of motion.', 'Changing the setup between sets you want to compare.'],
    alternatives: [],
    cameraMode: camera[0] ?? 'none',
    measure: 'reps',
    sets,
    repLow,
    repHigh,
    restSeconds: pattern === 'core' ? 45 : 90,
  };
}

for (const exercise of EXERCISES) {
  exercise.alternatives = EXERCISES.filter(
    (other) => other.pattern === exercise.pattern && other.id !== exercise.id,
  )
    .slice(0, 3)
    .map((other) => other.id);
  if (['plank', 'farmer-carry', 'side-plank', 'mountain-climber', 'jumping-jack', 'wall-sit'].includes(exercise.id)) {
    exercise.measure = 'seconds';
  }
}

export function exerciseById(id: string): Exercise | undefined {
  return EXERCISES.find((exercise) => exercise.id === id);
}

/** Moves that land or bounce. People who need a gentler start get a low-impact swap instead. */
export const HIGH_IMPACT_IDS: readonly string[] = ['jumping-jack', 'mountain-climber'];

/** Low-impact swaps in order of preference; the first one that avoids the flagged areas wins. */
const LOW_IMPACT_SWAPS: Record<string, string[]> = {
  'jumping-jack': ['step-up', 'calf-raise', 'glute-bridge'],
  'mountain-climber': ['dead-bug', 'bird-dog'],
};

export function isHighImpact(id: string): boolean {
  return HIGH_IMPACT_IDS.includes(id);
}

/** The low-impact move to use instead of `id`, or null when `id` is already low impact. */
export function lowImpactSwap(id: string, limitationTags: readonly string[] = [], taken: readonly string[] = []): string | null {
  const options = LOW_IMPACT_SWAPS[id]?.filter((option) => !taken.includes(option));
  if (!options?.length) return null;
  const blocked = new Set(limitationTags);
  const fits = options.find((option) => !exerciseById(option)?.contraindicationTags.some((tag) => blocked.has(tag)));
  return fits ?? options[options.length - 1]!;
}
