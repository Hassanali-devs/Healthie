import { exerciseById } from './catalog';
import { journeyById, journeyWeekOn, phaseForWeek } from './journeys';
import { PROGRAMS, programById, type WorkoutProgram } from './programs';
import type { PlanDay } from './training';
import { addDays, daysBetween, weekdayOf, weekOf } from './units';

/**
 * One answer to "what is planned on this date, and was it done?" for every screen, the coach and the widget.
 * The weekly plan decides which days are training days. An active journey decides what you do on them.
 * A change the member made to one date comes before both.
 * Dates are local calendar days (YYYY-MM-DD).
 */

export type PlanVersion = { acceptedOn: string; days: PlanDay[] };

export type JourneyRun = {
  journeyId: string;
  startedOn: string;
  /** The day it was left or finished. Null while it is active. */
  endedOn: string | null;
  /** Can be ahead of the calendar, because members may mark a week complete early. */
  currentWeek: number;
};

export type LoggedSession = { id: string; date: string; label: string };

export type PlannedWorkout = Pick<ScheduledDay, 'label' | 'minutes' | 'exerciseIds' | 'kcal' | 'journey'>;

/** What the member put on one date instead of the weekly plan. Null is a day off. */
export type DayChange = { date: string; workout: PlannedWorkout | null };

export type PlannedRun = {
  date: string;
  km: number;
  /** The guided run the coach planned, by id. Null for a plain distance. */
  runType?: string | null;
  /** Its name, such as "Easy Run". */
  label?: string | null;
};

export type TrainingCalendar = {
  today: string;
  /** Every accepted weekly plan, oldest first. The last one is the active plan. */
  plans: PlanVersion[];
  journeys: JourneyRun[];
  /** At most one per date. */
  changes: DayChange[];
  plannedRuns: PlannedRun[];
  /** Movement tags the member asked to avoid. */
  avoid: string[];
  /** Finished workouts, newest first. */
  workouts: LoggedSession[];
  /** Finished runs, newest first. */
  runs: LoggedSession[];
  /** A workout that is still open. */
  live: LoggedSession | null;
};

export type ScheduledDay = PlanDay & {
  date: string;
  /** Rough estimate for display, not a measured value. */
  kcal: number;
  /** The journey session that stands in for the plan's own workout. */
  journey: { id: string; title: string; week: number; programId: string } | null;
  /** The member changed this date by hand. */
  changed: boolean;
};

export type TrainingStatus = 'done' | 'live' | 'missed' | 'planned' | 'rest' | 'none';

export type TrainingTally = { planned: number; workouts: number; runs: number };

/** Today and later follow the active version. A past day keeps the version it had at the time. */
export function versionOn<T extends { acceptedOn: string }>(versions: T[], date: string, today: string): T | undefined {
  return (date >= today ? versions : versions.filter((version) => version.acceptedOn <= date)).at(-1);
}

function dayOf(plan: PlanVersion | undefined, date: string): PlanDay | undefined {
  const weekday = weekdayOf(date);
  return plan?.days.find((day) => day.weekday === weekday);
}

const planKcal = (minutes: number) => Math.round(minutes * 8);

function usesAvoidedMovement(program: WorkoutProgram, avoid: string[]): boolean {
  return program.exerciseIds.some((id) => exerciseById(id)?.contraindicationTags.some((tag) => avoid.includes(tag)));
}

/** Training days from `from` up to (not including) `to` when the weekly pattern repeats. */
function trainingDaysBetween(weekdays: number[], from: string, to: string): number {
  const weeks = daysBetween(weekOf(from)[0]!, weekOf(to)[0]!) / 7;
  const earlierInWeek = (date: string) => weekdays.filter((weekday) => weekday < weekdayOf(date)).length;
  return weeks * weekdays.length + earlierInWeek(to) - earlierInWeek(from);
}

function journeySession(calendar: TrainingCalendar, date: string, planDays: PlanDay[]) {
  const run = calendar.journeys
    .filter((item) => item.startedOn <= date && (item.endedOn === null || date < item.endedOn))
    .at(-1);
  const journey = run ? journeyById(run.journeyId) : undefined;
  if (!run || !journey) return null;

  // Past the last week there is no phase, so the day goes back to the plan's own workout.
  const calendarWeek = journeyWeekOn(run.startedOn, date);
  const week = date < calendar.today ? calendarWeek : Math.max(calendarWeek, Math.min(run.currentWeek, journey.durationWeeks));
  const programs = (phaseForWeek(journey, week)?.sessionProgramIds ?? [])
    .map(programById)
    .filter((program): program is WorkoutProgram => !!program?.exerciseIds.length && !usesAvoidedMovement(program, calendar.avoid));
  if (programs.length === 0) return null;

  const trainingWeekdays = planDays.filter((day) => day.kind === 'training').map((day) => day.weekday);
  const program = programs[trainingDaysBetween(trainingWeekdays, run.startedOn, date) % programs.length]!;
  return { journey, week, program };
}

/** The plan for one date. Null when no weekly plan covers it. */
export function scheduledDay(calendar: TrainingCalendar, date: string): ScheduledDay | null {
  const change = calendar.changes.find((item) => item.date === date);
  if (change) {
    const base = { date, weekday: weekdayOf(date), changed: true };
    return change.workout
      ? { ...change.workout, ...base, kind: 'training' }
      : { ...base, label: 'Rest', kind: 'rest', minutes: 0, exerciseIds: [], kcal: 0, journey: null };
  }
  const plan = versionOn(calendar.plans, date, calendar.today);
  const day = dayOf(plan, date);
  if (!plan || !day) return null;
  const session = day.kind === 'training' ? journeySession(calendar, date, plan.days) : null;
  if (!session) return { ...day, date, kcal: planKcal(day.minutes), journey: null, changed: false };
  const { journey, week, program } = session;
  return {
    date,
    weekday: day.weekday,
    kind: 'training',
    label: program.title,
    minutes: program.minutes,
    exerciseIds: program.exerciseIds,
    kcal: program.estimatedKcal,
    journey: { id: journey.id, title: journey.title, week, programId: program.id },
    changed: false,
  };
}

function plannedWorkout({ label, minutes, exerciseIds, kcal, journey }: ScheduledDay): PlannedWorkout {
  return { label, minutes, exerciseIds, kcal, journey };
}

/**
 * Whether the workout planned on `from` can go to `to`. Two coming workouts trade places.
 * A missed one only fits on a free day, because nothing can move back into the past.
 */
export function canMoveWorkout(calendar: TrainingCalendar, from: string, to: string): boolean {
  if (to < calendar.today || to === from) return false;
  const status = trainingStatus(calendar, to);
  return status === 'rest' || status === 'none' || (status === 'planned' && from >= calendar.today);
}

/** The two changed dates after a move. Empty when the move is not possible. */
export function moveWorkout(calendar: TrainingCalendar, from: string, to: string): DayChange[] {
  const moving = scheduledDay(calendar, from);
  const replaced = scheduledDay(calendar, to);
  if (moving?.kind !== 'training' || !canMoveWorkout(calendar, from, to)) return [];
  return [
    { date: from, workout: replaced?.kind === 'training' ? plannedWorkout(replaced) : null },
    { date: to, workout: plannedWorkout(moving) },
  ];
}

/** What is planned to run on a date. Once there is a run in the log, the plan for it is done. */
export function plannedRunOn(calendar: TrainingCalendar, date: string): PlannedRun | null {
  if (calendar.runs.some((run) => run.date === date)) return null;
  return calendar.plannedRuns.find((run) => run.date === date) ?? null;
}

/** Whether a planned run can go to this date: not into the past, and not onto a day that already has a run. */
export function canPlanRun(calendar: TrainingCalendar, date: string): boolean {
  return date >= calendar.today && ![...calendar.runs, ...calendar.plannedRuns].some((run) => run.date === date);
}

export function runLabel({ km, label }: Pick<PlannedRun, 'km' | 'label'>): string {
  return label ? `${label}, ${km} km` : `${km} km run`;
}

/** What is still to do on a date, such as "Push + 5 km run". Null when nothing is left. */
export function trainingToDo(calendar: TrainingCalendar, date: string): string | null {
  const day = trainingStatus(calendar, date) === 'planned' ? scheduledDay(calendar, date) : null;
  const run = plannedRunOn(calendar, date);
  return [day?.label, run && runLabel(run)].filter(Boolean).join(' + ') || null;
}

/** The workouts a member can put on a date: the ones in their weekly plan, then every program that suits them. */
export function workoutChoices({ plans, avoid }: TrainingCalendar): { planned: PlannedWorkout[]; programs: WorkoutProgram[] } {
  const days = (plans.at(-1)?.days ?? []).filter((day) => day.kind === 'training');
  return {
    planned: days
      .filter((day, index) => days.findIndex((other) => other.label === day.label) === index)
      .map(({ label, minutes, exerciseIds }) => ({ label, minutes, exerciseIds, kcal: planKcal(minutes), journey: null })),
    programs: PROGRAMS.filter((program) => program.exerciseIds.length > 0 && !usesAvoidedMovement(program, avoid)),
  };
}

export function programWorkout({ title, minutes, exerciseIds, estimatedKcal }: WorkoutProgram): PlannedWorkout {
  return { label: title, minutes, exerciseIds, kcal: estimatedKcal, journey: null };
}

/** The open workout, when this is the day it began or today. Only one can be open, so it is always today's to finish. */
export function liveOn({ live, today }: TrainingCalendar, date: string): LoggedSession | null {
  return date === live?.date || date === today ? live : null;
}

/** A run never ticks off a planned workout. It is its own entry in the log. */
export function trainingStatus(calendar: TrainingCalendar, date: string): TrainingStatus {
  if (calendar.workouts.some((workout) => workout.date === date)) return 'done';
  if (liveOn(calendar, date)) return 'live';
  const day = scheduledDay(calendar, date);
  if (!day) return 'none';
  if (day.kind === 'rest') return 'rest';
  if (date >= calendar.today) return 'planned';
  if (day.changed) return 'missed';
  // Only a workout that was already planned when the day began can be missed.
  const atDayStart = dayOf(calendar.plans.filter((plan) => plan.acceptedOn < date).at(-1), date);
  return atDayStart?.kind === 'training' ? 'missed' : 'none';
}

/** The numbers for a week or a month, the same on every screen: workouts against the plan, with runs counted beside them. */
export function trainingTally(calendar: TrainingCalendar, dates: string[]): TrainingTally {
  return {
    planned: dates.filter((date) => scheduledDay(calendar, date)?.kind === 'training' && trainingStatus(calendar, date) !== 'none').length,
    workouts: calendar.workouts.filter((workout) => dates.includes(workout.date)).length,
    runs: calendar.runs.filter((run) => dates.includes(run.date)).length,
  };
}

/** Runs are named beside the workout count and never added to it. */
export function runCount(runs: number): string {
  return `${runs} run${runs === 1 ? '' : 's'}`;
}

/** The coach's sentence about them, ready to follow another one. */
export function runsLogged(runsThisWeek: number | undefined): string {
  return runsThisWeek ? ` ${runCount(runsThisWeek)} logged this week.` : '';
}

/** The next planned workout that is still to do, today included. */
export function nextTrainingDay(calendar: TrainingCalendar): ScheduledDay | null {
  // The plan repeats weekly. Two more weeks cover days the member took off.
  for (let offset = 0; offset <= 21; offset += 1) {
    const day = scheduledDay(calendar, addDays(calendar.today, offset));
    if (day?.kind === 'training' && trainingStatus(calendar, day.date) !== 'done') return day;
  }
  return null;
}
