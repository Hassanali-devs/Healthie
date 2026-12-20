import { displayWeight, exerciseById } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { personalRecords } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Button, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { exerciseStill } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

type Best = Awaited<ReturnType<typeof personalRecords>>[number];

export default function Records() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const [rows, setRows] = useState<Best[] | null>(null);
  useFocusEffect(useCallback(() => { if (db && account) personalRecords(db, account.id).then(setRows); }, [db, account]));
  const unit = (profile?.weightUnit ?? (profile?.unitSystem === 'imperial' ? 'lb' : 'kg')) === 'lb' ? 'imperial' : 'metric';
  return (
    <Screen>
      <StackHeader title="Records" />
      <Title subtitle="Your heaviest completed load at each rep count.">Personal records</Title>
      {rows?.length === 0 ? (
        <>
          <Text style={{ color: theme.muted, marginBottom: 8 }}>Log a set with weight and your first record shows up here.</Text>
          <Button label="Find a workout" onPress={() => router.navigate('/(tabs)/train')} />
        </>
      ) : null}
      {rows?.map((row, index) => {
        const exercise = exerciseById(row.exerciseId);
        return (
          <StaggerItem key={`${row.exerciseId}-${row.reps}`} index={index}>
            <PressScale
              accessibilityRole="button"
              accessibilityHint="Opens the exercise"
              onPress={() => router.push(`/exercise/${row.exerciseId}`)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 24, padding: 12, marginBottom: 10, backgroundColor: theme.card }}
            >
              <Image
                source={exerciseStill(row.exerciseId, exercise?.primaryMuscle, exercise?.pattern, profile?.sex)}
                style={{ width: 54, height: 72, borderRadius: 14 }}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: theme.ink, fontWeight: '800', fontSize: 16 }}>{row.name}</Text>
                <Text style={{ color: theme.muted, marginTop: 3 }}>{row.reps} rep{row.reps === 1 ? '' : 's'}</Text>
              </View>
              <Text style={{ color: theme.primary, fontSize: 22, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] }}>
                {displayWeight(row.weightKg, unit)}
                <Text style={{ fontSize: 13, fontStyle: 'normal' }}> {unit === 'imperial' ? 'lb' : 'kg'}</Text>
              </Text>
            </PressScale>
          </StaggerItem>
        );
      })}
    </Screen>
  );
}
