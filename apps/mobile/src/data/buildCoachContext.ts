import {
  conditionCoachLines,
  dietDayForWeekday,
  energyBalance,
  exerciseById,
  journeyById,
  phaseForWeek,
  recipeById,
  plannedRunOn,
  runLabel,
  scheduledDay,
  suggestDietSwaps,
  trainingTally,
  weekdayOf,
  weekOf,
  type CoachContext,
  type Goal,
  type MealType,
  type PlanDaySummary,
  type PlannedRun,
  type ScheduledDay,
} from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { loadTrainingCalendar } from './calendar';
import { memoryLinesForCoach, refreshCoachMemory } from './coachMemory';
import {
  getActiveJourneyEnrollment,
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
  listSnaps,
  refreshDietFollowUps,
  syncJourneyEnrollmentWeek,
  waterTotal,
  type Profile,
} from './db';
import { todayISO } from './dates';
import { GOAL_LABEL } from '@/src/ui/cinematic';
import { formatGlucoseLabel, unitsOf } from '@/src/units/prefs';

function daySummary(day: ScheduledDay, exercises: number, run: PlannedRun | null): PlanDaySummary {
  return {
    label: run ? `${day.label} + ${runLabel(run)}` : day.label,
    kind: day.kind,
    minutes: day.minutes,
    exerciseNames: day.exerciseIds.flatMap((id) => exerciseById(id)?.name ?? []).slice(0, exercises),
  };
}

export async function buildCoachContext(input: {
  db: SQLite.SQLiteDatabase;
  userId: string;
  message: string;
  profile: Profile | null;
}): Promise<CoachContext> {
  const { db, userId, message, profile } = input;
  await refreshCoachMemory(db, profile, message);

  const today = todayISO();
  await refreshDietFollowUps(db, userId);
  const [
    calendar,
    meals,
    checkIn,
    targets,
    glucose,
    bp,
    sleep,
    medCheck,
    water,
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
    loadTrainingCalendar(db, userId),
    listMeals(db, userId, today, today),
    latestCheckIn(db, userId),
    getTargets(db, userId),
    latestGlucose(db, userId),
    latestBp(db, userId),
    latestSleep(db, userId),
    latestMedCheckIn(db, userId),
    waterTotal(db, userId, today),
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

  const week = weekOf(today);
  const training = trainingTally(calendar, week);
  const todayPlan = scheduledDay(calendar, today);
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

  const planIndex = weekdayOf(today);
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

  // Always Monday to Sunday, also in the week a first plan starts.
  const weekPlanSummary = calendar.plans.length
    ? week.map((date): PlanDaySummary => {
        const day = scheduledDay(calendar, date);
        return day ? daySummary(day, 4, date < today ? null : plannedRunOn(calendar, date)) : { label: 'Before the plan started', kind: 'rest' };
      })
    : [];
  const recentSessions = [...calendar.workouts, ...calendar.runs].sort((a, b) => b.date.localeCompare(a.date));

  const goal = profile?.goal as Goal | null | undefined;
  const conversationTail = history.slice(-12).map((item) => ({
    role: (item.role === 'user' ? 'user' : 'coach') as 'user' | 'coach',
    body: item.body.slice(0, 500),
  }));

  return {
    message,
    completedSessionsThisWeek: training.workouts,
    plannedSessionsThisWeek: training.planned,
    runsThisWeek: training.runs,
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
    todayPlan: todayPlan && daySummary(todayPlan, 12, plannedRunOn(calendar, today)),
    weekPlanSummary,
    macrosToday: {
      proteinG,
      carbsG,
      fatG,
      proteinTarget: targets?.proteinG ?? null,
    },
    waterMlToday: water.total,
    activeSessionLabel: calendar.live?.label ?? null,
    recentSessionLabels: recentSessions.slice(0, 5).map((session) => session.label),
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
