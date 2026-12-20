import type { CoachFacts } from './coachDossier';
import { buildWeeklyDietPlan } from './dietPlan';
import { addDays } from './goalPath';
import { buildWeeklyPlan } from './training';
import { METRIC_PREFS } from './units';

/** An invented person, three weeks in, for tests and for trying the coach out. */
export function sampleCoachFacts(today = '2026-12-19'): CoachFacts {
  const plan = buildWeeklyPlan({
    goal: 'composition',
    daysPerWeek: 4,
    equipment: ['bodyweight', 'dumbbells', 'machines'],
    experience: 'beginner',
    sessionMinutes: 45,
    limitationTags: ['knee'],
  });
  const diet = buildWeeklyDietPlan({
    allergens: ['fish'],
    goal: 'composition',
    targetKcal: 2250,
    proteinG: 140,
    trainingPlan: plan,
    fuelFocus: 'desi meals',
    weekKey: '2026-12-14_2026-12-20',
  });
  const back = (days: number) => addDays(today, -days);
  return {
    today,
    units: METRIC_PREFS,
    person: {
      name: 'Sam',
      sex: 'male',
      ageYears: 31,
      heightCm: 178,
      weightKg: 92,
      targetWeightKg: 80,
      timelineWeeks: 20,
      goal: 'composition',
      goalLabel: 'Lose fat',
      experience: 'beginner',
      daysPerWeek: 4,
      sessionMinutes: 45,
      equipment: ['bodyweight', 'dumbbells', 'machines'],
      limitationTags: ['knee'],
      conditionHints: [],
      medications: [],
      allergens: ['fish'],
      dietPattern: 'Halal',
      hideCalories: false,
      note: 'Wedding in April, I want to feel good in a suit',
    },
    startedOn: back(21),
    plan,
    diet,
    targets: { kcal: 2250, proteinG: 140 },
    estimate: { kcal: 2244, proteinG: 145 },
    activeSessionLabel: null,
    sessions: [
      {
        localDate: back(2),
        label: 'Upper body B',
        exercises: [
          { exerciseId: 'dumbbell-press', sets: [{ kg: 20, reps: 12 }, { kg: 20, reps: 12 }, { kg: 20, reps: 12 }] },
          { exerciseId: 'seated-row', sets: [{ kg: 40, reps: 10 }, { kg: 40, reps: 9 }, { kg: 40, reps: 7 }] },
          { exerciseId: 'side-plank', sets: [{ kg: 0, reps: 35 }, { kg: 0, reps: 30 }] },
        ],
      },
      { localDate: back(5), label: 'Upper body A', exercises: [{ exerciseId: 'dumbbell-press', sets: [{ kg: 17.5, reps: 12 }, { kg: 17.5, reps: 11 }] }] },
      { localDate: back(12), label: 'Upper body A', exercises: [{ exerciseId: 'dumbbell-press', sets: [{ kg: 15, reps: 10 }, { kg: 15, reps: 10 }] }] },
    ],
    meals: [
      { localDate: today, mealType: 'Breakfast', name: 'Egg', grams: 100, kcal: 143, proteinG: 12.6 },
      { localDate: today, mealType: 'Breakfast', name: 'Roti', grams: 70, kcal: 208, proteinG: 6.4 },
      { localDate: back(1), mealType: 'Dinner', name: 'Chicken breast', grams: 180, kcal: 297, proteinG: 55.8 },
      { localDate: back(1), mealType: 'Dinner', name: 'Rice', grams: 300, kcal: 390, proteinG: 8.1 },
      { localDate: back(1), mealType: 'Lunch', name: 'Chicken biryani', grams: 450, kcal: 810, proteinG: 34 },
      { localDate: back(2), mealType: 'Lunch', name: 'Chicken biryani', grams: 400, kcal: 720, proteinG: 30 },
      { localDate: back(4), mealType: 'Dinner', name: 'Daal', grams: 300, kcal: 350, proteinG: 21 },
    ],
    plannedMealsDone: 1,
    water: { todayMl: 900, averageMl: 1600 },
    runs: [{ localDate: back(3), title: 'Easy Run', meters: 3200, ms: 24 * 60_000 }],
    checkIns: [{ localDate: back(1), energy: 3, soreness: 4, stress: 4, note: 'Work deadline' }],
    sleeps: [
      { localDate: today, hours: 5.5, quality: 2 },
      { localDate: back(1), hours: 6, quality: 3 },
      { localDate: back(2), hours: 6.5, quality: 3 },
    ],
    sleepLabel: '5.5 h last night',
    bp: null,
    glucose: null,
    medsCheckedToday: false,
    keptOnPhone: ['Steps'],
    weights: [
      { localDate: back(20), weightKg: 92 },
      { localDate: back(13), weightKg: 91.4 },
      { localDate: back(6), weightKg: 91.1 },
      { localDate: back(1), weightKg: 90.7 },
    ],
    measurements: [{ localDate: back(6), waistCm: 98, chestCm: null, hipsCm: null }],
    streak: { current: 4, longest: 6 },
    challenges: ['10k steps a day: 3 of 7 days'],
    journey: null,
    snaps: [{ localDate: back(1), title: 'Chicken biryani', verdict: 'caution', logged: true }],
    memories: [
      { key: 'city', value: 'Lives in Lahore', kind: 'note', savedOn: back(10) },
      { key: 'trains_evenings', value: 'Trains after work, around 7 pm', kind: 'preference', savedOn: back(9) },
      { key: 'water_promise', value: 'Said they’d take a bottle to work', kind: 'commitment', savedOn: back(3) },
    ],
    reminders: [],
    cards: [],
    sources: [],
  };
}
