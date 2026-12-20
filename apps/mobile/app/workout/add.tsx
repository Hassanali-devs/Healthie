import { programWorkout, scheduledDay, trainingStatus, workoutChoices, type PlannedWorkout } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { templateWorkout } from '@/src/data/calendar';
import { listTemplates, startSession, type WorkoutTemplate } from '@/src/data/db';
import { formatDayMonth, relativeDay, todayISO } from '@/src/data/dates';
import { setWorkout } from '@/src/data/planChanges';
import { useApp } from '@/src/state/app';
import { changePlan, useTraining } from '@/src/state/training';
import { RowProgramCard } from '@/src/ui/HeroCard';
import { Button, Note, Screen, Section, StackHeader, Title } from '@/src/ui/kit';
import { programStill, sessionStill } from '@/src/ui/photos';
import { openSession } from '@/src/ui/workout';

/** Pick a workout for one date. A coming day gets it planned, an earlier day gets it logged. */
export default function AddWorkout() {
  const { db, account, profile } = useApp();
  const calendar = useTraining((state) => state.calendar);
  const today = todayISO();
  const { date = today } = useLocalSearchParams<{ date?: string }>();
  const past = date < today;
  const [built, setBuilt] = useState<WorkoutTemplate[]>([]);
  useEffect(() => {
    if (db && account) void listTemplates(db, account.id).then((rows) => setBuilt(rows.filter((row) => row.items.length)));
  }, [db, account]);
  const choices = useMemo(() => calendar && workoutChoices(calendar), [calendar]);
  if (!calendar || !choices) return null;

  const replaced = !past && trainingStatus(calendar, date) === 'planned' ? scheduledDay(calendar, date) : null;
  const when = past ? formatDayMonth(date) : relativeDay(date, today);

  async function pick(workout: PlannedWorkout) {
    if (!db || !account) return;
    if (past) {
      const session = await startSession(db, account.id, workout.label, workout.exerciseIds, date);
      // Back from the logger leads to the plan, not to this list.
      router.replace(`/workout/active/${session.id}`);
      return;
    }
    await changePlan(db, account.id, profile, () => setWorkout(db, account.id, date, workout));
    router.dismissTo(`/(tabs)/train?date=${date}`);
  }

  const option = (key: string, workout: PlannedWorkout, image: ImageSourcePropType) => (
    <RowProgramCard key={key} image={image} title={workout.label} subtitle={`${workout.minutes} min · ${workout.exerciseIds.length} exercises`} onPress={() => void pick(workout)} />
  );
  const { live } = calendar;
  const planned = choices.planned.filter((workout) => workout.label !== replaced?.label);

  return (
    <Screen>
      <StackHeader title={past ? 'Log a workout' : replaced ? 'Swap workout' : 'Add workout'} />
      <Title subtitle={past ? 'Pick what you did, then enter your sets.' : replaced ? `In place of ${replaced.label}.` : 'Pick what you want to do.'}>{when}</Title>
      {past && live ? (
        <>
          <Note title="Finish your open workout first" body={`${live.label} is still in progress.`} />
          <Button label={`Resume ${live.label}`} onPress={() => openSession(live.id)} />
        </>
      ) : (
        <>
          {planned.length ? <Section title="From your plan" /> : null}
          {planned.map((workout) => option(workout.label, workout, sessionStill(workout.label, workout.exerciseIds, profile?.sex)))}
          {built.length ? <Section title="Your workouts" /> : null}
          {built.map((template) => {
            const workout = templateWorkout(template);
            return option(template.id, workout, sessionStill(workout.label, workout.exerciseIds, profile?.sex));
          })}
          <Section title="All workouts" />
          {choices.programs.map((program) => option(program.id, programWorkout(program), programStill(program, profile?.sex)))}
        </>
      )}
    </Screen>
  );
}
