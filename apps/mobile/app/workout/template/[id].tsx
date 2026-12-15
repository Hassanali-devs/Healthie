import { exerciseById } from '@formiq/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { getActiveSession, startSession } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function WorkoutDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, plan } = useApp();
  const weekday = id?.startsWith('plan-') ? Number(id.slice(5)) : -1;
  const day = plan?.plan.days[weekday];

  async function start() {
    if (!db || !account || !day || day.kind !== 'training') return;
    const active = await getActiveSession(db, account.id);
    const session = active ?? (await startSession(db, account.id, day.label, day.exerciseIds, todayISO()));
    router.push(`/workout/active/${session.id}`);
  }

  if (!day) {
    return (
      <Screen>
        <StackHeader title="Workout" />
        <Title>That session is not on the current plan.</Title>
      </Screen>
    );
  }

  return (
    <Screen footer={day.kind === 'training' ? <Button label="Start session" onPress={start} /> : undefined}>
      <StackHeader title={day.label} />
      <Title subtitle={day.kind === 'rest' ? 'Rest day. You can still train from the library.' : `${day.minutes} min · confirm sets as you go`}>{day.label}</Title>
      {day.exerciseIds.map((exerciseId) => {
        const exercise = exerciseById(exerciseId);
        return (
          <Card key={exerciseId}>
            <Text style={{ color: theme.ink, fontWeight: '700' }}>{exercise?.name ?? exerciseId}</Text>
            <Text style={{ color: theme.muted, marginTop: 4 }}>{exercise ? `${exercise.sets} sets · ${exercise.repLow}–${exercise.repHigh} ${exercise.measure}` : ''}</Text>
            <Text style={{ color: theme.primary, marginTop: 8 }} onPress={() => router.push(`/exercise/${exerciseId}`)}>Instructions</Text>
          </Card>
        );
      })}
    </Screen>
  );
}
