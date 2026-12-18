import type { EnergyBalance } from '@flex/fitness-engine';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { PressScale, useProgress } from './motion';
import { useTheme } from './theme';

export function BalanceHero({
  balance,
  onPress,
  index = 0,
}: {
  balance: EnergyBalance;
  onPress?: () => void;
  index?: number;
}) {
  const theme = useTheme();
  const progress = useProgress(Math.min(1, balance.progress ?? 0), 80 + index * 40);
  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const accent =
    balance.status === 'over'
      ? theme.warning
      : balance.status === 'on_track' || balance.status === 'under'
        ? theme.primary
        : theme.muted;

  const body = (
    <View style={[styles.card, { backgroundColor: theme.card }]}>
      <View style={styles.top}>
        <Text style={[styles.label, { color: theme.muted }]}>Energy</Text>
        {balance.targetKcal != null && balance.status !== 'hidden' ? (
          <View style={[styles.chip, { backgroundColor: theme.primarySoft }]}>
            <Text style={{ color: accent, fontSize: 11, fontWeight: '800', letterSpacing: 0.3 }}>
              {balance.status === 'over' ? 'Over' : balance.status === 'on_track' ? 'On track' : 'Under'}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.headline, { color: theme.ink }]}>{balance.headline}</Text>
      {balance.progress != null ? (
        <View style={styles.meter}>
          <View style={[styles.track, { backgroundColor: theme.input }]}>
            <Animated.View style={[styles.bar, { backgroundColor: accent }, fill]} />
          </View>
          {balance.targetKcal != null ? (
            <View style={styles.meta}>
              <Text style={[styles.metaText, { color: theme.muted }]}>
                <Text style={{ color: theme.ink, fontWeight: '700' }}>{balance.loggedKcal}</Text>
                {'  logged'}
              </Text>
              <Text style={[styles.metaText, { color: theme.muted }]}>
                <Text style={{ color: theme.ink, fontWeight: '700' }}>{balance.targetKcal}</Text>
                {'  target'}
              </Text>
            </View>
          ) : null}
        </View>
      ) : balance.detail ? (
        <Text style={[styles.detail, { color: theme.muted }]}>{balance.detail}</Text>
      ) : null}
    </View>
  );

  if (!onPress) return body;
  return (
    <PressScale accessibilityRole="button" onPress={onPress}>
      {body}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    padding: 20,
    marginBottom: 14,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 1.3, textTransform: 'uppercase' },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  headline: { fontSize: 30, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1, marginTop: 10 },
  detail: { marginTop: 8, lineHeight: 20, fontSize: 14 },
  meter: { marginTop: 18 },
  track: { height: 6, borderRadius: 999, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 999 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  metaText: { fontSize: 13, fontVariant: ['tabular-nums'], fontWeight: '500' },
});
