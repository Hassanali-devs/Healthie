import type { ConditionId } from './health';
import { programById, type ProgramLevel } from './programs';
import type { Goal } from './training';
import { daysBetween } from './units';

export type JourneyPhotoKey = 'press' | 'squat' | 'strength' | 'row' | 'stretch' | 'run';

export type JourneyPhase = {
  name: string;
  weekStart: number;
  weekEnd: number;
  focus: string;
  /** WorkoutProgram ids reused as session templates for this phase. */
  sessionProgramIds: string[];
  fuelFocus?: string;
};

export type TransformationJourney = {
  id: string;
  title: string;
  subtitle: string;
  pitch: string;
  durationWeeks: number;
  level: ProgramLevel;
  minutesPerSession: number;
  equipment: string[];
  includes: string[];
  outcomeFocus: string;
  goalTags: Goal[];
  conditionTags: ConditionId[];
  safetyNote?: string;
  featured?: boolean;
  photoKey: JourneyPhotoKey;
  phases: JourneyPhase[];
};

function phase(
  name: string,
  weekStart: number,
  weekEnd: number,
  focus: string,
  sessionProgramIds: string[],
  fuelFocus?: string,
): JourneyPhase {
  return { name, weekStart, weekEnd, focus, sessionProgramIds, fuelFocus };
}

export const JOURNEYS: TransformationJourney[] = [
  {
    id: '90-days-hot',
    title: '3 Month Weight Loss',
    subtitle: 'Lose fat and get fit in 12 weeks',
    pitch:
      'A full 3 month plan made for real life in Pakistan: busy weeks, family meals and no crash diets. You do simple strength workouts, walk every day and eat a little less of the things that add weight. You check your weight and waist every two weeks, so you can see it working.',
    durationWeeks: 12,
    level: 'Intermediate',
    minutesPerSession: 40,
    equipment: ['Dumbbells', 'Bodyweight'],
    includes: [
      'A clear plan for all 12 weeks',
      'Strength workouts and daily walks',
      'Simple food advice, no crash diet',
      'A progress check every two weeks',
      'Works at home or in the gym',
    ],
    outcomeFocus: 'Lose fat and stay strong',
    goalTags: ['composition', 'fitness'],
    conditionTags: ['obesity'],
    safetyNote:
      'This is fitness coaching, not medical treatment. No crash diets. Stop and see a doctor if you feel unwell.',
    featured: true,
    photoKey: 'strength',
    phases: [
      phase(
        'Start',
        1,
        4,
        'Build the habit with full body workouts and a daily walk',
        ['full-body-ignite', 'beginner-full-body-a', 'home-zero-equipment', 'recovery-flow', 'cardio-engine'],
        'Eat protein with every meal and cut sugary drinks first',
      ),
      phase(
        'Build',
        5,
        8,
        'Workouts get a bit harder, and you keep walking',
        ['upper-sculpt', 'lower-power', 'hiit-metcon-20', 'glute-focus', 'full-body-stretch'],
        'Eat a little less each day, with smaller portions of rice and roti',
      ),
      phase(
        'Finish',
        9,
        12,
        'Finish strong with bigger lifts and more stamina',
        ['strength-foundation', 'weekend-warrior', 'dumbbell-only-hypertrophy', 'core-armor', 'recovery-flow'],
        'Keep the habits you can follow after the 3 months',
      ),
    ],
  },
  {
    id: 'sugar-steady-12',
    title: 'Diabetes (Sugar) Fitness',
    subtitle: 'Light workouts and walks for people with sugar',
    pitch:
      'For people with type 2 diabetes or early sugar (prediabetes) who want to get active safely. Workouts are light to medium with longer warm-ups, and you walk after meals. Food advice is about balanced plates, not strict dieting. Your doctor decides your treatment and medicine.',
    durationWeeks: 12,
    level: 'Beginner',
    minutesPerSession: 30,
    equipment: ['Bodyweight', 'Dumbbells'],
    includes: [
      'Light to medium workouts',
      'A short walk after meals',
      'Help with roti, rice and sweets',
      'Easy habits for checking your sugar',
      'Longer, gentle warm-ups',
    ],
    outcomeFocus: 'More energy and better daily habits for living with sugar',
    goalTags: ['consistency', 'fitness', 'composition'],
    conditionTags: ['type2_diabetes', 'prediabetes', 'obesity'],
    safetyNote:
      'This is not medical treatment. It never changes your insulin or medicine. Ask your doctor about your sugar targets and medicine.',
    featured: true,
    photoKey: 'stretch',
    phases: [
      phase(
        'Start',
        1,
        4,
        'Easy strength workouts and short walks after main meals',
        ['morning-activation', 'beginner-full-body-a', 'desk-reset', 'recovery-flow', 'full-body-stretch'],
        'Balanced plates: have daal, vegetables and protein with your roti or rice',
      ),
      phase(
        'Build',
        5,
        8,
        'Build muscle slowly and keep walking after meals',
        ['beginner-full-body-b', 'band-strength', 'knee-friendly-lower', 'core-armor', 'cardio-engine'],
        'Watch your portions of rice, roti and sweets',
      ),
      phase(
        'Keep going',
        9,
        12,
        'Medium workouts you can repeat every week',
        ['full-body-ignite', 'home-zero-equipment', 'posture-fixiq', 'lunch-break-sweat', 'evening-wind-down'],
        'Keep the walk after meals, even on busy days',
      ),
    ],
  },
  {
    id: 'desi-plate-reset',
    title: 'Desi Food Weight Loss',
    subtitle: 'Lose weight and still eat roti, rice and home food',
    pitch:
      'Roti, rice, biryani, chai and late dinners make it easy to gain weight. This program keeps the food you love and teaches you how much to put on your plate. You also get workouts you can do at home. Nobody will tell you to never eat biryani.',
    durationWeeks: 8,
    level: 'Beginner',
    minutesPerSession: 35,
    equipment: ['Bodyweight', 'Dumbbells'],
    includes: [
      'Portion help for desi food',
      'Workouts you can do at home',
      'Slow, steady weight loss',
      'A plan for weekends and dawats',
      'Easy walking on rest days',
    ],
    outcomeFocus: 'Lose weight while eating the food you know',
    goalTags: ['composition', 'consistency'],
    conditionTags: ['obesity', 'prediabetes', 'high_cholesterol'],
    safetyNote:
      'This is fitness coaching, not a medical diet. Do not starve yourself. See a doctor if you need to lose weight quickly.',
    featured: true,
    photoKey: 'squat',
    phases: [
      phase(
        'Start',
        1,
        3,
        'Get into a workout routine and notice your portions',
        ['home-zero-equipment', 'beginner-full-body-a', 'morning-activation', 'recovery-flow'],
        'Look at how much roti and rice you eat, and keep protein on the plate',
      ),
      phase(
        'Build',
        4,
        6,
        'Better workouts and more regular weekday meals',
        ['full-body-ignite', 'glute-focus', 'upper-sculpt', 'cardio-engine', 'desk-reset'],
        'Keep weekdays simple and plan your weekend biryani or sweets',
      ),
      phase(
        'Finish',
        7,
        8,
        'Keep the habits that work with family meals',
        ['weekend-warrior', 'lower-power', 'core-armor', 'full-body-stretch'],
        'Repeat what worked for you. It does not have to be perfect',
      ),
    ],
  },
  {
    id: 'lean-strong-8',
    title: 'Lose Fat, Build Muscle',
    subtitle: 'Get stronger and slimmer in 8 weeks',
    pitch:
      'For people who want to look stronger while losing fat. You train with dumbbells and your own body weight, lift a little more as the weeks go by, and eat enough to train well. Works at home or in a basic gym.',
    durationWeeks: 8,
    level: 'Intermediate',
    minutesPerSession: 45,
    equipment: ['Dumbbells', 'Bodyweight'],
    includes: [
      'Strength workouts that build up slowly',
      'Upper body, lower body and full body days',
      'Food advice for losing fat and building muscle',
      'Stretching and recovery days',
    ],
    outcomeFocus: 'Stronger muscles and less body fat',
    goalTags: ['strength', 'composition'],
    conditionTags: ['obesity'],
    featured: false,
    photoKey: 'press',
    phases: [
      phase(
        'Start',
        1,
        3,
        'Learn the main lifts and recover well',
        ['strength-foundation', 'beginner-full-body-a', 'full-body-stretch', 'core-armor'],
        'Reach your protein target, and eat slightly less if you want to lose fat',
      ),
      phase(
        'Build',
        4,
        6,
        'Do more sets for your chest, back and legs',
        ['push-day-classic', 'pull-day-thickness', 'lower-power', 'dumbbell-only-hypertrophy'],
        'Eat a little more on workout days',
      ),
      phase(
        'Finish',
        7,
        8,
        'Your strongest weeks, with some fast workouts too',
        ['power-upper-lower-upper', 'power-upper-lower-lower', 'hiit-metcon-20', 'recovery-flow'],
        'Eat for your goal: a little less to lose fat, a little more to build muscle',
      ),
    ],
  },
  {
    id: 'home-shape-60',
    title: 'Home Workout, No Gym',
    subtitle: '9 weeks of training at home',
    pitch:
      'For people who train at home. You use your own body weight and a resistance band, and the workouts are short enough for a busy house. Nothing is too loud for a flat, and many workouts need no equipment at all.',
    durationWeeks: 9,
    level: 'Beginner',
    minutesPerSession: 28,
    equipment: ['Bodyweight', 'Bands'],
    includes: [
      'No gym needed',
      'Quiet moves, fine for a flat',
      'Gets harder slowly over 9 weeks',
      'Stretching and recovery days',
    ],
    outcomeFocus: 'Get in shape and build stamina without a gym',
    goalTags: ['composition', 'fitness', 'consistency'],
    conditionTags: ['obesity'],
    featured: false,
    photoKey: 'run',
    phases: [
      phase(
        'Start',
        1,
        3,
        'Learn the home workouts',
        ['home-zero-equipment', 'morning-activation', 'hotel-room-express', 'full-body-stretch'],
        'Have protein and vegetables with every main meal',
      ),
      phase(
        'Build',
        4,
        6,
        'Longer workouts, and training with a band',
        ['band-strength', 'lunch-break-sweat', 'glute-focus', 'core-armor', 'desk-reset'],
        'Cut sugary drinks first',
      ),
      phase(
        'Finish',
        7,
        9,
        'Finish with harder home workouts',
        ['weekend-warrior', 'hiit-metcon-20', 'beginner-full-body-b', 'recovery-flow'],
        'Keep the same routine after the program ends',
      ),
    ],
  },
  {
    id: 'heart-light-pace',
    title: 'High BP Fitness',
    subtitle: 'Easy exercise for people with high blood pressure',
    pitch:
      'A calm program for people with high blood pressure who still want to train. Workouts are lighter, warm-ups are longer and the cardio is steady. You never push through dizziness. Doing it regularly matters more than doing it hard.',
    durationWeeks: 6,
    level: 'Beginner',
    minutesPerSession: 25,
    equipment: ['Bodyweight', 'Bands'],
    includes: [
      'Lighter workouts',
      'Longer warm-ups with slow breathing',
      'Easy, steady cardio',
      'Clear advice on when to stop',
    ],
    outcomeFocus: 'Regular exercise at a safe, easy pace',
    goalTags: ['consistency', 'fitness'],
    conditionTags: ['hypertension', 'high_cholesterol', 'anxiety'],
    safetyNote:
      'This is fitness coaching, not treatment for blood pressure. If you feel dizzy, have chest pain or are unusually short of breath, stop and get medical help.',
    featured: false,
    photoKey: 'stretch',
    phases: [
      phase(
        'Start',
        1,
        2,
        'Gentle movement and stretching',
        ['morning-activation', 'desk-reset', 'full-body-stretch', 'evening-wind-down'],
        'Eat more vegetables and daal, and less salty packet food',
      ),
      phase(
        'Build',
        3,
        4,
        'Light strength workouts and easy cardio',
        ['beginner-full-body-a', 'band-strength', 'cardio-engine', 'recovery-flow'],
        'Go easy on chai and coffee if your BP is high',
      ),
      phase(
        'Keep going',
        5,
        6,
        'Simple workouts you can keep doing for good',
        ['beginner-full-body-b', 'posture-fixiq', 'knee-friendly-lower', 'core-armor'],
        'Small changes you can keep are better than a strict diet',
      ),
    ],
  },
  {
    id: 'pcos-steady',
    title: 'PCOS Fitness',
    subtitle: 'Regular workouts and simple food for PCOS',
    pitch:
      'For women with PCOS. You train regularly, eat more protein, rest properly and build strength without wearing yourself out. No miracle promises, just habits that add up.',
    durationWeeks: 8,
    level: 'Beginner',
    minutesPerSession: 35,
    equipment: ['Dumbbells', 'Bodyweight'],
    includes: [
      'Regular workouts, not extreme ones',
      'Simple, protein-rich food advice',
      'Check-ins for stress and rest',
      'Strength without overdoing it',
    ],
    outcomeFocus: 'Steady habits that fit your energy and your cycle',
    goalTags: ['consistency', 'composition', 'fitness'],
    conditionTags: ['pcos', 'obesity', 'anxiety'],
    safetyNote:
      'This is fitness coaching, not fertility or medical treatment. See your doctor for diagnosis and care.',
    featured: false,
    photoKey: 'row',
    phases: [
      phase(
        'Start',
        1,
        3,
        'Easy full body workouts and plenty of rest',
        ['beginner-full-body-a', 'morning-activation', 'recovery-flow', 'full-body-stretch'],
        'Protein with each meal, and no extreme diets',
      ),
      phase(
        'Build',
        4,
        6,
        'Build muscle and confidence',
        ['full-body-ignite', 'glute-focus', 'upper-sculpt', 'core-armor', 'desk-reset'],
        'Eat your roti or rice around workouts if it gives you energy',
      ),
      phase(
        'Keep going',
        7,
        8,
        'Make the routine your own',
        ['home-zero-equipment', 'lower-power', 'band-strength', 'evening-wind-down'],
        'Doing it regularly matters more than doing it hard',
      ),
    ],
  },
  {
    id: 'beginner-rebuild-6',
    title: 'Beginner Fitness',
    subtitle: 'Start from zero in 6 weeks',
    pitch:
      'If you have not exercised for months or years, start here. The workouts are short, you learn each move properly, and by week six it feels normal. A good first step before 3 Month Weight Loss or Lose Fat, Build Muscle.',
    durationWeeks: 6,
    level: 'Beginner',
    minutesPerSession: 25,
    equipment: ['Bodyweight', 'Dumbbells'],
    includes: [
      'Short, easy workouts',
      'Learn every move properly',
      'Stretching every week',
      'Help choosing your next program',
    ],
    outcomeFocus: 'Get back into exercise without it feeling too much',
    goalTags: ['consistency', 'fitness'],
    conditionTags: [],
    featured: false,
    photoKey: 'stretch',
    phases: [
      phase(
        'Start',
        1,
        2,
        'Very short workouts you will always finish',
        ['morning-activation', 'desk-reset', 'full-body-stretch'],
        'Drink water and sleep well before you think about dieting',
      ),
      phase(
        'Build',
        3,
        4,
        'Add full body workouts for beginners',
        ['beginner-full-body-a', 'beginner-full-body-b', 'recovery-flow', 'core-armor'],
        'Add some protein to two meals a day',
      ),
      phase(
        'Ready',
        5,
        6,
        'Get ready for a longer program',
        ['full-body-ignite', 'home-zero-equipment', 'lunch-break-sweat', 'evening-wind-down'],
        'Choose your next program',
      ),
    ],
  },
];

export function journeyById(id: string): TransformationJourney | undefined {
  return JOURNEYS.find((journey) => journey.id === id);
}

export function featuredJourneys(): TransformationJourney[] {
  return JOURNEYS.filter((journey) => journey.featured);
}

export function searchJourneys(query: string): TransformationJourney[] {
  const q = query.trim().toLowerCase();
  if (!q) return JOURNEYS;
  return JOURNEYS.filter((journey) => {
    const haystack = [
      journey.title,
      journey.subtitle,
      journey.pitch,
      journey.outcomeFocus,
      ...journey.includes,
      ...journey.goalTags,
      ...journey.conditionTags,
      ...journey.equipment,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/** Journey week (1-based) on a calendar day. Runs past the last week once the journey is over. */
export function journeyWeekOn(startedOn: string, date: string): number {
  return Math.max(1, Math.floor(daysBetween(startedOn, date) / 7) + 1);
}

/** Fuel copy for the active journey week — drives diet-plan generation. */
export function fuelFocusForJourneyWeek(journey: TransformationJourney, week: number): string | null {
  const phase = phaseForWeek(journey, week);
  return phase?.fuelFocus?.trim() || phase?.focus?.trim() || journey.subtitle || null;
}

export function phaseForWeek(journey: TransformationJourney, week: number): JourneyPhase | undefined {
  if (week < 1 || week > journey.durationWeeks) return undefined;
  return journey.phases.find((item) => week >= item.weekStart && week <= item.weekEnd);
}

/** Pick a session template for a journey week (rotates through the phase list). */
export function sessionForJourneyWeek(
  journey: TransformationJourney,
  week: number,
  dayIndex = 0,
): { programId: string; phase: JourneyPhase } | undefined {
  const phase = phaseForWeek(journey, week);
  if (!phase || phase.sessionProgramIds.length === 0) return undefined;
  const index = Math.abs(dayIndex) % phase.sessionProgramIds.length;
  const programId = phase.sessionProgramIds[index]!;
  return { programId, phase };
}

export type JourneyRecommendProfile = {
  goal?: Goal | null;
  /** Accepts ConditionId strings; unknown ids are ignored for scoring. */
  conditionIds?: readonly string[] | null;
};

/** Rank journeys for a profile — diabetes/obesity tags and matching goals float up. */
export function recommendedJourneys(profile: JourneyRecommendProfile, limit = 3): TransformationJourney[] {
  const conditions = new Set((profile.conditionIds ?? []).filter((id) => id !== 'none'));
  const goal = profile.goal ?? null;

  const scored = JOURNEYS.map((journey) => {
    let score = journey.featured ? 2 : 0;
    if (goal && journey.goalTags.includes(goal)) score += 4;
    for (const tag of journey.conditionTags) {
      if (conditions.has(tag)) score += 4;
    }
    // Stable featured order bias for Pakistan hero tracks
    if (journey.id === '90-days-hot') score += 1;
    if (journey.id === 'sugar-steady-12' && (conditions.has('type2_diabetes') || conditions.has('prediabetes'))) {
      score += 5;
    }
    if (journey.id === 'desi-plate-reset' && (conditions.has('obesity') || goal === 'composition')) {
      score += 2;
    }
    return { journey, score };
  });

  scored.sort((a, b) => b.score - a.score || a.journey.title.localeCompare(b.journey.title));
  return scored.slice(0, limit).map((item) => item.journey);
}

/** Validate catalog integrity — every session id must resolve. */
export function assertJourneyCatalog(): { ok: true } | { ok: false; missing: string[] } {
  const missing: string[] = [];
  for (const journey of JOURNEYS) {
    for (const phase of journey.phases) {
      for (const programId of phase.sessionProgramIds) {
        if (!programById(programId)) missing.push(`${journey.id}/${phase.name}/${programId}`);
      }
    }
  }
  return missing.length ? { ok: false, missing } : { ok: true };
}
