import type { ConditionId } from './health';
import { programById, type ProgramLevel } from './programs';
import type { Goal } from './training';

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
    title: '90 Days Hot',
    subtitle: '12-week reshape with strength, walking, and honest fuel',
    pitch:
      'A full 90-day transformation track built for real life in Pakistan — busy weeks, family meals, and no crash diets. You train with progressive full-body strength, keep daily walking as non-negotiable movement, and use calorie-aware fuel without shame. Checkpoints every two weeks keep you honest on weight, waist, and consistency — not perfection.',
    durationWeeks: 12,
    level: 'Intermediate',
    minutesPerSession: 40,
    equipment: ['Dumbbells', 'Bodyweight'],
    includes: [
      '12-week phased training plan',
      'Walking + strength session mix',
      'Sustainable deficit fuel focus',
      'Bi-weekly progress checkpoints',
      'Home and gym-friendly sessions',
    ],
    outcomeFocus: 'Fat loss and reshape with strength retained',
    goalTags: ['composition', 'fitness'],
    conditionTags: ['obesity'],
    safetyNote:
      'Lifestyle coaching only — not a medical weight-loss program. No crash diets. Stop and seek clinical care if you feel unwell.',
    featured: true,
    photoKey: 'strength',
    phases: [
      phase(
        'Ignite',
        1,
        4,
        'Build the habit: full-body strength and daily walks',
        ['full-body-ignite', 'beginner-full-body-a', 'home-zero-equipment', 'recovery-flow', 'cardio-engine'],
        'Protein-forward plates; shrink sugary drinks first',
      ),
      phase(
        'Carve',
        5,
        8,
        'Raise training density; keep walking volume',
        ['upper-sculpt', 'lower-power', 'hiit-metcon-20', 'glute-focus', 'full-body-stretch'],
        'Steady deficit; portion rice and roti with awareness',
      ),
      phase(
        'Polish',
        9,
        12,
        'Finish strong with conditioning and compound lifts',
        ['strength-foundation', 'weekend-warrior', 'dumbbell-only-hypertrophy', 'core-armor', 'recovery-flow'],
        'Lock in habits you can keep after day 90',
      ),
    ],
  },
  {
    id: 'sugar-steady-12',
    title: 'Sugar Steady 12',
    subtitle: '12 weeks of carb-aware fuel, after-meal walks, and moderate training',
    pitch:
      'Built for people navigating type 2 diabetes or prediabetes who want movement and plate habits that feel sustainable — not extreme. Sessions stay moderate, warm-ups are longer, and every phase pairs training with after-meal walking. Fuel language stays carb-aware and plate-balanced. This is lifestyle context only; your clinician owns diagnosis and medication.',
    durationWeeks: 12,
    level: 'Beginner',
    minutesPerSession: 30,
    equipment: ['Bodyweight', 'Dumbbells'],
    includes: [
      'Moderate paced training blocks',
      'After-meal walk cues',
      'Carb-aware meal framing',
      'Glucose log friendly habits',
      'Clinician-safe lifestyle copy',
    ],
    outcomeFocus: 'Steady energy, stronger habits around glucose-aware living',
    goalTags: ['consistency', 'fitness', 'composition'],
    conditionTags: ['type2_diabetes', 'prediabetes', 'obesity'],
    safetyNote:
      'Not medical treatment. Never changes insulin or medication dosing. Work with your clinician on glucose targets and meds.',
    featured: true,
    photoKey: 'stretch',
    phases: [
      phase(
        'Stabilize',
        1,
        4,
        'Easy strength + short walks after main meals',
        ['morning-activation', 'beginner-full-body-a', 'desk-reset', 'recovery-flow', 'full-body-stretch'],
        'Balanced plates; prefer fiber and protein with carbs',
      ),
      phase(
        'Strengthen',
        5,
        8,
        'Build muscle gently; keep post-meal movement',
        ['beginner-full-body-b', 'band-strength', 'knee-friendly-lower', 'core-armor', 'cardio-engine'],
        'Watch portion size on rice, roti, and sweets',
      ),
      phase(
        'Sustain',
        9,
        12,
        'Confidence with moderate sessions you can repeat',
        ['full-body-ignite', 'home-zero-equipment', 'posture-fixiq', 'lunch-break-sweat', 'evening-wind-down'],
        'Keep the after-meal walk even on busy days',
      ),
    ],
  },
  {
    id: 'desi-plate-reset',
    title: 'Desi Plate Reset',
    subtitle: '8 weeks for South Asian plates and unwanted weight gain',
    pitch:
      'Weight gain around desi meals is common — generous rice, roti, biryani, chai, and late dinners. This journey keeps your food culture in the picture while teaching plate awareness, sustainable deficits, and training you can do at home. No food shame. No “never eat biryani.” Just clearer structure for weekdays and weekends.',
    durationWeeks: 8,
    level: 'Beginner',
    minutesPerSession: 35,
    equipment: ['Bodyweight', 'Dumbbells'],
    includes: [
      'South Asian plate awareness cues',
      'Home-friendly training',
      'Sustainable deficit without crash cuts',
      'Weekend meal strategy',
      'Walking-focused recovery days',
    ],
    outcomeFocus: 'Sustainable weight-care habits around familiar foods',
    goalTags: ['composition', 'consistency'],
    conditionTags: ['obesity', 'prediabetes', 'high_cholesterol'],
    safetyNote:
      'Lifestyle coaching only. Not a clinical diet prescription. Avoid extreme restriction; seek clinical care for rapid or forced weight loss needs.',
    featured: true,
    photoKey: 'squat',
    phases: [
      phase(
        'Awareness',
        1,
        3,
        'Establish training rhythm and plate awareness',
        ['home-zero-equipment', 'beginner-full-body-a', 'morning-activation', 'recovery-flow'],
        'Notice roti/rice portions; keep protein on the plate',
      ),
      phase(
        'Reset',
        4,
        6,
        'Raise session quality; tighten weekday fuel',
        ['full-body-ignite', 'glute-focus', 'upper-sculpt', 'cardio-engine', 'desk-reset'],
        'Weekday structure; plan weekend biryani or sweets deliberately',
      ),
      phase(
        'Own it',
        7,
        8,
        'Lock habits you can keep with family meals',
        ['weekend-warrior', 'lower-power', 'core-armor', 'full-body-stretch'],
        'Repeat what worked — not perfection',
      ),
    ],
  },
  {
    id: 'lean-strong-8',
    title: 'Lean Strong 8',
    subtitle: '8-week recomp with progressive strength',
    pitch:
      'For people who want to look stronger while leaning out. Progressive dumbbell and bodyweight strength, clear weekly focus, and fuel that supports training — not starvation. Works with a home setup or a basic gym.',
    durationWeeks: 8,
    level: 'Intermediate',
    minutesPerSession: 45,
    equipment: ['Dumbbells', 'Bodyweight'],
    includes: [
      'Progressive strength sessions',
      'Upper / lower / full-body mix',
      'Recomp-friendly fuel focus',
      'Recovery mobility blocks',
    ],
    outcomeFocus: 'Stronger lifts with leaner composition',
    goalTags: ['strength', 'composition'],
    conditionTags: ['obesity'],
    featured: false,
    photoKey: 'press',
    phases: [
      phase(
        'Base',
        1,
        3,
        'Groove compounds and recovery',
        ['strength-foundation', 'beginner-full-body-a', 'full-body-stretch', 'core-armor'],
        'Hit protein targets; mild deficit only if fat loss is the goal',
      ),
      phase(
        'Build',
        4,
        6,
        'Increase volume on push, pull, and legs',
        ['push-day-classic', 'pull-day-thickness', 'lower-power', 'dumbbell-only-hypertrophy'],
        'Fuel training days a bit higher',
      ),
      phase(
        'Peak',
        7,
        8,
        'Consolidate strength and conditioning',
        ['power-upper-lower-upper', 'power-upper-lower-lower', 'hiit-metcon-20', 'recovery-flow'],
        'Keep the surplus/deficit honest to your goal',
      ),
    ],
  },
  {
    id: 'home-shape-60',
    title: 'Home Shape 60',
    subtitle: 'Nine weeks of apartment-friendly training — no gym required',
    pitch:
      'Designed for Pakistani apartments and busy households: bodyweight and band-friendly sessions, short enough for real schedules, structured enough to change how you feel in about two months. Zero equipment days are first-class, not a fallback.',
    durationWeeks: 9,
    level: 'Beginner',
    minutesPerSession: 28,
    equipment: ['Bodyweight', 'Bands'],
    includes: [
      'No-gym session library',
      'Quiet apartment-friendly moves',
      'Progression across 9 weeks',
      'Mobility and recovery days',
    ],
    outcomeFocus: 'Visible shape and stamina without a gym membership',
    goalTags: ['composition', 'fitness', 'consistency'],
    conditionTags: ['obesity'],
    featured: false,
    photoKey: 'run',
    phases: [
      phase(
        'Move in',
        1,
        3,
        'Learn the home circuit language',
        ['home-zero-equipment', 'morning-activation', 'hotel-room-express', 'full-body-stretch'],
        'Simple protein + veg with every main meal',
      ),
      phase(
        'Shape up',
        4,
        6,
        'Add density and band strength',
        ['band-strength', 'lunch-break-sweat', 'glute-focus', 'core-armor', 'desk-reset'],
        'Cut liquid calories first',
      ),
      phase(
        'Own the floor',
        7,
        9,
        'Finish with harder home circuits',
        ['weekend-warrior', 'hiit-metcon-20', 'beginner-full-body-b', 'recovery-flow'],
        'Keep the home rhythm after the journey ends',
      ),
    ],
  },
  {
    id: 'heart-light-pace',
    title: 'Heart-Light Pace',
    subtitle: '6 weeks of BP-aware lower intensity and consistency',
    pitch:
      'A calmer track for people managing high blood pressure who still want to train. Lower peak intensity, longer warm-ups, steady aerobic work, and strength that never asks you to push through dizziness. Consistency beats hero sessions.',
    durationWeeks: 6,
    level: 'Beginner',
    minutesPerSession: 25,
    equipment: ['Bodyweight', 'Bands'],
    includes: [
      'Lower-intensity session plan',
      'Breathing-aware warm-ups',
      'Steady cardio options',
      'Stop-if-dizzy safety cues',
    ],
    outcomeFocus: 'Consistent movement with sensible intensity',
    goalTags: ['consistency', 'fitness'],
    conditionTags: ['hypertension', 'high_cholesterol', 'anxiety'],
    safetyNote:
      'Lifestyle coaching only. Do not push through dizziness, chest pain, or unusual shortness of breath — stop and seek care. Not a substitute for clinical BP management.',
    featured: false,
    photoKey: 'stretch',
    phases: [
      phase(
        'Ease in',
        1,
        2,
        'Gentle activation and mobility',
        ['morning-activation', 'desk-reset', 'full-body-stretch', 'evening-wind-down'],
        'Favor fiber-rich plates; limit ultra-salty packaged snacks',
      ),
      phase(
        'Steady',
        3,
        4,
        'Light strength and easy cardio',
        ['beginner-full-body-a', 'band-strength', 'cardio-engine', 'recovery-flow'],
        'Keep caffeine timing sensible if BP is a concern',
      ),
      phase(
        'Confidence',
        5,
        6,
        'Repeatable sessions you can keep forever',
        ['beginner-full-body-b', 'posture-fixiq', 'knee-friendly-lower', 'core-armor'],
        'Sustainable plates beat short extremes',
      ),
    ],
  },
  {
    id: 'pcos-steady',
    title: 'PCOS Steady',
    subtitle: '8 weeks of hormone-aware consistency and protein-forward fuel',
    pitch:
      'PCOS journeys fail when they demand perfection. This one prioritizes consistent training, protein-forward plates, stress-aware recovery, and strength that builds without burning you out. No miracle claims — just habits that stack.',
    durationWeeks: 8,
    level: 'Beginner',
    minutesPerSession: 35,
    equipment: ['Dumbbells', 'Bodyweight'],
    includes: [
      'Consistency-first training',
      'Protein-forward fuel cues',
      'Stress and recovery check-ins',
      'Strength without overreaching',
    ],
    outcomeFocus: 'Steady habits that respect energy and cycle variability',
    goalTags: ['consistency', 'composition', 'fitness'],
    conditionTags: ['pcos', 'obesity', 'anxiety'],
    safetyNote:
      'Lifestyle coaching only — not fertility or medical treatment. Work with your clinician for diagnosis and care plans.',
    featured: false,
    photoKey: 'row',
    phases: [
      phase(
        'Settle',
        1,
        3,
        'Easy full-body and recovery rhythm',
        ['beginner-full-body-a', 'morning-activation', 'recovery-flow', 'full-body-stretch'],
        'Protein at each meal; skip all-or-nothing diets',
      ),
      phase(
        'Strengthen',
        4,
        6,
        'Build muscle and confidence',
        ['full-body-ignite', 'glute-focus', 'upper-sculpt', 'core-armor', 'desk-reset'],
        'Carb timing around training if it helps energy',
      ),
      phase(
        'Sustain',
        7,
        8,
        'Make the rhythm yours',
        ['home-zero-equipment', 'lower-power', 'band-strength', 'evening-wind-down'],
        'Consistency over intensity spikes',
      ),
    ],
  },
  {
    id: 'beginner-rebuild-6',
    title: 'Beginner Rebuild 6',
    subtitle: '6 weeks to restart if you have been sedentary',
    pitch:
      'If it has been months (or years) since you trained, start here. Short sessions, form-first cues, and habit scaffolding so week six feels normal — not heroic. Perfect entry before 90 Days Hot or Lean Strong.',
    durationWeeks: 6,
    level: 'Beginner',
    minutesPerSession: 25,
    equipment: ['Bodyweight', 'Dumbbells'],
    includes: [
      'Habit-first schedule',
      'Form-first beginner sessions',
      'Mobility every week',
      'Clear next-journey handoff',
    ],
    outcomeFocus: 'Rebuild the training habit without overwhelm',
    goalTags: ['consistency', 'fitness'],
    conditionTags: [],
    featured: false,
    photoKey: 'stretch',
    phases: [
      phase(
        'Show up',
        1,
        2,
        'Tiny sessions that always finish',
        ['morning-activation', 'desk-reset', 'full-body-stretch'],
        'Hydration and sleep before aggressive cuts',
      ),
      phase(
        'Build',
        3,
        4,
        'Add beginner full-body strength',
        ['beginner-full-body-a', 'beginner-full-body-b', 'recovery-flow', 'core-armor'],
        'Add a simple protein source to two meals',
      ),
      phase(
        'Ready',
        5,
        6,
        'Bridge into longer programs',
        ['full-body-ignite', 'home-zero-equipment', 'lunch-break-sweat', 'evening-wind-down'],
        'Decide your next journey with confidence',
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

/** Calendar week index (1-based) from enrollment start, capped to duration. */
export function currentJourneyWeek(startedAtIso: string, durationWeeks: number, now = new Date()): number {
  const started = new Date(startedAtIso);
  if (Number.isNaN(started.getTime()) || durationWeeks < 1) return 1;
  const ms = Math.max(0, now.getTime() - started.getTime());
  const elapsedWeeks = Math.floor(ms / (7 * 24 * 60 * 60 * 1000));
  return Math.min(durationWeeks, Math.max(1, elapsedWeeks + 1));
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
    if (goal && journey.goalTags.includes(goal)) score += 3;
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
