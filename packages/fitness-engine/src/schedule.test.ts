import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  buildWeeklyDietPlan,
  buildWeeklyPlan,
  canMoveWorkout,
  canPlanRun,
  dietDayForWeekday,
  dietDayOn,
  exerciseById,
  JOURNEYS,
  journeyById,
  monthWeeks,
  moveWorkout,
  nextTrainingDay,
  plannedRunOn,
  programById,
  scheduledDay,
  trainingStatus,
  trainingTally,
  trainingToDo,
  weekdayOf,
  weekOf,
  workoutChoices,
  type LoggedSession,
  type PlanDay,
  type TrainingCalendar,
} from './index';

const SATURDAY = '2026-12-19';

function plan(trainingWeekdays: number[], name = 'Strength'): PlanDay[] {
  return Array.from({ length: 7 }, (_, weekday) =>
    trainingWeekdays.includes(weekday)
      ? { weekday, label: `${name} ${weekday}`, kind: 'training', minutes: 45, exerciseIds: ['goblet-squat'] }
      : { weekday, label: 'Rest', kind: 'rest', minutes: 0, exerciseIds: [] },
  );
}

function on(...dates: string[]): LoggedSession[] {
  return dates.map((date, index) => ({ id: `${date}-${index}`, date, label: 'Session' }));
}

function calendar(patch: Partial<TrainingCalendar> = {}): TrainingCalendar {
  return { today: SATURDAY, plans: [{ acceptedOn: '2026-11-01', days: plan([0, 2, 4]) }], journeys: [], changes: [], plannedRuns: [], avoid: [], workouts: [], runs: [], live: null, ...patch };
}

describe('calendar dates', () => {
  it('starts every week on Monday', () => {
    expect(weekdayOf('2026-12-14')).toBe(0);
    expect(weekdayOf('2026-12-20')).toBe(6);
    expect(weekOf('2026-12-20')).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
    expect(weekOf('2026-12-14')[0]).toBe('2026-12-14');
  });

  it('crosses months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addMonths('2026-12-31', 1)).toBe('2027-01-01');
    expect(addMonths('2026-01-31', -1)).toBe('2025-12-01');
  });

  it('fills a month with whole weeks', () => {
    const december = monthWeeks(SATURDAY);
    expect(december).toHaveLength(5);
    expect(december[0]![0]).toBe('2026-11-30');
    expect(december.at(-1)!.at(-1)).toBe('2027-01-03');
    // February 2027 starts on a Monday and has exactly four weeks.
    expect(monthWeeks('2027-02-10')).toHaveLength(4);
    // August 2026 starts on a Saturday and ends on a Monday.
    expect(monthWeeks('2026-08-10')).toHaveLength(6);
  });
});

describe('what is planned on a date', () => {
  it('follows the active plan from today on', () => {
    const changed = calendar({
      plans: [
        { acceptedOn: '2026-11-01', days: plan([0, 2, 4], 'Old') },
        { acceptedOn: SATURDAY, days: plan([0, 5], 'New') },
      ],
    });
    expect(scheduledDay(changed, SATURDAY)?.label).toBe('New 5');
    expect(scheduledDay(changed, '2026-12-21')?.label).toBe('New 0');
    expect(scheduledDay(changed, '2026-12-23')?.kind).toBe('rest');
  });

  it('keeps the plan a past day had at the time', () => {
    const changed = calendar({
      plans: [
        { acceptedOn: '2026-11-01', days: plan([0, 2, 4], 'Old') },
        { acceptedOn: '2026-12-17', days: plan([1, 3], 'New') },
      ],
    });
    expect(scheduledDay(changed, '2026-12-16')?.label).toBe('Old 2');
    expect(scheduledDay(changed, '2026-12-18')?.kind).toBe('rest');
  });

  it('has nothing before the first plan, and nothing without one', () => {
    expect(scheduledDay(calendar(), '2026-10-30')).toBeNull();
    expect(scheduledDay(calendar({ plans: [] }), SATURDAY)).toBeNull();
    expect(trainingStatus(calendar({ plans: [] }), SATURDAY)).toBe('none');
  });
});

describe('done, missed or planned', () => {
  it('reads each kind of day', () => {
    const week = calendar({ workouts: on('2026-12-14'), live: on(SATURDAY)[0] });
    expect(trainingStatus(week, '2026-12-14')).toBe('done');
    expect(trainingStatus(week, '2026-12-15')).toBe('rest');
    expect(trainingStatus(week, '2026-12-16')).toBe('missed');
    expect(trainingStatus(week, SATURDAY)).toBe('live');
    expect(trainingStatus(week, '2026-12-21')).toBe('planned');
  });

  it('keeps a workout that was left open within reach today', () => {
    const overnight = calendar({ live: on('2026-12-18')[0] });
    const days = ['2026-12-17', '2026-12-18', SATURDAY, '2026-12-20'];
    expect(days.map((date) => trainingStatus(overnight, date))).toEqual(['rest', 'live', 'live', 'rest']);
  });

  it('never calls today missed', () => {
    expect(trainingStatus(calendar({ today: '2026-12-18' }), '2026-12-18')).toBe('planned');
  });

  it('does not let a run tick off a planned workout', () => {
    expect(trainingStatus(calendar({ runs: on('2026-12-16') }), '2026-12-16')).toBe('missed');
  });

  it('does not count the day a plan was accepted as missed', () => {
    const joined = { plans: [{ acceptedOn: '2026-12-16', days: plan([0, 2, 4]) }] };
    expect(trainingStatus(calendar(joined), '2026-12-14')).toBe('none');
    expect(trainingStatus(calendar(joined), '2026-12-16')).toBe('none');
    expect(trainingStatus(calendar({ ...joined, workouts: on('2026-12-16') }), '2026-12-16')).toBe('done');
    expect(trainingStatus(calendar(joined), '2026-12-18')).toBe('missed');
  });

  it('only calls a changed day missed when both plans asked for training', () => {
    const swap = (before: number[], after: number[]) =>
      calendar({ plans: [{ acceptedOn: '2026-11-01', days: plan(before) }, { acceptedOn: '2026-12-16', days: plan(after) }] });
    expect(trainingStatus(swap([2], [3]), '2026-12-16')).toBe('rest');
    expect(trainingStatus(swap([3], [2]), '2026-12-16')).toBe('none');
    expect(trainingStatus(swap([2], [2]), '2026-12-16')).toBe('missed');
  });
});

describe('the week in numbers', () => {
  it('counts workouts against the plan and runs beside them', () => {
    const busy = calendar({
      workouts: on('2026-12-14', '2026-12-17', '2026-12-17', '2026-12-07'),
      runs: on('2026-12-16', '2026-12-20', '2026-12-21'),
    });
    expect(trainingTally(busy, weekOf(SATURDAY))).toEqual({ planned: 3, workouts: 3, runs: 2 });
  });

  it('plans only the days that were left when the plan was accepted', () => {
    const joined = { plans: [{ acceptedOn: '2026-12-16', days: plan([0, 2, 4]) }] };
    expect(trainingTally(calendar(joined), weekOf(SATURDAY)).planned).toBe(1);
    expect(trainingTally(calendar({ ...joined, workouts: on('2026-12-16') }), weekOf(SATURDAY))).toEqual({ planned: 2, workouts: 1, runs: 0 });
    expect(trainingTally(calendar(joined), weekOf('2026-12-21')).planned).toBe(3);
  });

  it('finds the next workout still to do', () => {
    expect(nextTrainingDay(calendar())?.date).toBe('2026-12-21');
    const today = '2026-12-21';
    expect(nextTrainingDay(calendar({ today }))?.date).toBe(today);
    expect(nextTrainingDay(calendar({ today, workouts: on(today) }))?.date).toBe('2026-12-23');
    const weekly = calendar({ today, workouts: on(today), plans: [{ acceptedOn: '2026-11-01', days: plan([0]) }] });
    expect(nextTrainingDay(weekly)?.date).toBe('2026-12-28');
    expect(nextTrainingDay(calendar({ plans: [] }))).toBeNull();
  });
});

describe('journeys on the plan', () => {
  const joined = (patch: Partial<TrainingCalendar['journeys'][number]> = {}) => [
    { journeyId: '90-days-hot', startedOn: '2026-12-14', endedOn: null, currentWeek: 1, ...patch },
  ];

  it('fills training days and leaves rest days alone', () => {
    const onJourney = calendar({ journeys: joined() });
    for (const date of weekOf('2026-12-21')) {
      const day = scheduledDay(onJourney, date)!;
      expect(day.kind).toBe(scheduledDay(calendar(), date)!.kind);
      expect(!!day.journey).toBe(day.kind === 'training');
    }
    const monday = scheduledDay(onJourney, '2026-12-21')!;
    expect(monday.journey).toMatchObject({ id: '90-days-hot', week: 2 });
    expect(monday.label).toBe(programById(monday.journey!.programId)!.title);
  });

  it('reaches every session of every phase, for every journey and plan size', () => {
    for (const journey of JOURNEYS) {
      for (const daysPerWeek of [2, 3, 4, 5, 6]) {
        const days = buildWeeklyPlan({ goal: 'fitness', daysPerWeek, equipment: ['dumbbells', 'bodyweight'], experience: 'beginner', sessionMinutes: 45, limitationTags: [] }).days;
        const run = calendar({ today: '2026-01-07', plans: [{ acceptedOn: '2026-01-01', days }], journeys: [{ journeyId: journey.id, startedOn: '2026-01-07', endedOn: null, currentWeek: 1 }] });
        for (const phase of journey.phases) {
          const seen = new Set<string>();
          let trainingDays = 0;
          for (let offset = (phase.weekStart - 1) * 7; offset < phase.weekEnd * 7; offset += 1) {
            const day = scheduledDay(run, addDays('2026-01-07', offset))!;
            if (day.kind === 'rest') continue;
            trainingDays += 1;
            expect(day.journey, `${journey.id} ${phase.name} day ${offset}`).not.toBeNull();
            expect(phase.sessionProgramIds).toContain(day.journey!.programId);
            seen.add(day.journey!.programId);
          }
          expect(seen.size, `${journey.id} ${phase.name} at ${daysPerWeek} days`).toBe(Math.min(trainingDays, new Set(phase.sessionProgramIds).size));
        }
      }
    }
  });

  it('hands back to the plan when the journey ends', () => {
    const journey = journeyById('90-days-hot')!;
    const onJourney = calendar({ journeys: joined() });
    const lastMonday = addDays('2026-12-14', (journey.durationWeeks - 1) * 7);
    expect(scheduledDay(onJourney, lastMonday)?.journey?.week).toBe(journey.durationWeeks);
    expect(scheduledDay(onJourney, addDays(lastMonday, 7))).toMatchObject({ label: 'Strength 0', journey: null });
  });

  it('keeps a left journey on the days it covered, and off the rest', () => {
    const left = calendar({ today: '2026-12-20', journeys: joined({ startedOn: '2026-12-01', endedOn: '2026-12-16' }) });
    expect(scheduledDay(left, '2026-11-30')?.journey).toBeNull();
    expect(scheduledDay(left, '2026-12-14')?.journey?.week).toBe(2);
    expect(scheduledDay(left, '2026-12-16')?.journey).toBeNull();
    expect(scheduledDay(left, '2026-12-21')?.journey).toBeNull();
  });

  it('follows a week the member finished early', () => {
    const ahead = calendar({ journeys: joined({ currentWeek: 3 }) });
    expect(scheduledDay(ahead, '2026-12-21')?.journey?.week).toBe(3);
    expect(scheduledDay(ahead, '2027-01-04')?.journey?.week).toBe(4);
    // A past day keeps the week it was.
    expect(scheduledDay(ahead, '2026-12-16')?.journey?.week).toBe(1);
  });

  it('leaves out sessions with movements the member asked to avoid', () => {
    const tags = [...new Set(JOURNEYS.flatMap((journey) => journey.phases.flatMap((phase) => phase.sessionProgramIds))
      .flatMap((id) => programById(id)!.exerciseIds)
      .flatMap((id) => exerciseById(id)!.contraindicationTags))];
    expect(tags.length).toBeGreaterThan(0);
    for (const tag of tags) {
      for (const journey of JOURNEYS) {
        const careful = calendar({ avoid: [tag], journeys: joined({ journeyId: journey.id }) });
        for (let offset = 0; offset < journey.durationWeeks * 7; offset += 1) {
          const day = scheduledDay(careful, addDays('2026-12-21', offset))!;
          if (!day.journey) continue;
          expect(day.exerciseIds.some((id) => exerciseById(id)!.contraindicationTags.includes(tag)), `${journey.id} ${tag}`).toBe(false);
        }
      }
    }
    // With everything off the table, the plan's own workout is what is left.
    const nothingFits = scheduledDay(calendar({ avoid: tags, journeys: joined() }), '2026-12-21');
    expect(nothingFits?.kind).toBe('training');
  });
});

describe('changing one date', () => {
  const MONDAY = '2026-12-21';
  const TUESDAY = '2026-12-22';
  const WEDNESDAY = '2026-12-23';
  const apply = (from: string, to: string, base = calendar()) => ({ ...base, changes: moveWorkout(base, from, to) });

  it('moves a workout to a free day', () => {
    const moved = apply(MONDAY, TUESDAY);
    expect(trainingStatus(moved, MONDAY)).toBe('rest');
    expect(scheduledDay(moved, TUESDAY)).toMatchObject({ label: 'Strength 0', kind: 'training', weekday: 1, kcal: 360, changed: true });
    expect(nextTrainingDay(moved)?.date).toBe(TUESDAY);
    expect(trainingTally(moved, weekOf(MONDAY)).planned).toBe(3);
    // The week after keeps the weekly plan.
    expect(trainingStatus(moved, '2026-12-28')).toBe('planned');
  });

  it('trades places with a day that already has a workout', () => {
    const moved = apply(MONDAY, WEDNESDAY);
    expect(scheduledDay(moved, MONDAY)?.label).toBe('Strength 2');
    expect(scheduledDay(moved, WEDNESDAY)?.label).toBe('Strength 0');
  });

  it('brings a missed workout back, but only onto a free day', () => {
    const missed = '2026-12-18';
    expect(trainingStatus(calendar(), missed)).toBe('missed');
    const moved = apply(missed, SATURDAY);
    expect(trainingStatus(moved, missed)).toBe('rest');
    expect(trainingStatus(moved, SATURDAY)).toBe('planned');
    expect(canMoveWorkout(calendar(), missed, MONDAY)).toBe(false);
  });

  it('refuses the past, the same day and a day that is done', () => {
    expect(canMoveWorkout(calendar(), MONDAY, '2026-12-17')).toBe(false);
    expect(canMoveWorkout(calendar(), MONDAY, MONDAY)).toBe(false);
    expect(canMoveWorkout(calendar({ workouts: on(SATURDAY) }), MONDAY, SATURDAY)).toBe(false);
    expect(moveWorkout(calendar(), TUESDAY, MONDAY)).toEqual([]);
  });

  it('keeps a skipped day off and counts an added workout that passed as missed', () => {
    const skipped = calendar({ changes: [{ date: MONDAY, workout: null }, { date: '2026-12-17', workout: { label: 'Extra', minutes: 30, exerciseIds: [], kcal: 200, journey: null } }] });
    expect(trainingStatus(skipped, MONDAY)).toBe('rest');
    expect(trainingTally(skipped, weekOf(MONDAY)).planned).toBe(2);
    expect(trainingStatus(skipped, '2026-12-17')).toBe('missed');
  });

  it('carries a journey session to its new day', () => {
    const base = calendar({ journeys: [{ journeyId: '90-days-hot', startedOn: '2026-12-14', endedOn: null, currentWeek: 1 }] });
    const moved = apply(MONDAY, TUESDAY, base);
    expect(scheduledDay(moved, TUESDAY)).toMatchObject({ label: scheduledDay(base, MONDAY)!.label, journey: scheduledDay(base, MONDAY)!.journey });
  });

  it('ticks off a planned run once one is logged', () => {
    const planned = calendar({ plannedRuns: [{ date: SATURDAY, km: 5 }] });
    expect(plannedRunOn(planned, SATURDAY)?.km).toBe(5);
    expect(plannedRunOn({ ...planned, runs: on(SATURDAY) }, SATURDAY)).toBeNull();
  });

  it('plans one run a day, never in the past', () => {
    const planned = calendar({ plannedRuns: [{ date: MONDAY, km: 5 }], runs: on(SATURDAY) });
    expect(canPlanRun(planned, MONDAY)).toBe(false);
    expect(canPlanRun(planned, SATURDAY)).toBe(false);
    expect(canPlanRun(planned, '2026-12-18')).toBe(false);
    expect(canPlanRun(planned, TUESDAY)).toBe(true);
  });

  it('names what is still to do', () => {
    const planned = calendar({ plannedRuns: [{ date: MONDAY, km: 5 }, { date: TUESDAY, km: 3 }] });
    expect(trainingToDo(planned, MONDAY)).toBe('Strength 0 + 5 km run');
    expect(trainingToDo(planned, TUESDAY)).toBe('3 km run');
    expect(trainingToDo(planned, SATURDAY)).toBeNull();
    expect(trainingToDo({ ...planned, today: MONDAY, workouts: on(MONDAY), runs: on(MONDAY) }, MONDAY)).toBeNull();
  });

  it('offers workouts without the movements a member avoids', () => {
    const tag = exerciseById('goblet-squat')!.contraindicationTags[0]!;
    expect(workoutChoices(calendar()).planned.map((workout) => workout.label)).toEqual(['Strength 0', 'Strength 2', 'Strength 4']);
    const programs = workoutChoices(calendar({ avoid: [tag] })).programs;
    expect(programs.length).toBeGreaterThan(0);
    expect(programs.length).toBeLessThan(workoutChoices(calendar()).programs.length);
    expect(programs.some((program) => program.exerciseIds.includes('goblet-squat'))).toBe(false);
  });

  it('feeds the day that trains', () => {
    const trainingPlan = buildWeeklyPlan({ goal: 'strength', daysPerWeek: 3, equipment: ['dumbbells'], experience: 'beginner', sessionMinutes: 45, limitationTags: [] });
    const diet = buildWeeklyDietPlan({ allergens: [], goal: 'strength', targetKcal: 2200, proteinG: 140, trainingPlan });
    const rest = trainingPlan.days.find((day) => day.kind === 'rest')!;
    const date = weekOf(MONDAY)[rest.weekday]!;
    const weekly = dietDayForWeekday(diet, rest.weekday)!;
    const trained = dietDayOn(diet, date, 'training')!;
    expect(trained.nutrients.kcal / weekly.nutrients.kcal).toBeCloseTo(1.06, 1);
    expect(trained.slots.map((slot) => slot.recipeId)).toEqual(weekly.slots.map((slot) => slot.recipeId));
    expect(dietDayOn(diet, date, 'rest')!.slots).toEqual(weekly.slots);
  });
});
