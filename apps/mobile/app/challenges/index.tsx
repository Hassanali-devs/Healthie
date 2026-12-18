import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Text, View } from 'react-native';
import {
  listChallengeViews,
  listChallengeViewsOffline,
  type ChallengeView,
} from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function ChallengesIndex() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [rows, setRows] = useState<ChallengeView[]>(() => listChallengeViewsOffline());
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      // Always show catalog badges immediately.
      setRows(listChallengeViewsOffline());
      if (!db || !account) return;
      let alive = true;
      setError(null);
      listChallengeViews(db, account.id)
        .then((next) => {
          if (alive && next.length) setRows(next);
        })
        .catch(() => {
          if (alive) setError('Could not refresh challenge progress.');
        });
      return () => {
        alive = false;
      };
    }, [db, account]),
  );

  return (
    <Screen>
      <StackHeader title="Challenges" />
      <Title subtitle="Opt-in only. Pause or leave anytime. No public leaderboards.">Behavior challenges</Title>
      {error ? <Text style={{ color: theme.warning, marginBottom: 8 }}>{error}</Text> : null}

      {rows.map((row, index) => {
        const joined = row.enrollment?.state === 'active' || row.enrollment?.state === 'paused';
        const completed = row.enrollment?.state === 'completed';
        return (
          <StaggerItem key={row.id} index={index + 1}>
            <PressScale
              accessibilityRole="button"
              accessibilityLabel={`${row.title}. Reward badge ${row.rewardTitle}. ${row.progressLabel}`}
              onPress={() => router.push(`/challenges/${row.id}`)}
              style={{
                marginBottom: 12,
                borderRadius: 28,
                backgroundColor: theme.card,
                padding: 16,
                borderWidth: completed ? 1.5 : 0,
                borderColor: completed ? theme.primary : 'transparent',
              }}
            >
              <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                <View
                  style={{
                    width: 92,
                    height: 92,
                    borderRadius: 24,
                    backgroundColor: '#000000',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Image
                    source={row.badgeSource}
                    style={{ width: 82, height: 82, opacity: completed ? 1 : joined ? 0.95 : 0.88 }}
                    resizeMode="contain"
                    accessibilityIgnoresInvertColors
                  />
                </View>

                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>
                    {completed ? 'EARNED' : 'REWARD BADGE'}
                  </Text>
                  <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', marginTop: 4 }} numberOfLines={1}>
                    {row.title}
                  </Text>
                  <Text style={{ color: theme.muted, marginTop: 6, lineHeight: 19 }} numberOfLines={2}>
                    {row.rule}
                  </Text>
                  <Text style={{ color: theme.primary, marginTop: 10, fontWeight: '700' }} numberOfLines={1}>
                    {row.rewardTitle} · {row.progressLabel}
                  </Text>
                </View>

                <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 20 }}>→</Text>
              </View>
            </PressScale>
          </StaggerItem>
        );
      })}
    </Screen>
  );
}
