import { describe, expect, it } from 'vitest';
import type { DietDay } from '@flex/fitness-engine';
import { buildTodayTasks, slotDone, type TodayTasksInput } from './todayTasks';

const dietDay: DietDay = {
  weekday: 0,
  kind: 'training',
  slots: [
    { mealType: 'Breakfast', recipeId: 'oats-bowl', servings: 1 },
    { mealType: 'Lunch', recipeId: 'egg-roti-breakfast', servings: 1.5 },
  ],
  nutrients: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
};

const base: TodayTasksInput = {
  dietDay,
  hasDietPlan: true,
  meals: [],
  nowMeal: 'Lunch',
  workout: { title: 'Upper body', minutes: 45, done: false, active: false },
  checkIn: { done: false, readinessPct: null, label: null },
  sleepLabel: null,
  medicationNames: [],
  medsDone: false,
  glucose: null,
  bp: null,
  weighIn: null,
  followUps: [],
};

const ids = (input: Partial<TodayTasksInput> = {}) => buildTodayTasks({ ...base, ...input }).map((task) => task.id);

describe('today tasks', () => {
  it('lists the day in order: sleep, check-in, workout, then each planned meal', () => {
    expect(ids()).toEqual(['sleep', 'checkin', 'workout', 'meal-Breakfast-oats-bowl', 'meal-Lunch-egg-roti-breakfast']);
  });

  it('logs a meal in one tap with the planned servings, and lights the one that is up now', () => {
    const lunch = buildTodayTasks(base).find((task) => task.id === 'meal-Lunch-egg-roti-breakfast')!;
    expect(lunch).toMatchObject({ now: true, quick: 'Log', action: { type: 'log-meal', mealType: 'Lunch', recipeId: 'egg-roti-breakfast', servings: 1.5 } });
  });

  it('checks a meal off when it was logged from the plan or half its foods are in the diary', () => {
    expect(slotDone('oats-bowl', [{ foodId: 'x', plannedRecipeId: 'oats-bowl' }])).toBe(true);
    expect(slotDone('oats-bowl', [{ foodId: 'oats' }, { foodId: 'yogurt' }])).toBe(true);
    expect(slotDone('oats-bowl', [{ foodId: 'oats' }])).toBe(false);
  });

  it('moves what is done to the bottom', () => {
    const order = ids({ sleepLabel: '7h 20m', checkIn: { done: true, readinessPct: 82, label: 'Ready' }, meals: [{ foodId: 'x', plannedRecipeId: 'oats-bowl' }] });
    expect(order.slice(-3)).toEqual(['sleep', 'checkin', 'meal-Breakfast-oats-bowl']);
    expect(buildTodayTasks({ ...base, checkIn: { done: true, readinessPct: 82, label: 'Ready' } }).find((task) => task.id === 'checkin')!.title).toBe('Readiness 82%');
  });

  it('asks for a diet plan when there is none', () => {
    expect(ids({ dietDay: null, hasDietPlan: false })).toContain('plan');
    expect(ids({ dietDay: null, hasDietPlan: true })).not.toContain('plan');
  });

  it('asks for a weigh-in only when one is due', () => {
    expect(ids({ weighIn: { daysAgo: 3 } })).not.toContain('weigh');
    expect(ids({ weighIn: { daysAgo: 9 } })).toContain('weigh');
    expect(ids({ weighIn: { daysAgo: null } })).toContain('weigh');
    expect(buildTodayTasks({ ...base, weighIn: { daysAgo: 0 } }).find((task) => task.id === 'weigh')!.done).toBe(true);
  });

  it('adds health logs only for the people they matter to', () => {
    expect(ids()).not.toEqual(expect.arrayContaining(['meds']));
    expect(ids({ medicationNames: ['Metformin'], glucose: { label: null }, bp: { label: '120/80' } })).toEqual(expect.arrayContaining(['meds', 'glucose', 'bp']));
    expect(buildTodayTasks({ ...base, bp: { label: '120/80' } }).find((task) => task.id === 'bp')!.done).toBe(true);
  });

  it('has no workout row on a day without a session', () => {
    expect(ids({ workout: null })).not.toContain('workout');
  });
});
