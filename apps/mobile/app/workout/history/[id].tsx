import { displayWeight } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Text } from 'react-native';
import { discardSession, getSession, type SessionRecord } from '@/src/data/db';
import { formatLongDate } from '@/src/data/dates';
import { PressScale } from '@/src/ui/motion';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function SessionDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, profile } = useApp();
  const [session, setSession] = useState<SessionRecord | null>(null);
  useEffect(() => { if (db && id) getSession(db, String(id)).then(setSession); }, [db, id]);
  const unit = (profile?.weightUnit ?? (profile?.unitSystem === 'imperial' ? 'lb' : 'kg')) === 'lb' ? 'imperial' : 'metric';
  if (session?.status === 'discarded') return <Screen><StackHeader title="Session" /><Title>This session was deleted.</Title></Screen>;
  return (
    <Screen footer={session ? <Button label="Delete session" onPress={() => Alert.alert('Delete session?', 'It will be hidden from history.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { if (!db) return; await discardSession(db, session.id); router.back(); } }])} /> : undefined}>
      <StackHeader title="Session" />
      <Title subtitle={session ? formatLongDate(session.localDate) : undefined}>{session?.label ?? 'Loading'}</Title>
      {session?.exercises.map((exercise) => (
        <PressScale key={exercise.id} accessibilityRole="button" accessibilityHint="Opens the exercise" onPress={() => router.push(`/exercise/${exercise.exerciseId}`)}>
        <Card>
          <Text style={{ color: theme.ink, fontWeight: '700' }}>{exercise.name}</Text>
          {exercise.sets.filter((set) => set.completedAt).map((set) => <Text key={set.id} style={{ color: theme.muted }}>{set.setIndex}. {displayWeight(set.weightKg ?? 0, unit)} {unit === 'imperial' ? 'lb' : 'kg'} × {set.reps}</Text>)}
          {exercise.sets.some((set) => set.completedAt) ? null : <Text style={{ color: theme.muted }}>No sets logged</Text>}
        </Card>
        </PressScale>
      ))}
    </Screen>
  );
}
