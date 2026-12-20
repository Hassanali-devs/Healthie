import { describe, expect, it } from 'vitest';
import {
  COACH_ACTION_TYPES,
  COACH_SCREENS,
  coachMovePayload,
  describeCoachMove,
  dietAfterSessionMove,
  planAfterCoachMove,
  readCoachMove,
  targetsAfterCoachMove,
  type CoachMove,
  type CoachPlanProfile,
} from './coachActions';
import { sampleCoachFacts } from './coachFixture';
import { IMPERIAL_PREFS } from './units';

const facts = sampleCoachFacts();
const plan = facts.plan!;
const profile: CoachPlanProfile = { goal: 'composition', experience: 'beginner', equipment: ['bodyweight', 'dumbbells', 'machines'], limitationTags: ['knee'] };
const chicken = { name: 'Chicken breast', grams: 180, kcal: 297, protein_g: 55.8, carbs_g: 0, fat_g: 6.5 };

/** One good example of everything the model can ask for, in its own field names. */
const ASKED: [string, Record<string, unknown>][] = [
  ['log-food', { meal: 'Dinner', day: 'yesterday', items: [chicken] }],
  ['log-planned-meal', { meal: 'Lunch' }],
  ['log-water', { ml: 500 }],
  ['log-weight', { weight: 200, unit: 'lb' }],
  ['log-sleep', { hours: 7, quality: 0 }],
  ['log-check-in', { energy: 4, soreness: 2, stress: 3 }],
  ['log-measurements', { waist: 38, chest: 0, hips: 0, unit: 'in' }],
  ['log-bp', { systolic: 128, diastolic: 82 }],
  ['log-glucose', { value: 5.6, unit: 'mmol/L', context: 'fasting' }],
  ['log-meds', {}],
  ['log-workout', { day: 'today', label: 'Push', exercises: [{ exercise: 'dumbbell-press', sets: 3, reps: 10, weight: 20, unit: 'kg' }] }],
  ['log-run', { day: 'today', distance: 5, unit: 'km', minutes: 31 }],
  ['open-screen', { screen: 'groceries', item: '' }],
  ['open-screen', { screen: 'exercise', item: 'dumbbell-press' }],
  ['open-screen', { screen: 'guided-run', item: 'easy-run' }],
  ['adjust-session', { weekday: 'Monday', maxExercises: 3, maxMinutes: 25 }],
  ['swap-exercise', { weekday: 'every day', from: 'dead-bug', to: 'side-plank' }],
  ['move-session', { from: 'Monday', to: 'Wednesday' }],
  ['rebuild-plan', { days_per_week: 3, session_minutes: 30, equipment: ['dumbbells'], limitations: ['knee'] }],
  ['set-targets', { kcal: 0, protein_g: 0 }],
  ['adjust-diet', { weekday: 'Monday', meal: 'Lunch', recipe: 'chicken-bowl', servings: 1 }],
  ['set-reminder', { text: 'Pack the gym bag', time: '21:30', date: '' }],
  ['suggest-supplement', { supplement: 'vitamin_d3', time: '08:00' }],
];

describe('coach actions', () => {
  it.each(ASKED)('%s survives the trip from model to phone', (type, fields) => {
    const move = readCoachMove(type, fields);
    expect(move).not.toBeNull();
    expect(readCoachMove(type, JSON.parse(JSON.stringify(coachMovePayload(move!))))).toEqual(move);
    const card = describeCoachMove(move!);
    expect(card.title).toBeTruthy();
    expect([card.title, card.cta, card.done, ...card.lines].join(' ')).not.toMatch(/undefined|null|NaN/);
    // Once it's done the card has to say so, not repeat the offer.
    expect(card.done).toMatch(/^(Logged|Saved|Marked|Shortened|Swapped|Moved|Rebuilt|Updated|Switched|Opened|Reminder set)\b/);
  });

  it('puts everything in the app’s units', () => {
    expect(readCoachMove('log-weight', { weight: 200, unit: 'lb' })).toEqual({ type: 'log-weight', kg: 90.7 });
    expect(readCoachMove('log-measurements', { waist: 38, unit: 'in' })).toMatchObject({ waistCm: 96.5, chestCm: null });
    expect(readCoachMove('log-glucose', { value: 5.6, unit: 'mmol/L' })).toEqual({ type: 'log-glucose', mgDl: 101, context: 'other' });
    expect(readCoachMove('log-run', { distance: 3, unit: 'mi', minutes: 30 })).toMatchObject({ meters: 4828, daysAgo: 0 });
  });

  it('turns down numbers no one could mean', () => {
    expect(readCoachMove('log-weight', { weight: 900, unit: 'kg' })).toBeNull();
    expect(readCoachMove('log-water', { ml: 40000 })).toBeNull();
    expect(readCoachMove('log-bp', { systolic: 80, diastolic: 120 })).toBeNull();
    expect(readCoachMove('log-sleep', { hours: 30 })).toBeNull();
    expect(readCoachMove('log-food', { meal: 'Dinner', items: [{ ...chicken, protein_g: 300 }] })).toBeNull();
    expect(readCoachMove('log-food', { meal: 'Dinner', items: [chicken, { name: 'Mystery' }] })).toBeNull();
    expect(readCoachMove('set-targets', { kcal: 700 })).toBeNull();
    expect(readCoachMove('set-reminder', { text: 'Walk', time: '25:00' })).toBeNull();
    expect(readCoachMove('suggest-supplement', { supplement: 'ashwagandha', time: '08:00' })).toBeNull();
    expect(readCoachMove('suggest-supplement', { supplement: 'iron', time: '08:00' })).toBeNull();
    expect(readCoachMove('set-reminder', { text: 'Walk', time: '08:00', date: '2026-02-31' })).toBeNull();
    expect(readCoachMove('delete-account', {})).toBeNull();
    expect(readCoachMove('log-food', null)).toBeNull();
  });

  it('corrects calories that don’t match the macros', () => {
    const move = readCoachMove('log-food', { meal: 'Dinner', items: [{ ...chicken, kcal: 900 }] });
    expect(move).toMatchObject({ items: [{ kcal: 282 }] });
  });

  it('only opens screens it knows', () => {
    expect(readCoachMove('open-screen', { screen: 'guided-run', item: 'toString' })).toBeNull();
    expect(readCoachMove('open-screen', { screen: 'exercise', item: 'nope' })).toBeNull();
    expect(readCoachMove('open-screen', { href: 'https://example.com' })).toBeNull();
    expect(readCoachMove('open-screen', { href: '/settings/privacy' })).toBeNull();
    for (const { href, label } of Object.values(COACH_SCREENS)) expect(readCoachMove('open-screen', { href })).toEqual({ type: 'open-screen', href, label });
  });

  it('shows the exact numbers that will be saved, in the person’s units', () => {
    const food = readCoachMove('log-food', { meal: 'Dinner', day: 'today', items: [chicken] })!;
    expect(describeCoachMove(food)).toMatchObject({ title: 'Log dinner', lines: ['Chicken breast · 180 g · 297 kcal', 'About 297 kcal, 56 g protein'] });
    expect(describeCoachMove(food, { hideCalories: true }).lines.join(' ')).not.toContain('kcal');
    expect(describeCoachMove({ type: 'log-weight', kg: 90.7 }, { units: IMPERIAL_PREFS }).title).toBe('Log 200 lb');
    expect(describeCoachMove({ type: 'set-reminder', text: 'Pack the bag', hour: 21, minute: 30, date: '2026-12-21' })).toMatchObject({
      title: 'Remind you at 9:30 pm',
      lines: ['Pack the bag', 'Monday 21 December'],
    });
  });

  it('names the planned dish once the phone has filled it in', () => {
    const lunch = readCoachMove('log-planned-meal', { mealType: 'Lunch', recipeId: 'chicken-bowl', servings: 1.5 })!;
    expect(lunch).toEqual({ type: 'log-planned-meal', mealType: 'Lunch', recipeId: 'chicken-bowl', servings: 1.5 });
    expect(describeCoachMove(lunch).lines).toEqual([expect.stringMatching(/chicken/i), expect.stringMatching(/^\d+ kcal, \d+ g protein$/)]);
    expect(describeCoachMove(lunch, { hideCalories: true }).lines[1]).toMatch(/^\d+ g protein$/);
    expect(readCoachMove('log-planned-meal', { mealType: 'Lunch', recipeId: 'made-up' })).toEqual({ type: 'log-planned-meal', mealType: 'Lunch' });
  });

  it('changes only the days it says it does', () => {
    const days = (move: CoachMove) => {
      const change = planAfterCoachMove(plan, move, profile);
      if (!change.ok) throw new Error(change.reason);
      expect(change.plan.days).toHaveLength(7);
      const differs = change.plan.days.filter((day, index) => JSON.stringify(day) !== JSON.stringify(plan.days[index])).map((day) => day.weekday);
      expect(differs.every((weekday) => change.changed.includes(weekday))).toBe(true);
      return differs;
    };
    expect(days({ type: 'adjust-session', weekday: 0, maxExercises: 2, maxMinutes: 20 })).toEqual([0]);
    expect(days({ type: 'adjust-session', weekday: null, maxExercises: 2, maxMinutes: 20 })).toEqual([0, 1, 3, 4]);
    expect(days({ type: 'move-session', from: 0, to: 2 })).toEqual([0, 2]);
    expect(days({ type: 'swap-exercise', weekday: null, from: 'dead-bug', to: 'side-plank' })).toEqual([0, 1, 3]);
  });

  it('explains why a change can’t be made instead of making a bad one', () => {
    const why = (move: CoachMove) => {
      const change = planAfterCoachMove(plan, move, profile);
      return change.ok ? null : change.reason;
    };
    expect(why({ type: 'swap-exercise', weekday: 0, from: 'dead-bug', to: 'goblet-squat' })).toMatch(/loads your knee/);
    expect(why({ type: 'swap-exercise', weekday: 0, from: 'dead-bug', to: 'barbell-bench' })).toMatch(/equipment/);
    expect(why({ type: 'swap-exercise', weekday: 2, from: 'dead-bug', to: 'side-plank' })).toMatch(/isn’t in your plan on Wednesday/);
    expect(why({ type: 'move-session', from: 2, to: 0 })).toMatch(/no session on Wednesday/);
    expect(why({ type: 'adjust-session', weekday: 6, maxExercises: 2, maxMinutes: 20 })).toMatch(/rest day/);
    expect(why({ type: 'adjust-session', weekday: 0, maxExercises: 6, maxMinutes: 90 })).toMatch(/Monday’s session is already that short/);
    expect(why({ type: 'rebuild-plan', daysPerWeek: 3, sessionMinutes: 40, equipment: ['barbell'], limitationTags: ['knee', 'back', 'shoulder', 'wrist'] })).toBe(null);
  });

  it('moves the meals along with the session', () => {
    const moved = dietAfterSessionMove(facts.diet!, 0, 2);
    expect(moved.days.find((day) => day.weekday === 2)?.kind).toBe('training');
    expect(moved.days.find((day) => day.weekday === 0)?.kind).toBe('rest');
    expect(dietAfterSessionMove(facts.diet!, 0, 1)).toBe(facts.diet);
  });

  it('never sets targets under the floor, and works them out when asked', () => {
    const body = { sex: 'male' as const, ageYears: 31, heightCm: 178, weightKg: 90.7, activityFactor: 1.4, goal: 'composition' as const, targetWeightKg: 80, timelineWeeks: 20 };
    const current = { kcal: 2250, proteinG: 140 };
    expect(targetsAfterCoachMove({ type: 'set-targets', kcal: 1900, proteinG: null }, body, current, false)).toMatchObject({ ok: false });
    expect(targetsAfterCoachMove({ type: 'set-targets', kcal: 2300, proteinG: 150 }, body, current, false)).toEqual({ ok: true, kcal: 2300, proteinG: 150 });
    expect(targetsAfterCoachMove({ type: 'set-targets', kcal: null, proteinG: null }, body, current, false)).toMatchObject({ ok: true, proteinG: 145 });
    expect(targetsAfterCoachMove({ type: 'set-targets', kcal: 2300, proteinG: 150 }, body, current, true)).toMatchObject({ ok: true, kcal: null });
    expect(targetsAfterCoachMove({ type: 'set-targets', kcal: 2300, proteinG: 150 }, { ...body, ageYears: 16 }, current, false)).toMatchObject({ ok: false });
    expect(targetsAfterCoachMove({ type: 'set-targets', kcal: null, proteinG: null }, null, current, false)).toMatchObject({ ok: false });
  });

  it('knows every action it lists', () => {
    const tested = new Set(ASKED.map(([type]) => type));
    const links = ['log-meal', 'open-train', 'open-health', 'open-recovery', 'weekly', 'open-diet'];
    expect(COACH_ACTION_TYPES.filter((type) => !tested.has(type) && !links.includes(type))).toEqual([]);
  });
});
