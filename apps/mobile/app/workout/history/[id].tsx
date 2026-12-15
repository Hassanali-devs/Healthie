import { displayWeight } from '@formiq/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Text } from 'react-native';
import { discardSession, getSession, type SessionRecord } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function SessionDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, profile } = useApp();
  const [session, setSession] = useState<SessionRecord | null>(null);
  useEffect(() => { if (db && id) getSession(db, String(id)).then(setSession); }, [db, id]);
  const unit = profile?.unitSystem ?? 'metric';
  if (session?.status === 'discarded') return <Screen><StackHeader title="Session" /><Title>This session was deleted.</Title></Screen>;
  return (
    <Screen footer={session ? <Button label="Delete session" onPress={() => Alert.alert('Delete session?', 'It will be hidden from history.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { if (!db) return; await discardSession(db, session.id); router.back(); } }])} /> : undefined}>
      <StackHeader title="Session" />
      <Title subtitle={session?.localDate}>{session?.label ?? 'Loading'}</Title>
      {session?.exercises.map((exercise) => (
        <Card key={exercise.id}>
          <Text style={{ color: theme.ink, fontWeight: '700' }}>{exercise.name}</Text>
          {exercise.sets.filter((set) => set.completedAt).map((set) => <Text key={set.id} style={{ color: theme.muted }}>{set.setIndex}. {displayWeight(set.weightKg ?? 0, unit)} × {set.reps}</Text>)}
        </Card>
      ))}
      <Text style={{ color: theme.muted }}>Health write-back was not attempted.</Text>
    </Screen>
  );
}
