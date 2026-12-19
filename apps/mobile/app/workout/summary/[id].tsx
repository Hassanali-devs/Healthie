import { displayWeight, sessionVolumeKg } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { AchievementBadge } from '@/src/brand';
import { getSession, type SessionRecord } from '@/src/data/db';
import {
  consumeCelebrations,
  UnlockCelebration,
  type UnlockResult,
} from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function Summary() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, profile } = useApp();
  const unit = (profile?.weightUnit ?? (profile?.unitSystem === 'imperial' ? 'lb' : 'kg')) === 'lb' ? 'imperial' : 'metric';
  const [session, setSession] = useState<SessionRecord | null>(null);
  const [unlocks, setUnlocks] = useState<UnlockResult[]>([]);
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    if (!db || !id) return;
    getSession(db, String(id)).then(setSession);
  }, [db, id]);

  useEffect(() => {
    if (!db || !account) return;
    consumeCelebrations(db, account.id).then((rows) => {
      if (rows.length === 0) return;
      setUnlocks(rows);
      setShowCelebration(true);
    });
  }, [db, account]);

  const sets =
    session?.exercises.flatMap((exercise) =>
      exercise.sets
        .filter((set) => set.completedAt)
        .map((set) => ({ weightKg: set.weightKg ?? 0, reps: set.reps ?? 0, isWarmup: false })),
    ) ?? [];
  const volume = sessionVolumeKg(sets);

  return (
    <Screen footer={<Button label="Done" onPress={() => router.replace('/(tabs)/today')} />}>
      <Title>Workout saved</Title>
      <Card>
        <Text style={{ color: theme.ink, fontSize: 24, fontWeight: '900', fontStyle: 'italic' }}>{session?.label}</Text>
        <Text style={{ color: theme.muted, marginTop: 8 }}>
          {sets.length} completed sets · {displayWeight(volume, unit)} {unit === 'imperial' ? 'lb' : 'kg'} volume
        </Text>
      </Card>

      {unlocks.length > 0 ? (
        <Card index={1}>
          <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 }}>NEW BADGES</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 }}>
            {unlocks.map((unlock) => (
              <AchievementBadge key={unlock.id} id={unlock.id} unlocked title={unlock.title} size="compact" />
            ))}
          </View>
          <Button label="See all achievements" variant="soft" onPress={() => router.push('/achievements')} />
        </Card>
      ) : null}

      <Button label="View history" variant="soft" onPress={() => router.push('/workout/history')} />

      <UnlockCelebration
        unlocks={unlocks}
        visible={showCelebration}
        onDismiss={() => setShowCelebration(false)}
      />
    </Screen>
  );
}
