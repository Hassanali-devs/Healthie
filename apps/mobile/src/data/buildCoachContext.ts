import {
  conditionCoachLines,
  dietDayForWeekday,
  energyBalance,
  exerciseById,
  journeyById,
  phaseForWeek,
  recipeById,
  suggestDietSwaps,
  type CoachContext,
  type Goal,
  type MealType,
} from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { memoryLinesForCoach, refreshCoachMemory } from './coachMemory';
import {
  countCompletedSessions,
  getActiveJourneyEnrollment,
  getActiveSession,
  getCurrentDietPlan,
  getDailyAggregate,
  getDietPlanAdherence,
  getTargets,
  latestBp,
  latestCheckIn,
  latestGlucose,
  latestMedCheckIn,
  latestSleep,
  listCoachCommitments,
  listCoachFollowUpsDue,
  listMeals,
  listMessages,
  listSessions,
  listSnaps,
  refreshDietFollowUps,
  syncJourneyEnrollmentWeek,
  waterTotal,
  type Profile,
  type StoredPlan,
} from './db';
import { currentWeek, todayISO } from './dates';
import { GOAL_LABEL } from '@/src/ui/cinematic';
import { formatGlucoseLabel, unitsOf } from '@/src/units/prefs';

export async function buildCoachContext(input: {
  db: SQLite.SQLiteDatabase;
  userId: string;
  message: string;
  profile: Profile | null;
  plan: StoredPlan | null;
}): Promise<CoachContext> {
  const { db, userId, message, profile, plan } = input;
  await refreshCoachMemory(db, profile, message);

  const week = currentWeek();
  const today = todayISO();
  await refreshDietFollowUps(db, userId, today);
  const [
    completed,
    meals,
    checkIn,
    targets,
    glucose,
    bp,
    sleep,
    medCheck,
    water,
    active,
    sessions,
    history,
    memoryNotes,
    snaps,
    journeyEnrollment,
    dietPlan,
    dietAdherence,
    commitments,
    followUpsDue,
    stepsAgg,
    sleepAgg,
    glucoseAgg,
  ] = await Promise.all([
    countCompletedSessions(db, userId, week.from, week.to),
    listMeals(db, userId, today, today),
    latestCheckIn(db, userId),
    getTargets(db, userId),
    latestGlucose(db, userId),
    latestBp(db, userId),
    latestSleep(db, userId),
    latestMedCheckIn(db, userId),
    waterTotal(db, userId, today),
    getActiveSession(db, userId),
    listSessions(db, userId),
    listMessages(db, userId),
    memoryLinesForCoach(db, userId),
    listSnaps(db, userId, 8),
    getActiveJourneyEnrollment(db, userId),
    getCurrentDietPlan(db, userId),
    getDietPlanAdherence(db, userId, today),
    listCoachCommitments(db, userId),
    listCoachFollowUpsDue(db, userId),
    getDailyAggregate(db, userId, today, 'steps'),
    getDailyAggregate(db, userId, today, 'sleep'),
    getDailyAggregate(db, userId, today, 'blood_glucose'),
  ]);

  let activeJourney: CoachContext['activeJourney'] = null;
  if (journeyEnrollment) {
    const journey = journeyById(journeyEnrollment.journeyId);
    if (journey) {
      const synced = await syncJourneyEnrollmentWeek(db, userId, journeyEnrollment.id, journey.durationWeeks);
      const enrollment = synced ?? journeyEnrollment;
      if (enrollment.status === 'active') {
        const phase = phaseForWeek(journey, enrollment.currentWeek);
        activeJourney = {
          id: journey.id,
          title: journey.title,
          week: enrollment.currentWeek,
          durationWeeks: journey.durationWeeks,
          phaseName: phase?.name ?? null,
        };
      }
    }
  }

  const planned = plan?.plan.days.filter((day) => day.kind === 'training').length ?? 0;
  const loggedKcal = meals.reduce((sum, meal) => sum + meal.kcal, 0);
  const proteinG = meals.reduce((sum, meal) => sum + meal.proteinG, 0);
  const carbsG = meals.reduce((sum, meal) => sum + meal.carbsG, 0);
  const fatG = meals.reduce((sum, meal) => sum + meal.fatG, 0);
  const balance = energyBalance({
    loggedKcal,
    targetKcal: targets?.kcal ?? null,
    hideCalories: profile?.hideCalorieTargets || targets?.hideCalories,
    mealsLogged: meals.length,
  });

  const weekday = new Date().getDay(); // 0 Sun
  const planIndex = weekday === 0 ? 6 : weekday - 1;
  const loggedFoodIds = new Set(meals.map((meal) => meal.foodId));
  const dietDay = dietPlan ? dietDayForWeekday(dietPlan.plan, planIndex) : null;
  let suggestedDietSwap: CoachContext['suggestedDietSwap'] = null;
  if (dietPlan && dietDay) {
    const unmatched = dietDay.slots.find((slot) => {
      const recipe = recipeById(slot.recipeId);
      return !recipe?.items.some((item) => loggedFoodIds.has(item.foodId));
    });
    const focusSlot =
      unmatched ??
      dietDay.slots.find((slot) => slot.mealType === 'Lunch') ??
      dietDay.slots[0] ??
      null;
    if (focusSlot) {
      const swap = suggestDietSwaps(dietPlan.plan, planIndex, focusSlot.mealType as MealType, { limit: 1 })[0];
      const fromRecipe = recipeById(focusSlot.recipeId);
      if (swap && fromRecipe) {
        suggestedDietSwap = {
          weekday: planIndex,
          mealType: focusSlot.mealType,
          fromRecipeId: focusSlot.recipeId,
          fromRecipeName: fromRecipe.name,
          recipeId: swap.recipeId,
          recipeName: swap.name,
          servings: swap.servings,
        };
      }
    }
  }
  const todayDay = plan?.plan.days[planIndex] ?? null;
  const todayPlan = todayDay
    ? {
        label: todayDay.label,
        kind: todayDay.kind,
        minutes: todayDay.minutes,
        exerciseNames: todayDay.exerciseIds
          .map((id) => exerciseById(id)?.name)
          .filter((name): name is string => Boolean(name)),
      }
    : null;

  const weekPlanSummary =
    plan?.plan.days.map((day) => ({
      label: day.label,
      kind: day.kind,
      minutes: day.minutes,
      exerciseNames: day.exerciseIds
        .map((id) => exerciseById(id)?.name)
        .filter((name): name is string => Boolean(name))
        .slice(0, 4),
    })) ?? [];

  const goal = profile?.goal as Goal | null | undefined;
  const conversationTail = history.slice(-12).map((item) => ({
    role: (item.role === 'user' ? 'user' : 'coach') as 'user' | 'coach',
    body: item.body.slice(0, 500),
  }));

  return {
    message,
    completedSessionsThisWeek: completed,
    plannedSessionsThisWeek: planned,
    mealsLoggedToday: meals.length,
    latestCheckIn: checkIn ? { energy: checkIn.energy, soreness: checkIn.soreness, stress: checkIn.stress } : null,
    conditionHints: conditionCoachLines(profile?.conditionIds ?? []),
    medicationNames: (profile?.medications ?? []).map((item) => item.name),
    displayName: profile?.displayName,
    goalLabel: goal ? GOAL_LABEL[goal] : undefined,
    balance: {
      status: balance.status,
      headline: balance.headline,
      detail: balance.detail,
      loggedKcal: balance.loggedKcal,
      targetKcal: balance.targetKcal,
    },
    latestGlucoseLabel:
      glucoseAgg && glucoseAgg.value > 0
        ? formatGlucoseLabel(glucoseAgg.value, unitsOf(profile).glucoseUnit)
        : glucose
          ? formatGlucoseLabel(glucose.mgDl, unitsOf(profile).glucoseUnit)
          : null,
    latestBpLabel: bp ? `${bp.systolic}/${bp.diastolic}` : null,
    latestSleepLabel:
      sleepAgg && sleepAgg.value > 0
        ? `${Math.round(sleepAgg.value * 10) / 10}h`
        : sleep
          ? `${sleep.hours}h`
          : null,
    latestStepsLabel:
      stepsAgg && stepsAgg.value > 0 ? `${Math.round(stepsAgg.value).toLocaleString()} today` : null,
    medRhythmToday: !!medCheck && medCheck.localDate === today,
    experience: profile?.experience ?? null,
    daysPerWeek: profile?.daysPerWeek ?? null,
    sessionMinutes: profile?.sessionMinutes ?? null,
    equipment: profile?.equipment ?? [],
    limitationTags: profile?.limitationTags ?? [],
    allergens: profile?.allergens ?? [],
    dietPattern: profile?.dietPattern ?? '',
    todayPlan,
    weekPlanSummary,
    macrosToday: {
      proteinG,
      carbsG,
      fatG,
      proteinTarget: targets?.proteinG ?? null,
    },
    waterMlToday: water.total,
    activeSessionLabel: active?.label ?? null,
    recentSessionLabels: sessions.slice(0, 5).map((item) => item.label),
    activeJourney,
    conversationTail,
    memoryNotes,
    userSnapshot: {
      name: profile?.displayName ?? null,
      goal: goal ? GOAL_LABEL[goal] : null,
      experience: profile?.experience ?? null,
      conditions: profile?.conditionIds ?? [],
      meds: (profile?.medications ?? []).map((item) => item.name),
      allergens: profile?.allergens ?? [],
      limitations: profile?.limitationTags ?? [],
      equipment: profile?.equipment ?? [],
    },
    recentSnaps: snaps.map((snap) => {
      let kcal: number | null = null;
      try {
        const parsed = JSON.parse(snap.resultJson) as { kcalRange?: { low?: number; high?: number }; items?: { grams?: number; per100g?: { kcal?: number } }[] };
        if (parsed.kcalRange?.low != null && parsed.kcalRange?.high != null) {
          kcal = Math.round((parsed.kcalRange.low + parsed.kcalRange.high) / 2);
        }
      } catch {
        kcal = null;
      }
      return {
        title: snap.title,
        kind: snap.kind as 'meal' | 'drink' | 'packaged_product' | 'nutrition_label' | 'menu' | 'grocery_shelf' | 'not_food' | 'unclear',
        verdict: snap.verdict as 'great' | 'ok' | 'caution' | 'avoid',
        kcal,
        logged: snap.logged,
        localDate: snap.localDate,
      };
    }),
    hasDietPlan: !!dietPlan,
    dietPlanSummary: dietPlan
      ? `Diet plan v${dietPlan.version} (${dietPlan.weekKey}): today ${dietAdherence.matchedSlots}/${dietAdherence.plannedSlots} slots matched.`
      : null,
    plannedMealSlotsToday: dietAdherence.plannedSlots,
    matchedMealSlotsToday: dietAdherence.matchedSlots,
    commitments,
    followUpsDue,
    hideCalories: !!(profile?.hideCalorieTargets || targets?.hideCalories),
    suggestedDietSwap,
  };
}
