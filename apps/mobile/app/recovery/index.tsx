import { readinessFromCheckIn } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { latestCheckIn, type CheckInRow } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { SceneBanner } from '@/src/ui/media';
import { restStill } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

export default function Recovery() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const [checkIn, setCheckIn] = useState<CheckInRow | null>(null);
  useFocusEffect(useCallback(() => { if (db && account) latestCheckIn(db, account.id).then(setCheckIn); }, [db, account]));
  const readiness = readinessFromCheckIn(checkIn ? { energy: checkIn.energy, soreness: checkIn.soreness, stress: checkIn.stress } : null);
  return (
    <Screen footer={<Button label="Check in" onPress={() => router.push('/recovery/check-in')} />}>
      <StackHeader title="Recovery" />
      <SceneBanner
        source={restStill(profile?.sex)}
        height={220}
        focusY={0.22}
        overlay="rgba(0,0,0,0.28)"
        eyebrow="Recover"
        title="Sleep and check-in"
        body="Not a medical score — just how you feel."
      />
      <Title subtitle="Use this before you push intensity.">How ready are you?</Title>
      <Card>
        <Text style={{ color: theme.ink, fontSize: 22, fontWeight: '700' }}>{readiness.label}</Text>
        <Text style={{ color: theme.muted, marginTop: 8 }}>{readiness.note}</Text>
      </Card>
    </Screen>
  );
}
