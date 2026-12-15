import { readinessFromCheckIn } from '@formiq/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { latestCheckIn, type CheckInRow } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Button, Card, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { SceneBanner } from '@/src/ui/media';
import { photos } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

export default function Recovery() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [checkIn, setCheckIn] = useState<CheckInRow | null>(null);
  useFocusEffect(useCallback(() => { if (db && account) latestCheckIn(db, account.id).then(setCheckIn); }, [db, account]));
  const readiness = readinessFromCheckIn(checkIn ? { energy: checkIn.energy, soreness: checkIn.soreness, stress: checkIn.stress } : null);
  return (
    <Screen footer={<Button label="Check in" onPress={() => router.push('/recovery/check-in')} />}>
      <StackHeader title="Recovery" />
      <SceneBanner
        source={photos.night_rest}
        height={140}
        eyebrow="Recover"
        title="Sleep and check-in"
        body="Not a medical score — just how you feel."
      />
      <Title subtitle="Use this before you push intensity.">How ready are you?</Title>
      <Card>
        <Text style={{ color: theme.ink, fontSize: 22, fontWeight: '700' }}>{readiness.label}</Text>
        <Text style={{ color: theme.muted, marginTop: 8 }}>{readiness.note}</Text>
      </Card>
      <Note title="Sleep unavailable" body="No wearable sleep was imported. The gap is left blank." />
    </Screen>
  );
}
