import { displayWeight } from '@flex/fitness-engine';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { personalRecords } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function Records() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const [rows, setRows] = useState<{ exerciseId: string; name: string; reps: number; weightKg: number }[]>([]);
  useFocusEffect(useCallback(() => { if (db && account) personalRecords(db, account.id).then(setRows); }, [db, account]));
  const unit = (profile?.weightUnit ?? (profile?.unitSystem === 'imperial' ? 'lb' : 'kg')) === 'lb' ? 'imperial' : 'metric';
  return (
    <Screen>
      <StackHeader title="Records" />
      <Title subtitle="A record is the heaviest completed load at the same exercise and rep count.">Personal records</Title>
      {rows.length === 0 ? <Text style={{ color: theme.muted }}>No comparable loaded sets yet.</Text> : rows.map((row) => (
        <Card key={`${row.exerciseId}-${row.reps}`}><Text style={{ color: theme.ink }}>{row.name} · {row.reps} reps · {displayWeight(row.weightKg, unit)} {unit === 'imperial' ? 'lb' : 'kg'}</Text></Card>
      ))}
    </Screen>
  );
}
