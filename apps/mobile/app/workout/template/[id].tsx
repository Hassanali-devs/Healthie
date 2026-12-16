import { exerciseById } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { getActiveSession, startSession } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { HeroCard } from '@/src/ui/HeroCard';
import { Button, Screen, Section, StackHeader, Title } from '@/src/ui/kit';
import { StaggerItem } from '@/src/ui/motion';
import { sessionStill } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';
import { ExercisePreviewCard, openSession } from '@/src/ui/workout';

export default function WorkoutDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, plan, profile } = useApp();
  const weekday = id?.startsWith('plan-') ? Number(id.slice(5)) : -1;
  const day = plan?.plan.days[weekday];

  async function start() {
    if (!db || !account || !day || day.kind !== 'training') return;
    const active = await getActiveSession(db, account.id);
    const session = active ?? (await startSession(db, account.id, day.label, day.exerciseIds, todayISO()));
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
    <Screen footer={training ? <Button label="Start session" onPress={start} /> : undefined}>
      <StackHeader title={day.label} />

      <StaggerItem index={0}>
        <HeroCard
          title={day.label}
          subtitle={
            day.kind === 'rest'
              ? 'Rest day. You can still train from the library.'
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
