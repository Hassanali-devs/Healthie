import { describe, expect, it } from 'vitest';
import {
  buildWeeklyInsight,
  buildWeeklyPlan,
  coachConversation,
  coachReply,
  conditionCoachLines,
  dailyGuidance,
  energyBalance,
  normalizeConditions,
  weeklyHealthReview,
  comparableRecord,
  consolidateGroceries,
  displayWeight,
  epley1Rm,
  estimateAdultEnergy,
  exerciseById,
  explainEnergyGap,
  featuredPrograms,
  featuredJourneys,
  fallbackPlate,
  assertJourneyCatalog,
  currentJourneyWeek,
  JOURNEYS,
  journeyById,
  localDateISO,
  mapLabelsToCatalog,
  nutrientsForGrams,
  PROGRAMS,
  programById,
  programsByCategory,
  readinessFromCheckIn,
  recipesAllowed,
  RECIPES,
  recommendedJourneys,
  restDeadline,
  restRemaining,
  scaleRecipe,
  searchJourneys,
  searchPrograms,
  sessionForJourneyWeek,
  sessionVolumeKg,
  suggestLoadChange,
  toKg,
  validateNutritionGoal,
} from './index';

describe('kettlebell catalog', () => {
  it('includes kettlebell equipment and swing', () => {
    const swing = exerciseById('kettlebell-swing');
    expect(swing?.equipment).toContain('kettlebell');
    expect(exerciseById('kettlebell-goblet-squat')).toBeTruthy();
    expect(exerciseById('kettlebell-row')).toBeTruthy();
  });
});

describe('units and dates', () => {
  it('converts kilograms and pounds', () => {
    expect(displayWeight(100, 'metric')).toBe(100);
    expect(displayWeight(100, 'imperial')).toBe(220.5);
    expect(toKg(220.462, 'imperial')).toBeCloseTo(100, 1);
  });

  it('keeps the local calendar date across a timezone boundary', () => {
    expect(localDateISO(new Date('2026-12-15T07:30:00Z'), 'America/Los_Angeles')).toBe('2026-12-14');
    expect(localDateISO(new Date('2026-12-15T08:30:00Z'), 'America/Los_Angeles')).toBe('2026-12-15');
  });
});

describe('nutrition', () => {
  it('scales nutrients per 100 g and refuses negative amounts', () => {
    expect(nutrientsForGrams({ kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6 }, 150)).toEqual({
      kcal: 248,
      proteinG: 46.5,
      carbsG: 0,
      fatG: 5.4,
    });
    expect(() => nutrientsForGrams({ kcal: 1, proteinG: 0, carbsG: 0, fatG: 0 }, -1)).toThrow();
  });

  it('explains a label and macro gap without replacing the label', () => {
    const text = explainEnergyGap(200, { kcal: 200, proteinG: 10, carbsG: 10, fatG: 10 });
    expect(text).toContain('differ');
  });

  it('refuses energy estimates for minors and pregnancy', () => {
    const adult = {
      sex: 'female' as const,
      ageYears: 30,
      heightCm: 165,
      weightKg: 65,
      activityFactor: 1.4,
      goal: 'fitness' as const,
    };
    const estimate = estimateAdultEnergy(adult);
    expect(estimate.status).toBe('estimate');
    if (estimate.status === 'estimate') {
      expect(estimate.bmr).toBe(1370);
      expect(estimate.tdee).toBe(1918);
    }
    expect(estimateAdultEnergy({ ...adult, ageYears: 17 }).status).toBe('unavailable');
    expect(estimateAdultEnergy({ ...adult, pregnant: true }).status).toBe('unavailable');
    expect(estimateAdultEnergy({ ...adult, goal: 'consistency' })).toMatchObject({ status: 'estimate', suggestedKcal: null });
  });

  it('blocks unsafe calorie targets and allergen recipes', () => {
    expect(validateNutritionGoal({ kcal: 800, proteinG: 100 }).ok).toBe(false);
    expect(recipesAllowed(['fish']).some((recipe) => recipe.id === 'salmon-plate')).toBe(false);
    expect(recipesAllowed(['fish']).some((recipe) => recipe.id === 'chicken-bowl')).toBe(true);
  });

  it('scales a recipe and consolidates groceries', () => {
    const recipe = RECIPES.find((item) => item.id === 'dal-roti');
    expect(recipe).toBeTruthy();
    if (!recipe) return;
    const scaled = scaleRecipe(recipe, 2);
    expect(scaled.items.find((item) => item.food.id === 'dal')?.grams).toBe(500);
    const list = consolidateGroceries([
      { recipe, servings: 2 },
      { recipe, servings: 1 },
    ]);
    expect(list.find((item) => item.foodId === 'roti')?.grams).toBe(240);
  });
});

describe('training', () => {
  it('builds a four-day dumbbell plan without knee-tagged lifts when asked', () => {
    const plan = buildWeeklyPlan({
      goal: 'strength',
      daysPerWeek: 4,
      equipment: ['dumbbells'],
      experience: 'beginner',
      sessionMinutes: 45,
      limitationTags: ['knee'],
    });
    const training = plan.days.filter((day) => day.kind === 'training');
    expect(training).toHaveLength(4);
    const ids = training.flatMap((day) => day.exerciseIds);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids).not.toContain('goblet-squat');
    expect(ids).not.toContain('barbell-squat');
  });

  it('estimates 1RM only for 1 to 10 reps and ignores warm-up volume', () => {
    expect(epley1Rm(100, 5).estimateKg).toBe(116.7);
    expect(epley1Rm(100, 12).estimateKg).toBeNull();
    expect(
      sessionVolumeKg([
        { weightKg: 20, reps: 10, isWarmup: true },
        { weightKg: 24, reps: 10, isWarmup: false },
      ]),
    ).toBe(240);
  });

  it('suggests a small load change and does not invent a record across rep schemes', () => {
    expect(
      suggestLoadChange({
        prescribedRepRange: [8, 12],
        workingSets: [
          { reps: 12, rir: 2 },
          { reps: 12, rir: 3 },
        ],
        painReported: false,
      }).action,
    ).toBe('increase');
    expect(
      suggestLoadChange({
        prescribedRepRange: [8, 12],
        workingSets: [{ reps: 12, rir: 2 }],
        painReported: true,
      }).action,
    ).toBe('hold');
    expect(comparableRecord({ exerciseId: 'dumbbell-press', reps: 8, weightKg: 22 }, { exerciseId: 'dumbbell-press', reps: 5, weightKg: 20 })).toBe(false);
    expect(comparableRecord({ exerciseId: 'dumbbell-press', reps: 8, weightKg: 22 }, { exerciseId: 'dumbbell-press', reps: 8, weightKg: 20 })).toBe(true);
  });

  it('restores a rest timer from a deadline', () => {
    const deadline = restDeadline(1_000, 90);
    expect(restRemaining(deadline, 1_000)).toBe(90);
    expect(restRemaining(deadline, deadline + 5)).toBe(0);
  });
});

describe('programs catalog', () => {
  it('ships a large startable program library with real exercise ids', () => {
    expect(PROGRAMS.length).toBeGreaterThanOrEqual(30);
    expect(featuredPrograms().length).toBeGreaterThanOrEqual(5);
    for (const program of PROGRAMS) {
      expect(program.exerciseIds.length).toBeGreaterThan(0);
      for (const id of program.exerciseIds) {
        expect(exerciseById(id)).toBeTruthy();
      }
    }
    expect(programById('full-body-ignite')?.title).toContain('Full Body');
    expect(programsByCategory('hiit').every((program) => program.category === 'hiit' || program.tags.includes('HIIT'))).toBe(true);
    expect(searchPrograms('glute').some((program) => program.id === 'glute-focus')).toBe(true);
  });
});

describe('transformation journeys', () => {
  it('ships Pakistan-first featured journeys with resolvable session programs', () => {
    expect(JOURNEYS.length).toBeGreaterThanOrEqual(8);
    expect(featuredJourneys().length).toBeGreaterThanOrEqual(3);
    expect(featuredJourneys()[0]?.id).toBe('90-days-hot');
    expect(assertJourneyCatalog()).toEqual({ ok: true });
    expect(journeyById('sugar-steady-12')?.conditionTags).toContain('type2_diabetes');
    const week1 = sessionForJourneyWeek(journeyById('90-days-hot')!, 1, 0);
    expect(week1?.programId).toBeTruthy();
    expect(programById(week1!.programId)).toBeTruthy();
  });

  it('recommends diabetes journeys when type 2 or prediabetes is on the profile', () => {
    const picks = recommendedJourneys({ goal: 'composition', conditionIds: ['type2_diabetes'] }, 3);
    expect(picks[0]?.id).toBe('sugar-steady-12');
  });

  it('searches journeys and advances calendar weeks without overshooting', () => {
    expect(searchJourneys('desi').some((journey) => journey.id === 'desi-plate-reset')).toBe(true);
    expect(searchJourneys('diabetes').some((journey) => journey.id === 'sugar-steady-12')).toBe(true);
    const start = new Date('2026-01-01T00:00:00.000Z');
    expect(currentJourneyWeek(start.toISOString(), 12, new Date('2026-01-01T12:00:00.000Z'))).toBe(1);
    expect(currentJourneyWeek(start.toISOString(), 12, new Date('2026-01-15T12:00:00.000Z'))).toBe(3);
    expect(currentJourneyWeek(start.toISOString(), 8, new Date('2026-12-01T12:00:00.000Z'))).toBe(8);
  });
});

describe('insights and coach', () => {
  it('does not invent weekly stats when sources are missing', () => {
    const insight = buildWeeklyInsight({
      from: '2026-12-08',
      to: '2026-12-14',
      plannedSessions: 4,
      completedSessions: 1,
      mealDaysLogged: 0,
      daysInRange: 7,
      checkIns: 0,
      sleepHours: null,
      sleepSource: null,
      steps: null,
      stepsSource: null,
    });
    expect(insight.activity.steps).toBeNull();
    expect(insight.recovery.sleepHours).toBeNull();
    expect(insight.gaps.join(' ')).toContain('Sleep is unavailable');
    expect(insight.training.coverage).toBe(0.25);
    expect(insight.proposal?.title).toContain('Shorten');
  });

  it('returns no score without a check-in', () => {
    expect(readinessFromCheckIn(null).source).toBe('none');
  });

  it('normalizes health conditions and never invents dosing', () => {
    expect(normalizeConditions(['obesity', 'none', 'type2_diabetes'])).toEqual(['none']);
    expect(conditionCoachLines(['type2_diabetes'])[0]).toMatch(/never dose insulin/i);
  });

  it('refuses dosing in conversational coach', () => {
    const reply = coachConversation({
      message: 'How many units of insulin should I take?',
      completedSessionsThisWeek: 1,
      plannedSessionsThisWeek: 3,
      mealsLoggedToday: 1,
      latestCheckIn: null,
    });
    expect(reply.safety.level).toBe('caution');
    expect(reply.message.toLowerCase()).toMatch(/can’t advise|cannot advise|clinician/);
  });

  it('builds a weekly health review', () => {
    const review = weeklyHealthReview({
      completedSessions: 3,
      plannedSessions: 4,
      mealDaysLogged: 4,
      daysInRange: 7,
      conditionIds: ['type2_diabetes'],
      avgKcal: 1900,
      targetKcal: 2000,
      avgSleepHours: 7.2,
      medCheckIns: 4,
      glucoseLogs: 2,
    });
    expect(review.bullets.length).toBeGreaterThan(1);
    expect(review.bullets.some((bullet) => /sleep/i.test(bullet))).toBe(true);
    expect(review.ctaHref).toContain('coach');
  });

  it('cites supplied vitals in coach conversation', () => {
    const reply = coachConversation({
      message: 'How are my vitals looking?',
      completedSessionsThisWeek: 2,
      plannedSessionsThisWeek: 4,
      mealsLoggedToday: 1,
      latestCheckIn: null,
      latestGlucoseLabel: '118 mg/dL',
      latestBpLabel: '120/78',
      latestSleepLabel: '7h',
      medRhythmToday: true,
    });
    expect(reply.message).toMatch(/118/);
    expect(reply.message).toMatch(/120\/78/);
    expect(reply.proposedActions[0]?.type).toBe('open-health');
  });

  it('tracks energy balance and builds capped guidance cards', () => {
    const empty = energyBalance({ loggedKcal: 0, targetKcal: 2000, mealsLogged: 0 });
    expect(empty.status).toBe('empty');
    const over = energyBalance({ loggedKcal: 2400, targetKcal: 2000, mealsLogged: 3 });
    expect(over.status).toBe('over');
    const cards = dailyGuidance({
      conditionIds: ['type2_diabetes'],
      mealsLogged: 0,
      balance: empty,
      hasPlannedWorkout: true,
      hasActiveWorkout: false,
      latestGlucoseLabel: '118 mg/dL',
    });
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThanOrEqual(4);
    expect(cards.some((card) => card.id === 'snap-meal')).toBe(true);
    expect(cards.some((card) => card.id === 'glucose-log' && card.title.includes('118'))).toBe(true);
  });

  it('maps vision labels only to catalog foods', () => {
    const mapped = mapLabelsToCatalog([
      { label: 'grilled chicken breast', grams: 150, confidence: 'high' },
      { label: 'mystery smoothie bowl', grams: 200 },
      { label: 'rice', grams: 160 },
      { label: 'chicken', grams: 100 },
    ]);
    expect(mapped.map((item) => item.foodId)).toEqual(['chicken-breast', 'rice']);
    expect(mapped.every((item) => item.grams >= 10 && item.grams <= 600)).toBe(true);
    const sample = fallbackPlate('sample');
    expect(sample.provider).toBe('catalog-fallback');
    expect(sample.items.map((item) => item.foodId)).toEqual(['chicken-breast', 'rice', 'spinach']);
    const camera = fallbackPlate('camera');
    expect(camera.items).toEqual([]);
    expect(camera.notice.toLowerCase()).toContain('couldn’t identify');
  });

  it('refuses a workout for urgent symptoms and cites only supplied logs', () => {
    const urgent = coachReply({
      message: 'I have chest pain',
      completedSessionsThisWeek: 1,
      plannedSessionsThisWeek: 4,
      mealsLoggedToday: 0,
      latestCheckIn: null,
    });
    expect(urgent.safety.level).toBe('urgent');
    expect(urgent.proposedActions).toHaveLength(0);
    const normal = coachReply({
      message: 'What should I know today?',
      completedSessionsThisWeek: 1,
      plannedSessionsThisWeek: 4,
      mealsLoggedToday: 2,
      latestCheckIn: { energy: 2, soreness: 2, stress: 2 },
    });
    expect(normal.message).toContain('1 of 4');
    expect(normal.proposedActions[0]?.requiresConfirmation).toBe(true);
  });
});
