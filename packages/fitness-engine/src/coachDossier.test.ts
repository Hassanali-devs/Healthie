import { describe, expect, it } from 'vitest';
import { COACH_DOSSIER_LIMITS, buildCoachDossier, exercisesNamed, goalHabits, weekdayOf, whenLabel } from './coachDossier';
import { sampleCoachFacts } from './coachFixture';
import { addDays } from './goalPath';
import { IMPERIAL_PREFS } from './units';

const text = (facts = sampleCoachFacts(), message = '') =>
  buildCoachDossier(facts, message)
    .sections.map((section) => `${section.title}\n${section.lines.join('\n')}`)
    .join('\n');

describe('coach dossier', () => {
  it('holds the facts a coach needs to take someone to their goal', () => {
    const notes = text();
    expect(notes).toContain('started at 92 kg, now 90.7 kg, aiming for 80 kg (10.7 kg to go)');
    expect(notes).toContain('17 of 20 weeks left');
    expect(notes).toContain('Never suggest food with: fish');
    expect(notes).toContain('Wedding in April');
    expect(notes).toContain('351 of 2250 kcal');
    expect(notes).toContain('This week so far: 2 of 4 sessions done, 2 behind schedule');
    expect(notes).toMatch(/Dumbbell press: last did 12, 12, 12 at 20 kg.*next time: 22\.5 kg/);
    expect(notes).toContain('[city] Lives in Lahore');
  });

  it('does not call a half-logged day under-eating', () => {
    const notes = text();
    expect(notes).toContain('Too few days logged in full');
    expect(notes).not.toContain('averaging 50 g protein');
    const facts = sampleCoachFacts();
    facts.meals = [1, 2, 3].flatMap((days) =>
      ['Breakfast', 'Lunch', 'Dinner'].map((mealType) => ({ localDate: addDays(facts.today, -days), mealType, name: 'Rice', grams: 300, kcal: 900, proteinG: 20 })),
    );
    expect(text(facts)).toContain('averaging 2700 kcal on fully logged days against a 2250 target');
  });

  it('never mentions calories to someone who hid them', () => {
    const facts = sampleCoachFacts();
    facts.person.hideCalories = true;
    const notes = text(facts).replace(/They chose to hide calorie numbers.*/, '');
    expect(notes).not.toMatch(/kcal|calorie/i);
    expect(notes).toContain('g protein');
  });

  it('speaks in the person’s own units', () => {
    const facts = sampleCoachFacts();
    facts.units = IMPERIAL_PREFS;
    const notes = text(facts);
    expect(notes).toContain('Talk in lb, inches and miles');
    expect(notes).toMatch(/now 200 lb, aiming for 176\.4 lb/);
    expect(notes).not.toMatch(/\d kg\b/);
  });

  it('says what stays on the phone without giving the number away', () => {
    expect(text()).toMatch(/Steps from their phone or watch show in the app but never reach you/);
  });

  it('keeps to the size the server accepts, however much there is', () => {
    const facts = sampleCoachFacts();
    facts.person.note = 'x'.repeat(5000);
    facts.memories = Array.from({ length: 200 }, (_, index) => ({ key: `k${index}`, value: 'y'.repeat(600), kind: 'note', savedOn: facts.today }));
    facts.meals = Array.from({ length: 900 }, () => ({ localDate: facts.today, mealType: 'Snack', name: 'z'.repeat(90), grams: 10, kcal: 10, proteinG: 1 }));
    const { sections } = buildCoachDossier(facts);
    expect(sections.length).toBeLessThanOrEqual(COACH_DOSSIER_LIMITS.sections);
    expect(sections.every((section) => section.title.length <= 80 && section.lines.length <= COACH_DOSSIER_LIMITS.lines)).toBe(true);
    expect(sections.every((section) => section.lines.every((line) => line.length <= COACH_DOSSIER_LIMITS.line))).toBe(true);
  });

  it('works for someone who only just signed up', () => {
    const facts = sampleCoachFacts();
    const empty = {
      ...facts,
      person: { ...facts.person, weightKg: null, targetWeightKg: null, heightCm: null, ageYears: null, goal: null, goalLabel: null, name: null, note: null },
      startedOn: null,
      plan: null,
      diet: null,
      estimate: null,
      targets: { kcal: null, proteinG: null },
      sessions: [],
      meals: [],
      runs: [],
      checkIns: [],
      sleeps: [],
      sleepLabel: null,
      weights: [],
      measurements: [],
      streak: null,
      challenges: [],
      snaps: [],
      memories: [],
      keptOnPhone: [],
    };
    const { sections, path } = buildCoachDossier(empty);
    const notes = sections.flatMap((section) => section.lines).join('\n');
    expect(path.status).toBe('no-target');
    expect(notes).toContain('No training plan accepted yet');
    expect(notes).toContain('No finished workouts yet');
    expect(notes).not.toMatch(/undefined|null|NaN/);
  });

  it('says which of its cards were tapped, so nothing is taken as done that wasn’t', () => {
    const facts = sampleCoachFacts();
    facts.cards = [
      { localDate: facts.today, title: 'Log lunch', tapped: true },
      { localDate: addDays(facts.today, -1), title: 'Swap in Glute bridge', tapped: false },
    ];
    expect(text(facts)).toContain('“Log lunch” (today): they tapped it');
    expect(text(facts)).toContain('“Swap in Glute bridge” (yesterday): not tapped, so nothing was done');
  });

  it('brings up every logged set of a lift the person asks about', () => {
    expect(text(sampleCoachFacts(), 'how is my dumbbell press going?')).toContain('All recent Dumbbell press: 17 Dec 12, 12, 12 at 20 kg | 14 Dec 12, 11 at 17.5 kg | 7 Dec 10, 10 at 15 kg');
    expect(exercisesNamed('goblet squats today?')).toEqual(['goblet-squat']);
    expect(exercisesNamed('are my squats improving')).toEqual(expect.arrayContaining(['bodyweight-squat', 'goblet-squat', 'barbell-squat']));
    expect(exercisesNamed('what should I eat')).toEqual([]);
  });

  it('names days the way people do', () => {
    expect(weekdayOf('2026-12-14')).toBe(0);
    expect(weekdayOf('2026-12-20')).toBe(6);
    expect(whenLabel('2026-12-19', '2026-12-20')).toBe('yesterday');
    expect(whenLabel('2026-12-17', '2026-12-20')).toBe('Thu 17 Dec (3 days ago)');
  });
});

describe('goal habits', () => {
  const today = '2026-12-21'; // a Monday
  const base = {
    today,
    startedOn: '2026-12-01',
    plan: { days: [0, 2, 4].map((weekday) => ({ weekday, kind: 'training' })) },
    sessions: [] as { localDate: string }[],
    meals: [] as { localDate: string; mealType: string; kcal: number; proteinG: number }[],
    sleeps: [] as { localDate: string; hours: number }[],
    targets: { kcal: 2000, proteinG: 140 },
    hideCalories: false,
  };


  it('counts two weeks back, and today only once it is done', () => {
    const habits = goalHabits(base);
    expect(habits.days).toBe(14);
    expect(habits.sessionsPlanned).toBe(6);
    expect(goalHabits({ ...base, sessions: [{ localDate: today }] })).toMatchObject({ sessionsDone: 1, sessionsPlanned: 7 });
  });

  it('starts counting from the day they started', () => {
    expect(goalHabits({ ...base, startedOn: '2026-12-18' }).days).toBe(3);
  });

  it('averages food over full days only, and hides calories when asked', () => {
    const meals = ['2026-12-19', '2026-12-20'].flatMap((localDate) =>
      ['Breakfast', 'Dinner'].map((mealType) => ({ localDate, mealType, kcal: 900, proteinG: 50 })),
    );
    meals.push({ localDate: '2026-12-18', mealType: 'Snack', kcal: 200, proteinG: 5 });
    expect(goalHabits({ ...base, meals })).toMatchObject({ foodDays: 3, fullFoodDays: 2, avgKcal: 1800, avgProteinG: 100 });
    expect(goalHabits({ ...base, meals, hideCalories: true }).targetKcal).toBeNull();
  });
});

