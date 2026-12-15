import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { listSessions } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function History() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [rows, setRows] = useState<{ id: string; label: string; status: string; localDate: string }[]>([]);
  useFocusEffect(useCallback(() => { if (db && account) listSessions(db, account.id).then(setRows); }, [db, account]));
  const groups = rows.reduce<Record<string, typeof rows>>((map, row) => { map[row.localDate] = [...(map[row.localDate] ?? []), row]; return map; }, {});
  return (
    <Screen>
      <StackHeader title="History" />
      <Title>Sessions</Title>
      {rows.length === 0 ? <Text style={{ color: theme.muted }}>No saved sessions yet.</Text> : null}
      {Object.entries(groups).map(([date, sessions]) => (
        <Card key={date}>
          <Text style={{ color: theme.muted, marginBottom: 6 }}>{date}</Text>
          {sessions.map((session) => (
            <PressScale key={session.id} accessibilityRole="button" onPress={() => router.push(`/workout/history/${session.id}`)} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: theme.ink, fontWeight: '700' }}>{session.label}</Text>
              <Text style={{ color: theme.muted }}>{session.status}</Text>
            </PressScale>
          ))}
        </Card>
      ))}
    </Screen>
  );
}
