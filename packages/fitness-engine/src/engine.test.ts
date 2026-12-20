import { describe, expect, it } from 'vitest';
import {
  applyDietSlotPatch,
  buildCoachBrief,
  buildWeeklyDietPlan,
  buildWeeklyInsight,
  buildWeeklyPlan,
  coachConversation,
  conditionCoachLines,
  dailyGuidance,
  dietDayAdherence,
  energyBalance,
  suggestDietSwaps,
  normalizeConditions,
  weeklyHealthReview,
  comparableRecord,
  consolidateGroceries,
  displayDistance,
  displayGlucose,
  displayLength,
  displayMass,
  displayVolume,
  displayWeight,
  epley1Rm,
  estimateAdultEnergy,
  suggestedGoalWeeks,
  exerciseById,
  explainEnergyGap,
  featuredPrograms,
  featuredJourneys,
  fallbackPlate,
  assertJourneyCatalog,
  JOURNEYS,
  journeyById,
  journeyWeekOn,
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
    expect(displayWeight(100, 'lb')).toBe(220.5);
    expect(toKg(220.462, 'imperial')).toBeCloseTo(100, 1);
    expect(toKg(220.462, 'lb')).toBeCloseTo(100, 1);
  });

  it('converts length, distance, volume, mass and glucose', () => {
    expect(displayLength(2.54, 'in')).toBe(1);
    expect(displayDistance(1609.344, 'mi')).toBe('1.00');
    expect(displayVolume(296, 'floz')).toEqual({ value: '10', unit: 'fl oz' });
    expect(displayMass(28.349523125, 'oz')).toBe(1);
    expect(displayGlucose(180.182, 'mmol')).toBe(10);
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
    expect(suggestedGoalWeeks(80, 74)).toBe(12);
    expect(suggestedGoalWeeks(70, 70)).toBeNull();
    const paced = estimateAdultEnergy({
      ...adult,
      goal: 'composition',
      weightKg: 80,
      targetWeightKg: 74,
      timelineWeeks: 12,
    });
    expect(paced.status).toBe('estimate');
    if (paced.status === 'estimate') {
      expect(paced.note).toContain('12 weeks');
      expect(paced.suggestedKcal).toBeGreaterThan(1200);
    }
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

  it('searches journeys and counts weeks by calendar day', () => {
    expect(searchJourneys('desi').some((journey) => journey.id === 'desi-plate-reset')).toBe(true);
    expect(searchJourneys('diabetes').some((journey) => journey.id === 'sugar-steady-12')).toBe(true);
    expect(journeyWeekOn('2026-01-01', '2026-01-01')).toBe(1);
    expect(journeyWeekOn('2026-01-01', '2026-01-07')).toBe(1);
    expect(journeyWeekOn('2026-01-01', '2026-01-08')).toBe(2);
    expect(journeyWeekOn('2026-01-01', '2026-01-15')).toBe(3);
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
    expect(insight.proposal?.title).toMatch(/fuel gap|log meals/i);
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
    const urgent = coachConversation({
      message: 'I have chest pain',
      completedSessionsThisWeek: 1,
      plannedSessionsThisWeek: 4,
      mealsLoggedToday: 0,
      latestCheckIn: null,
    });
    expect(urgent.safety.level).toBe('urgent');
    expect(urgent.proposedActions).toHaveLength(0);
    const normal = coachConversation({
      message: 'What should I know today?',
      completedSessionsThisWeek: 1,
      plannedSessionsThisWeek: 4,
      mealsLoggedToday: 2,
      latestCheckIn: { energy: 2, soreness: 2, stress: 2 },
    });
    expect(normal.message).toContain('1 of 4');
    expect(normal.proposedActions[0]?.requiresConfirmation).toBe(true);
    expect(normal.proposedActions.some((action) => action.id === 'shorten-today')).toBe(false);
  });

  it('does not shorten on low energy unless the user asks to ease', () => {
    const hold = coachConversation({
      message: 'Should I train today?',
      completedSessionsThisWeek: 1,
      plannedSessionsThisWeek: 4,
      mealsLoggedToday: 1,
      latestCheckIn: { energy: 2, soreness: 2, stress: 2 },
      todayPlan: { label: 'Full body A', kind: 'training', minutes: 45 },
    });
    expect(hold.proposedActions[0]?.type).toBe('open-train');
    expect(hold.message).toMatch(/still stands|hold/i);

    const ease = coachConversation({
      message: 'Please shorten today / make it easier',
      completedSessionsThisWeek: 1,
      plannedSessionsThisWeek: 4,
      mealsLoggedToday: 1,
      latestCheckIn: { energy: 2, soreness: 2, stress: 2 },
      todayPlan: { label: 'Full body A', kind: 'training', minutes: 45 },
    });
    expect(ease.proposedActions[0]?.type).toBe('adjust-session');
    expect(ease.message).toMatch(/trade/i);
  });
});

describe('runs in the coach’s words', () => {
  const week = { completedSessionsThisWeek: 3, plannedSessionsThisWeek: 4, mealsLoggedToday: 1, latestCheckIn: null };

  it('names them beside the planned sessions, also without a plan', () => {
    for (const message of ['How am I doing this week?', 'What workout is next?', 'Tell me something']) {
      const reply = coachConversation({ ...week, message, runsThisWeek: 2 }).message;
      expect(reply).toMatch(/3(\/| of )4/);
      expect(reply).toContain('2 runs logged this week.');
    }
    expect(coachConversation({ ...week, plannedSessionsThisWeek: 0, message: 'How am I doing?', runsThisWeek: 1 }).message).toContain('1 run logged this week.');
    expect(weeklyHealthReview({ completedSessions: 0, plannedSessions: 0, runs: 3, mealDaysLogged: 4, daysInRange: 7 }).bullets[0]).toContain('3 runs logged');
  });

  it('says nothing about runs when there are none', () => {
    expect(coachConversation({ ...week, message: 'How am I doing this week?', runsThisWeek: 0 }).message).not.toMatch(/\brun/);
  });
});

describe('diet plan and coach brief', () => {
  it('builds a weekly diet plan with allergen filters and train/rest coupling', () => {
    const training = buildWeeklyPlan({
      goal: 'composition',
      daysPerWeek: 3,
      equipment: ['barbell', 'dumbbells', 'machines', 'bodyweight'],
      experience: 'beginner',
      sessionMinutes: 45,
      limitationTags: [],
    });
    const plan = buildWeeklyDietPlan({
      allergens: ['fish'],
      goal: 'composition',
      targetKcal: 2000,
      proteinG: 120,
      trainingPlan: training,
      fuelFocus: 'Plate awareness for desi meals',
      weekKey: '2026-03-16_2026-03-22',
    });
    expect(plan.days).toHaveLength(7);
    expect(plan.days.every((day) => day.slots.every((slot) => {
      const recipe = RECIPES.find((entry) => entry.id === slot.recipeId);
      return recipe && !recipe.items.some((item) => item.foodId === 'salmon');
    }))).toBe(true);
    const trainDay = plan.days.find((day) => day.kind === 'training');
    const restDay = plan.days.find((day) => day.kind === 'rest');
    expect(trainDay && restDay).toBeTruthy();
    if (trainDay && restDay && trainDay.nutrients.kcal > 0 && restDay.nutrients.kcal > 0) {
      expect(trainDay.nutrients.kcal).toBeGreaterThanOrEqual(restDay.nutrients.kcal * 0.95);
    }
    const swaps = suggestDietSwaps(plan, trainDay!.weekday, trainDay!.slots[0]!.mealType);
    expect(Array.isArray(swaps)).toBe(true);
    if (swaps[0]) {
      const patched = applyDietSlotPatch(plan, {
        weekday: trainDay!.weekday,
        mealType: trainDay!.slots[0]!.mealType,
        recipeId: swaps[0].recipeId,
      });
      expect(patched.days.find((day) => day.weekday === trainDay!.weekday)?.slots[0]?.recipeId).toBe(swaps[0].recipeId);
    }
    const adherence = dietDayAdherence({
      day: trainDay!,
      loggedFoodIds: trainDay!.slots.flatMap((slot) => {
        const recipe = RECIPES.find((entry) => entry.id === slot.recipeId);
        return recipe?.items.map((item) => item.foodId) ?? [];
      }),
    });
    expect(adherence.ratio).toBe(1);

    const firstSlot = trainDay!.slots[0]!;
    const firstRecipe = RECIPES.find((entry) => entry.id === firstSlot.recipeId)!;
    const singleShared = dietDayAdherence({
      day: { ...trainDay!, slots: [firstSlot] },
      loggedFoodIds: [firstRecipe.items[0]!.foodId],
    });
    if (firstRecipe.items.length >= 2) {
      expect(singleShared.matchedSlots).toBe(0);
    }
    const stamped = dietDayAdherence({
      day: { ...trainDay!, slots: [firstSlot] },
      loggedFoodIds: [],
      matchedRecipeIds: [firstSlot.recipeId],
    });
    expect(stamped.matchedSlots).toBe(1);
  });

  it('ranks missing diet plan above encouragement in the coach brief', () => {
    const brief = buildCoachBrief({
      hasDietPlan: false,
      hasTrainingPlan: true,
      todayTraining: true,
      todaySessionStarted: false,
      mealsLoggedToday: 0,
      plannedMealSlotsToday: 0,
      matchedMealSlotsToday: 0,
      completedSessionsThisWeek: 1,
      plannedSessionsThisWeek: 4,
      hour: 10,
    });
    expect(brief.nextAction?.type).toBe('open-diet');
    expect(brief.wrong.some((item) => item.id === 'no-diet-plan')).toBe(true);
    expect(brief.wrong.find((item) => item.id === 'no-diet-plan')?.action?.href).toContain('meal-plan');
    expect(brief.cards[0]?.href).toContain('meal-plan');
  });

  it('only calls someone behind when a planned day has gone by', () => {
    const week = {
      hasDietPlan: true,
      hasTrainingPlan: true,
      todayTraining: true,
      todaySessionStarted: false,
      mealsLoggedToday: 1,
      plannedMealSlotsToday: 4,
      matchedMealSlotsToday: 1,
      completedSessionsThisWeek: 0,
      plannedSessionsThisWeek: 4,
    };
    const monday = buildCoachBrief({ ...week, sessionsDueBeforeToday: 0, hour: 10 });
    expect(monday.wrong.map((item) => item.id)).toEqual(['session-pending']);
    expect(monday.onTrack.map((item) => item.id)).toContain('meals-ok');
    const thursday = buildCoachBrief({ ...week, sessionsDueBeforeToday: 2, hour: 18 });
    expect(thursday.wrong.map((item) => item.id)).toEqual(['meals-gap', 'session-pending', 'week-train-gap']);
  });

  it('leaves food and training alone in the small hours', () => {
    const brief = buildCoachBrief({
      hasDietPlan: true,
      hasTrainingPlan: true,
      todayTraining: true,
      todaySessionStarted: false,
      mealsLoggedToday: 0,
      plannedMealSlotsToday: 4,
      matchedMealSlotsToday: 0,
      hideCalories: true,
      completedSessionsThisWeek: 0,
      plannedSessionsThisWeek: 4,
      sessionsDueBeforeToday: 0,
      medicationNames: ['Metformin'],
      hour: 1,
    });
    expect([...brief.wrong, ...brief.important, ...brief.onTrack]).toEqual([]);
    expect(brief.nextAction).toBeNull();
    expect(brief.headline).toMatch(/sleep/);
  });

  it('asks in the brief the way a person would, and never asks twice', () => {
    for (const hour of [8, 13, 19, 22]) {
      for (const mealsLoggedToday of [0, 2]) {
        for (const matchedMealSlotsToday of [0, 1]) {
          const brief = buildCoachBrief({
            hasDietPlan: true,
            hasTrainingPlan: true,
            todayTraining: true,
            todaySessionStarted: false,
            mealsLoggedToday,
            plannedMealSlotsToday: 4,
            matchedMealSlotsToday: Math.min(matchedMealSlotsToday, mealsLoggedToday),
            proteinG: 20,
            proteinTarget: 140,
            hideCalories: mealsLoggedToday === 0,
            completedSessionsThisWeek: 1,
            plannedSessionsThisWeek: 4,
            sessionsDueBeforeToday: 2,
            medicationNames: ['Metformin'],
            conditionIds: ['type2_diabetes'],
            hour,
          });
          const rows = [...brief.wrong, ...brief.important, ...brief.onTrack];
          const titles = [brief.headline, brief.nextAction!.title, ...rows.map((item) => item.title)];
          expect(new Set(titles).size, titles.join(' | ')).toBe(titles.length);
          expect([...titles, ...rows.map((item) => item.detail), ...brief.cards.flatMap((card) => [card.title, card.body])].join(' ')).not.toMatch(
            /adherence|slot|committed|diary|on file|lifestyle context|never dosing|—/i,
          );
        }
      }
    }
  });

  it('attaches direct actions to meals, session, and meds brief rows', () => {
    const brief = buildCoachBrief({
      hasDietPlan: true,
      hasTrainingPlan: true,
      todayTraining: true,
      todaySessionStarted: false,
      mealsLoggedToday: 0,
      plannedMealSlotsToday: 3,
      matchedMealSlotsToday: 0,
      completedSessionsThisWeek: 0,
      plannedSessionsThisWeek: 4,
      medicationNames: ['Metformin'],
      medRhythmToday: false,
      hour: 10,
    });
    expect(brief.wrong.find((item) => item.id === 'meals-gap')?.action?.href).toContain('meal-plan');
    expect(brief.wrong.find((item) => item.id === 'session-pending')?.action?.href).toContain('train');
    expect(brief.important.find((item) => item.id === 'meds-important')?.action?.href).toContain('meds');
  });

  it('proposes a concrete adjust-diet swap on device when a suggestion exists', () => {
    const reply = coachConversation({
      message: 'Swap my lunch / need more protein',
      completedSessionsThisWeek: 2,
      plannedSessionsThisWeek: 4,
      mealsLoggedToday: 1,
      latestCheckIn: null,
      hasDietPlan: true,
      dietPlanSummary: 'Diet plan active',
      macrosToday: { proteinG: 40, carbsG: 100, fatG: 30, proteinTarget: 140 },
      suggestedDietSwap: {
        weekday: 0,
        mealType: 'Lunch',
        fromRecipeId: 'dal-roti',
        fromRecipeName: 'Dal and roti',
        recipeId: 'chicken-bowl',
        recipeName: 'Chicken and rice',
        servings: 1,
      },
    });
    expect(reply.proposedActions[0]?.type).toBe('adjust-diet');
    expect(reply.proposedActions[0]?.payload?.recipeId).toBe('chicken-bowl');
    expect(reply.message).toMatch(/Chicken and rice/);
  });
});
