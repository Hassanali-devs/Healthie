import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { AchievementBadge } from '@/src/brand';
import {
  getGamificationPrefs,
  getMilestoneSummary,
  getStreakSnapshot,
  listAchievementViews,
  type AchievementView,
  type StreakSnapshot,
} from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function AchievementsIndex() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [rows, setRows] = useState<AchievementView[] | null>(null);
  const [streak, setStreak] = useState<StreakSnapshot | null>(null);
  const [workouts, setWorkouts] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!db || !account) return;
    setError(null);
    Promise.all([
      listAchievementViews(db, account.id),
      getStreakSnapshot(db, account.id),
      getMilestoneSummary(db, account.id),
      getGamificationPrefs(db, account.id),
    ])
      .then(([achievements, streakSnap, milestones]) => {
        setRows(achievements);
        setStreak(streakSnap);
        setWorkouts(milestones.currentWorkouts);
      })
      .catch(() => setError('Could not load achievements. Pull back and try again.'));
  }, [db, account]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const unlockedCount = useMemo(() => (rows ?? []).filter((row) => row.unlocked).length, [rows]);
  const categories = useMemo(() => {
    const map = new Map<string, AchievementView[]>();
    for (const row of rows ?? []) {
      const list = map.get(row.category) ?? [];
      list.push(row);
      map.set(row.category, list);
    }
    return [...map.entries()];
  }, [rows]);

  return (
    <Screen>
      <StackHeader
        title="Achievements"
        right={
          <PressScale accessibilityRole="button" accessibilityLabel="Challenges" onPress={() => router.push('/challenges')}>
            <Text style={{ color: theme.primary, fontWeight: '700' }}>Challenges</Text>
          </PressScale>
        }
      />
      <Title
        subtitle={
          streak
            ? `${unlockedCount} of ${rows?.length ?? 0} unlocked · ${streak.current}-day streak`
            : undefined
        }
      >
        Your badges
      </Title>

      <PressScale accessibilityRole="button" onPress={() => router.push('/achievements/milestones')}>
        <Card>
          <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>MILESTONES</Text>
          <Text style={{ color: theme.ink, fontSize: 18, fontWeight: '800', marginTop: 6 }}>
            {workouts} lifetime workouts
          </Text>
          <Text style={{ color: theme.muted, marginTop: 4 }}>View 10 / 25 / 50 / 100 / 250 / 500 →</Text>
        </Card>
      </PressScale>

      {error ? <Text style={{ color: theme.warning, marginBottom: 12 }}>{error}</Text> : null}
      {rows === null && !error ? <Text style={{ color: theme.muted }}>Loading badges…</Text> : null}
      {rows && rows.length === 0 ? <Text style={{ color: theme.muted }}>No achievements in catalog.</Text> : null}

      {categories.map(([category, items], index) => (
        <StaggerItem key={category} index={index + 1} style={{ marginBottom: 18 }}>
          <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1.1, marginBottom: 10 }}>
            {category.toUpperCase()}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {items.map((item) => (
              <PressScale
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}, ${item.progressLabel}`}
                onPress={() => router.push(`/achievements/${item.id}`)}
                style={{ width: '30%', minWidth: 96, alignItems: 'center' }}
              >
                <AchievementBadge
                  id={item.id}
                  unlocked={item.unlocked}
                  title={item.title}
                  progressLabel={item.progressLabel}
                  size="standard"
                />
              </PressScale>
            ))}
          </View>
        </StaggerItem>
      ))}
    </Screen>
  );
}
