import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { badgeArt, distanceBadges } from '@/src/run/achievements';
import { RunChrome } from '@/src/run/components/RunChrome';
import { listRuns } from '@/src/run/db';
import { formatDistance } from '@/src/run/metrics';
import { unitsOf } from '@/src/units/prefs';
import { runTokens } from '@/src/run/tokens';
import { useApp } from '@/src/state/app';
import { Screen } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function RunAchievements() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const unit = unitsOf(profile).distanceUnit;
  const [bestM, setBestM] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      void listRuns(db, account.id, 200).then((runs) => {
        setBestM(runs.reduce((max, run) => Math.max(max, run.distanceM), 0));
      });
    }, [db, account]),
  );

  const badges = distanceBadges(bestM);

  return (
    <Screen>
      <RunChrome title="Achievements" onBack={() => (router.canGoBack() ? router.back() : router.replace('/run'))} />
      <Text style={{ color: theme.muted, marginBottom: 16, lineHeight: 20 }}>
        Distance milestones unlock from your best saved outdoor run ({formatDistance(bestM, unit, 2)} {unit}).
      </Text>
      <View style={styles.grid}>
        {badges.map((badge) => (
          <View key={badge.id} style={[styles.tile, { backgroundColor: runTokens.colors.surface, opacity: badge.earned ? 1 : 0.72 }]}>
            <Image source={badgeArt(badge.id, badge.earned)} style={styles.art} resizeMode="contain" accessibilityIgnoresInvertColors />
            <Text style={{ color: theme.ink, fontWeight: '800', marginTop: 8 }}>{badge.label}</Text>
            <Text style={{ color: theme.muted, marginTop: 4, fontSize: 12 }}>
              {badge.earned ? 'Earned' : `${Math.round(badge.progress * 100)}%`}
            </Text>
            <View style={[styles.track, { backgroundColor: runTokens.colors.surfaceRaised }]}>
              <View style={[styles.fill, { width: `${Math.round(badge.progress * 100)}%`, backgroundColor: theme.primary }]} />
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '47.5%',
    borderRadius: runTokens.radius.card,
    padding: 14,
    alignItems: 'center',
  },
  art: { width: 72, height: 72 },
  track: { width: '100%', height: 6, borderRadius: 3, marginTop: 10, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
