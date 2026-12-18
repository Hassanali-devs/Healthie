import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { listMilestoneViews, type MilestoneView } from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { StaggerItem } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function MilestonesScreen() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [rows, setRows] = useState<MilestoneView[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      listMilestoneViews(db, account.id).then(setRows);
    }, [db, account]),
  );

  const current = rows?.[0]?.currentWorkouts ?? 0;

  return (
    <Screen>
      <StackHeader title="Milestones" />
      <Title subtitle={`${current} lifetime completed workouts`}>Workout milestones</Title>

      {rows === null ? (
        <Text style={{ color: theme.muted }}>Loading milestones…</Text>
      ) : (
        rows.map((row, index) => {
          const ratio = Math.min(1, current / row.count);
          return (
            <StaggerItem key={row.count} index={index + 1}>
              <Card style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                  <Image
                    source={row.asset}
                    style={{ width: 72, height: 72, opacity: row.reached ? 1 : 0.45 }}
                    resizeMode="contain"
                    accessibilityLabel={`${row.displayLabel}, ${row.reached ? 'reached' : 'locked'}`}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic' }}>{row.count}</Text>
                    <Text style={{ color: theme.muted, marginTop: 4 }}>{row.displayLabel}</Text>
                    <Text style={{ color: row.reached ? theme.primary : theme.muted, marginTop: 8, fontWeight: '700' }}>
                      {row.reached ? 'Reached' : `${current} / ${row.count}`}
                    </Text>
                    <View style={{ height: 8, borderRadius: 999, backgroundColor: theme.cardMuted, marginTop: 10, overflow: 'hidden' }}>
                      <View style={{ width: `${ratio * 100}%`, height: '100%', backgroundColor: theme.primary }} />
                    </View>
                    <Text style={{ color: theme.muted, marginTop: 8, fontSize: 12, lineHeight: 16 }}>{row.rule}</Text>
                  </View>
                </View>
              </Card>
            </StaggerItem>
          );
        })
      )}
    </Screen>
  );
}
