import { exerciseById, scheduledDay, weekOf } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { getActiveSession, startSession } from '@/src/data/db';
import { formatDayMonth, todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { useTraining } from '@/src/state/training';
import { HeroCard } from '@/src/ui/HeroCard';
import { Button, Screen, Section, StackHeader, Title } from '@/src/ui/kit';
import { StaggerItem } from '@/src/ui/motion';
import { sessionStill } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';
import { ExercisePreviewCard, openSession } from '@/src/ui/workout';

export default function WorkoutDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, profile } = useApp();
  const calendar = useTraining((state) => state.calendar);
  const today = todayISO();
  // Links name the date. A widget that has not refreshed yet still names the weekday, as `plan-0` for Monday.
  const date = id?.startsWith('plan-') ? weekOf(today)[Number(id.slice(5))] : id;
  const day = calendar && date ? scheduledDay(calendar, date) : null;

  async function start(localDate = today) {
    if (!db || !account || !day || day.kind !== 'training') return;
    const active = await getActiveSession(db, account.id);
    const session = active ?? (await startSession(db, account.id, day.label, day.exerciseIds, localDate));
    openSession(session.id);
  }

  if (!day) {
    return (
      <Screen>
        <StackHeader title="Workout" />
        <Title>That session is not on the current plan.</Title>
      </Screen>
    );
  }

  const training = day.kind === 'training';
  const count = day.exerciseIds.length;

  return (
    <Screen
      footer={
        !training ? undefined : calendar?.live ? (
          // Only one workout can be open at a time.
          <Button label={`Resume ${calendar.live.label}`} onPress={() => start()} />
        ) : day.date < today ? (
          <>
            <Button label={`Log for ${formatDayMonth(day.date)}`} onPress={() => start(day.date)} />
            <Button label="Do it today" variant="soft" onPress={() => start()} />
          </>
        ) : (
          <Button label={date === today ? 'Start session' : 'Start now'} onPress={() => start()} />
        )
      }
    >
      <StackHeader title={day.label} />

      <StaggerItem index={0}>
        <HeroCard
          title={day.label}
          subtitle={
            day.kind === 'rest'
              ? 'Rest day. You can still train from the library.'
              : day.journey
                ? `${day.journey.title} · week ${day.journey.week}`
                : `${day.minutes} min · confirm sets as you go`
          }
          minutes={day.kind === 'rest' ? 0 : day.minutes}
          level={training ? `${count} exercises` : 'Recovery'}
          image={sessionStill(day.label, day.exerciseIds, profile?.sex)}
        />
      </StaggerItem>

      {training ? (
        <>
          <Section title="Exercises" />
          {day.exerciseIds.map((exerciseId, index) => {
            const exercise = exerciseById(exerciseId);
            if (!exercise) {
              return (
                <StaggerItem key={exerciseId} index={1 + index}>
                  <Text style={{ color: theme.muted, marginBottom: 12 }}>{exerciseId}</Text>
                </StaggerItem>
              );
            }
            return (
              <ExercisePreviewCard
                key={exerciseId}
                exercise={exercise}
                index={1 + index}
                sex={profile?.sex}
                onPress={() => router.push(`/exercise/${exerciseId}`)}
              />
            );
          })}
        </>
      ) : (
        <Text style={{ color: '#8A8A8A', lineHeight: 20 }}>
          No programmed lifts today. Browse the library if you still want to move.
        </Text>
      )}
    </Screen>
  );
}
