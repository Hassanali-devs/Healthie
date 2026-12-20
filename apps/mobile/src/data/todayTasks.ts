import { recipeById, type DietDay, type MealType } from '@flex/fitness-engine';

/** What is still open today, and what is already done. Pure, so Home's list can be tested without a device. */

export type TodayTaskKind = 'sleep' | 'checkin' | 'workout' | 'meal' | 'plan' | 'meds' | 'glucose' | 'bp' | 'weigh' | 'coach';

export type TodayTaskAction =
  | { type: 'href'; href: string }
  | { type: 'workout' }
  | { type: 'log-meal'; mealType: MealType; recipeId: string; servings: number }
  | { type: 'meds' };

export type TodayTask = {
  id: string;
  kind: TodayTaskKind;
  title: string;
  detail: string;
  done: boolean;
  /** The meal to eat at this time of day. */
  now?: boolean;
  /** Recipe shown as the row's photo. */
  recipeId?: string;
  /** Label of the one-tap button. Without one, the row opens its page. */
  quick?: string;
  action: TodayTaskAction;
};

export type TodayTasksInput = {
  /** Null when no diet plan is accepted. */
  dietDay: DietDay | null;
  hasDietPlan: boolean;
  /** Today's meals: the food each one is, and the planned recipe it was logged from. */
  meals: { foodId: string; plannedRecipeId?: string | null }[];
  nowMeal: MealType;
  /** Today's session, when the plan or a journey has one. */
  workout: { title: string; minutes: number | null; done: boolean; active: boolean } | null;
  checkIn: { done: boolean; readinessPct: number | null; label: string | null };
  /** Last night's sleep, or null when nothing came in. */
  sleepLabel: string | null;
  medicationNames: string[];
  medsDone: boolean;
  /** Only for someone whose condition calls for the log. Label is today's reading. */
  glucose: { label: string | null } | null;
  bp: { label: string | null } | null;
  /** Days since the last weigh-in; null when they have no weight target. */
  weighIn: { daysAgo: number | null } | null;
  followUps: string[];
};

const WEIGH_EVERY_DAYS = 7;

/** A slot counts once its recipe was logged from the plan, or half of its foods are in the diary. */
export function slotDone(recipeId: string, meals: TodayTasksInput['meals']): boolean {
  if (meals.some((meal) => meal.plannedRecipeId === recipeId)) return true;
  const recipe = recipeById(recipeId);
  if (!recipe || recipe.items.length === 0) return false;
  const logged = new Set(meals.map((meal) => meal.foodId));
  const hit = recipe.items.filter((item) => logged.has(item.foodId)).length;
  return hit >= Math.max(1, Math.ceil(recipe.items.length / 2));
}

export function buildTodayTasks(input: TodayTasksInput): TodayTask[] {
  const tasks: TodayTask[] = [];

  tasks.push(
    input.sleepLabel
      ? { id: 'sleep', kind: 'sleep', title: `Slept ${input.sleepLabel}`, detail: 'Last night is in.', done: true, action: { type: 'href', href: '/health/sleep' } }
      : { id: 'sleep', kind: 'sleep', title: 'Log last night’s sleep', detail: 'Hours and how it felt. Ten seconds.', done: false, action: { type: 'href', href: '/health/sleep' } },
  );

  tasks.push(
    input.checkIn.done
      ? {
          id: 'checkin',
          kind: 'checkin',
          title: input.checkIn.readinessPct != null ? `Readiness ${input.checkIn.readinessPct}%` : 'Checked in',
          detail: input.checkIn.label ?? 'Today’s check-in is saved.',
          done: true,
          action: { type: 'href', href: '/recovery/check-in' },
        }
      : {
          id: 'checkin',
          kind: 'checkin',
          title: 'How do you feel?',
          detail: 'A 30-second check-in sets today’s readiness.',
          done: false,
          action: { type: 'href', href: '/recovery/check-in' },
        },
  );

  if (input.workout) {
    const { workout } = input;
    tasks.push({
      id: 'workout',
      kind: 'workout',
      title: workout.done ? `${workout.title} done` : workout.title,
      detail: workout.done
        ? 'Session logged.'
        : workout.active
          ? 'In progress. Pick it up where you left off.'
          : workout.minutes
            ? `${workout.minutes} min on today’s plan.`
            : 'On today’s plan.',
      done: workout.done,
      quick: workout.done ? undefined : workout.active ? 'Resume' : 'Start',
      action: { type: 'workout' },
    });
  }

  if (input.dietDay) {
    for (const slot of input.dietDay.slots) {
      const recipe = recipeById(slot.recipeId);
      if (!recipe) continue;
      const done = slotDone(slot.recipeId, input.meals);
      tasks.push({
        id: `meal-${slot.mealType}-${slot.recipeId}`,
        kind: 'meal',
        title: recipe.name,
        detail: done ? `${slot.mealType} logged.` : slot.mealType,
        done,
        now: !done && slot.mealType === input.nowMeal,
        recipeId: slot.recipeId,
        quick: done ? undefined : 'Log',
        action: { type: 'log-meal', mealType: slot.mealType as MealType, recipeId: slot.recipeId, servings: slot.servings },
      });
    }
  } else if (!input.hasDietPlan) {
    tasks.push({
      id: 'plan',
      kind: 'plan',
      title: 'Build your diet plan',
      detail: 'Meals from your targets, so logging is one tap.',
      done: false,
      action: { type: 'href', href: '/nutrition/meal-plan' },
    });
  }

  if (input.medicationNames.length) {
    tasks.push({
      id: 'meds',
      kind: 'meds',
      title: input.medsDone ? 'Meds rhythm checked' : 'Meds rhythm check',
      detail: input.medsDone ? 'Logged for today.' : 'Timing habit only, never dosing.',
      done: input.medsDone,
      quick: input.medsDone ? undefined : 'Check in',
      action: { type: 'meds' },
    });
  }

  if (input.glucose) {
    const { label } = input.glucose;
    tasks.push({
      id: 'glucose',
      kind: 'glucose',
      title: label ? `Glucose ${label}` : 'Log a glucose reading',
      detail: label ? 'Self-logged · not a diagnosis.' : 'On-device log. Never used to change a dose.',
      done: !!label,
      action: { type: 'href', href: '/health/glucose' },
    });
  }

  if (input.bp) {
    const { label } = input.bp;
    tasks.push({
      id: 'bp',
      kind: 'bp',
      title: label ? `Blood pressure ${label}` : 'Log blood pressure',
      detail: label ? 'Self-logged · not a diagnosis.' : 'Seated, after five quiet minutes.',
      done: !!label,
      action: { type: 'href', href: '/health/bp' },
    });
  }

  if (input.weighIn) {
    const { daysAgo } = input.weighIn;
    if (daysAgo === 0) {
      tasks.push({ id: 'weigh', kind: 'weigh', title: 'Weighed in', detail: 'Your goal line is up to date.', done: true, action: { type: 'href', href: '/progress/weight/new' } });
    } else if (daysAgo == null || daysAgo >= WEIGH_EVERY_DAYS) {
      tasks.push({
        id: 'weigh',
        kind: 'weigh',
        title: 'Weigh in',
        detail: daysAgo == null ? 'Your first weigh-in starts the goal line.' : `Last one was ${daysAgo} days ago.`,
        done: false,
        action: { type: 'href', href: '/progress/weight/new' },
      });
    }
  }

  input.followUps.forEach((note, index) => {
    tasks.push({ id: `coach-${index}`, kind: 'coach', title: 'Coach follow-up', detail: note, done: false, action: { type: 'href', href: '/(tabs)/coach' } });
  });

  // Open first, in the order of the day; done ones settle at the bottom.
  return [...tasks.filter((task) => !task.done), ...tasks.filter((task) => task.done)];
}
