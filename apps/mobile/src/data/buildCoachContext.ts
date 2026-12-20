import {
  COACH_ACTION_TYPES,
  buildCoachDossier,
  dietDayAdherence,
  dietDayForWeekday,
  energyBalance,
  exerciseById,
  plannedRunOn,
  recipeById,
  runLabel,
  scheduledDay,
  suggestDietSwaps,
  trainingTally,
  weekOf,
  type CoachContext,
  type DietDay,
  type MealType,
  type PlanDaySummary,
  type PlannedRun,
  type ScheduledDay,
  type WeeklyDietPlan,
} from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { formatGlucoseLabel } from '@/src/units/prefs';
import { loadTrainingCalendar } from './calendar';
import { chatHistory, clockNow } from './coachChat';
import { loadCoachFacts } from './coachFacts';
import { memoryLinesForCoach } from './coachMemory';
import { weekdayIndex } from './dates';
import {
  getDailyAggregate,
  listCoachCommitments,
  listCoachFollowUpsDue,
  listMeals,
  listSnaps,
  seedCoachMemoriesFromProfile,
  type CoachMessageRow,
  type MealItem,
  type Profile,
  type StoredPlan,
} from './db';

/** The hour from which a meal is behind them. */
const MEAL_OVER: Record<MealType, number> = { Breakfast: 11, Lunch: 16, Snack: 18, Dinner: 23 };

/** Everything the coach gets before answering one message, and the diet plan its cards refer to. */
export async function buildCoachContext(input: {
  db: SQLite.SQLiteDatabase;
  userId: string;
  message: string;
  profile: Profile | null;
  plan: StoredPlan | null;
  /** The chat before this message, oldest first. */
  messages: CoachMessageRow[];
  /** The coach speaks first; `message` isn't something they wrote. */
  opening?: boolean;
}): Promise<{ context: CoachContext; diet: WeeklyDietPlan | null; /** Supplements the coach's cards may offer. */ supplements: string[] }> {
  const { db, userId, message, profile, plan, messages, opening = false } = input;
  if (profile) await seedCoachMemoriesFromProfile(db, profile);

  const clock = clockNow();
  const today = clock.localDate;
  // The calendar holds the plan as it stands, with days moved, swapped or added on the Plan tab.
  const calendar = await loadTrainingCalendar(db, userId);
  const week = weekOf(today);
  const weekDays = week.map((date) => scheduledDay(calendar, date));
  const thisWeek: StoredPlan | null = plan && { ...plan, plan: { ...plan.plan, days: weekDays.filter((day): day is ScheduledDay => !!day) } };
  const training = trainingTally(calendar, week);
  const [facts, meals, snaps, commitments, followUpsDue, memoryNotes, steps, deviceGlucose] = await Promise.all([
    loadCoachFacts({ db, userId, profile, plan: thisWeek, messages }),
    listMeals(db, userId, today, today),
    listSnaps(db, userId, 8),
    listCoachCommitments(db, userId),
    listCoachFollowUpsDue(db, userId),
    memoryLinesForCoach(db, userId),
    getDailyAggregate(db, userId, today, 'steps'),
    getDailyAggregate(db, userId, today, 'blood_glucose'),
  ]);
  const { person, units, targets, diet, journey } = facts;
  const dossier = buildCoachDossier(facts, message);

  const weekday = weekdayIndex(today);
  const trainingDay = scheduledDay(calendar, today);
  const dietDay = diet && dietDayForWeekday(diet, weekday);
  const next = dietDay && nextSlot(dietDay, meals, Number(clock.localTime.slice(0, 2)));
  const nextRecipe = next && recipeById(next.recipeId);
  const swap = diet && next && suggestDietSwaps(diet, weekday, next.mealType, { limit: 1 })[0];

  const eaten = meals.reduce(
    (sum, meal) => ({ kcal: sum.kcal + meal.kcal, proteinG: sum.proteinG + meal.proteinG, carbsG: sum.carbsG + meal.carbsG, fatG: sum.fatG + meal.fatG }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
  const { status, headline, detail, loggedKcal, targetKcal } = energyBalance({
    loggedKcal: eaten.kcal,
    targetKcal: targets.kcal,
    hideCalories: person.hideCalories,
    mealsLogged: meals.length,
  });

  return {
    diet,
    supplements: facts.supplements?.allowed ?? [],
    context: {
      message,
      opening,
      clock,
      dossier: dossier.sections,
      history: chatHistory(messages),
      supportedActions: [...COACH_ACTION_TYPES],
      path: dossier.path,
      units,
      nextMeal: next && nextRecipe ? { mealType: next.mealType, name: nextRecipe.name } : null,
      completedSessionsThisWeek: training.workouts,
      plannedSessionsThisWeek: training.planned,
      runsThisWeek: training.runs,
      mealsLoggedToday: meals.length,
      latestCheckIn: facts.checkIns[0] ? { energy: facts.checkIns[0].energy, soreness: facts.checkIns[0].soreness, stress: facts.checkIns[0].stress } : null,
      conditionHints: person.conditionHints,
      medicationNames: person.medications,
      displayName: person.name ?? undefined,
      goalLabel: person.goalLabel ?? undefined,
      balance: { status, headline, detail, loggedKcal, targetKcal },
      latestGlucoseLabel: facts.glucose && formatGlucoseLabel(facts.glucose.mgDl, units.glucoseUnit),
      latestBpLabel: facts.bp && `${facts.bp.systolic}/${facts.bp.diastolic}`,
      latestSleepLabel: facts.sleepLabel,
      latestStepsLabel: steps && steps.value > 0 ? `${Math.round(steps.value).toLocaleString()} today` : null,
      importedGlucoseLabel: deviceGlucose && deviceGlucose.value > 0 ? formatGlucoseLabel(deviceGlucose.value, units.glucoseUnit) : null,
      medRhythmToday: facts.medsCheckedToday,
      experience: person.experience,
      daysPerWeek: person.daysPerWeek,
      sessionMinutes: person.sessionMinutes,
      equipment: person.equipment,
      limitationTags: person.limitationTags,
      allergens: person.allergens,
      dietPattern: person.dietPattern,
      todayPlan: trainingDay ? daySummary(trainingDay, plannedRunOn(calendar, today)) : null,
      // Always Monday to Sunday, also in the week a first plan starts.
      weekPlanSummary: calendar.plans.length
        ? week.map((date, index): PlanDaySummary => {
            const day = weekDays[index];
            return day ? daySummary(day, date < today ? null : plannedRunOn(calendar, date)) : { label: 'Before the plan started', kind: 'rest' };
          })
        : [],
      macrosToday: { proteinG: eaten.proteinG, carbsG: eaten.carbsG, fatG: eaten.fatG, proteinTarget: targets.proteinG },
      waterMlToday: facts.water.todayMl,
      activeSessionLabel: facts.activeSessionLabel,
      recentSessionLabels: facts.sessions.slice(0, 5).map((session) => session.label),
      activeJourney: journey && { id: journey.id, title: journey.title, week: journey.week, durationWeeks: journey.durationWeeks, phaseName: journey.phase },
      conversationTail: messages.slice(-12).map((row) => ({ role: row.role === 'user' ? 'user' : 'coach', body: row.body })),
      memoryNotes,
      recentSnaps: snaps.map(({ title, kind, verdict, logged, localDate }) => ({ title, kind, verdict, logged, localDate })),
      hasDietPlan: !!diet,
      dietPlanSummary: dietDay ? `${facts.plannedMealsDone} of ${dietDay.slots.length} planned meals eaten today` : null,
      plannedMealSlotsToday: dietDay?.slots.length ?? 0,
      matchedMealSlotsToday: facts.plannedMealsDone,
      commitments,
      followUpsDue,
      hideCalories: person.hideCalories,
      suggestedDietSwap:
        next && nextRecipe && swap
          ? { weekday, mealType: next.mealType, fromRecipeId: next.recipeId, fromRecipeName: nextRecipe.name, recipeId: swap.recipeId, recipeName: swap.name, servings: swap.servings }
          : null,
    },
  };
}

function daySummary(day: ScheduledDay, run: PlannedRun | null): PlanDaySummary {
  return {
    label: run ? `${day.label} + ${runLabel(run)}` : day.label,
    kind: day.kind,
    minutes: day.minutes,
    exerciseNames: day.exerciseIds.flatMap((id) => exerciseById(id)?.name ?? []),
  };
}

/** The next planned meal that's still ahead of them and not in the diary. */
function nextSlot(day: DietDay, meals: MealItem[], hour: number): DietDay['slots'][number] | null {
  const loggedFoodIds = meals.map((meal) => meal.foodId);
  const matchedRecipeIds = meals.flatMap((meal) => meal.plannedRecipeId ?? []);
  const open = day.slots.filter(
    (slot) => hour < MEAL_OVER[slot.mealType] && dietDayAdherence({ day: { ...day, slots: [slot] }, loggedFoodIds, matchedRecipeIds }).matchedSlots === 0,
  );
  return open.sort((a, b) => MEAL_OVER[a.mealType] - MEAL_OVER[b.mealType])[0] ?? null;
}
