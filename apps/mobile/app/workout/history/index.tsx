import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { listSessions } from '@/src/data/db';
import { formatLongDate } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';
import { openSession } from '@/src/ui/workout';

type Row = Awaited<ReturnType<typeof listSessions>>[number];

export default function History() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [rows, setRows] = useState<Row[] | null>(null);
  useFocusEffect(useCallback(() => { if (db && account) listSessions(db, account.id).then(setRows); }, [db, account]));
  const groups = (rows ?? []).reduce<Record<string, Row[]>>((map, row) => { map[row.localDate] = [...(map[row.localDate] ?? []), row]; return map; }, {});
  return (
    <Screen>
      <StackHeader
        title="History"
        right={
          <PressScale accessibilityRole="button" onPress={() => router.push('/workout/records')}>
            <Text style={{ color: theme.primary, fontWeight: '700' }}>Records</Text>
          </PressScale>
        }
      />
      <Title>Sessions</Title>
      {rows?.length === 0 ? (
        <>
          <Text style={{ color: theme.muted, marginBottom: 8 }}>No saved sessions yet. Your finished workouts land here.</Text>
          <Button label="Find a workout" onPress={() => router.navigate('/(tabs)/train')} />
        </>
      ) : null}
      {Object.entries(groups).map(([date, sessions], index) => (
        <Card key={date} index={index}>
          <Text style={{ color: theme.muted, fontSize: 13, marginBottom: 4 }}>{formatLongDate(date)}</Text>
          {sessions.map((session) => {
            const live = session.status === 'active';
            return (
              <PressScale
                key={session.id}
                accessibilityRole="button"
                onPress={() => (live ? openSession(session.id) : router.push(`/workout/history/${session.id}`))}
                style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
              >
                <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 16, flex: 1 }}>{session.label}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {live ? <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 12 }}>In progress</Text> : null}
                  <Text style={{ color: theme.muted, fontSize: 20 }}>›</Text>
                </View>
              </PressScale>
            );
          })}
        </Card>
      ))}
    </Screen>
  );
}
