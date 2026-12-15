import { sessionVolumeKg } from '@formiq/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { getSession, type SessionRecord } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Button, Card, Note, Screen, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function Summary() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db } = useApp();
  const [session, setSession] = useState<SessionRecord | null>(null);
  useEffect(() => {
    if (!db || !id) return;
    getSession(db, String(id)).then(setSession);
  }, [db, id]);
  const sets = session?.exercises.flatMap((exercise) => exercise.sets.filter((set) => set.completedAt).map((set) => ({ weightKg: set.weightKg ?? 0, reps: set.reps ?? 0, isWarmup: false }))) ?? [];
  const volume = sessionVolumeKg(sets);
  return (
    <Screen footer={<Button label="Done" onPress={() => router.replace('/(tabs)/today')} />}>
      <Title subtitle="Saved on this device. Health write-back is not available in this build.">Workout saved</Title>
      <Card>
        <Text style={{ color: theme.ink, fontSize: 24, fontWeight: '700' }}>{session?.label}</Text>
        <Text style={{ color: theme.muted, marginTop: 8 }}>{sets.length} completed sets · {volume} kg volume</Text>
        <Text style={{ color: theme.muted }}>Volume ignores warm-ups. This session has no separate warm-up flag yet, so every completed loaded set is counted.</Text>
      </Card>
      <Note title="Not sent to Apple Health or Health Connect" body="There is no native write-back module in this build. The session is not lost if that export is unavailable." />
      <Button label="View history" variant="soft" onPress={() => router.push('/workout/history')} />
    </Screen>
  );
}
