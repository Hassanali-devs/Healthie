import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cine, Glow } from '@/src/run/components/Cinematic';
import { MetricGlyph } from '@/src/ui/activity/primitives';
import { PressScale, ProgressFill } from '@/src/ui/motion';

/** Streak, the next badge and the journey week in one slim row. Takes the place of the achievement tiles and the journey card. */
export function MomentumStrip({
  streak,
  badge,
  journey,
  onStreak,
  onBadge,
  onJourney,
}: {
  /** Null when the person turned streaks off. */
  streak: number | null;
  badge: { title: string; current: number; target: number } | null;
  journey: { title: string; week: number; weeks: number } | null;
  onStreak: () => void;
  onBadge: () => void;
  onJourney: () => void;
}) {
  const slots: { key: string; wide?: boolean; label: string; onPress: () => void; body: ReactNode }[] = [];
  if (streak != null) {
    slots.push({
      key: 'streak',
      label: `${streak} day streak`,
      onPress: onStreak,
      body: (
        <>
          <MetricGlyph tone="streak" size={30} />
          <View style={styles.copy}>
            <Text style={styles.value}>{streak}</Text>
            <Text style={styles.label}>Day streak</Text>
          </View>
        </>
      ),
    });
  }
  if (badge) {
    slots.push({
      key: 'badge',
      wide: true,
      label: `Next badge ${badge.title}, ${badge.current} of ${badge.target}`,
      onPress: onBadge,
      body: (
        <>
          <MetricGlyph tone="trophy" size={30} />
          <View style={styles.copy}>
            <Text style={styles.badge} numberOfLines={1}>
              {badge.title}
            </Text>
            <View style={styles.track}>
              <ProgressFill ratio={badge.target > 0 ? badge.current / badge.target : 0} color="#FFD45C" height={4} />
            </View>
            <Text style={styles.label}>
              {badge.current}/{badge.target}
            </Text>
          </View>
        </>
      ),
    });
  }
  if (journey) {
    slots.push({
      key: 'journey',
      label: `${journey.title}, week ${journey.week} of ${journey.weeks}`,
      onPress: onJourney,
      body: (
        <>
          <MetricGlyph tone="workouts" size={30} />
          <View style={styles.copy}>
            <Text style={styles.value}>
              {journey.week}
              <Text style={styles.of}>/{journey.weeks}</Text>
            </Text>
            <Text style={styles.label} numberOfLines={1}>
              Journey wk
            </Text>
          </View>
        </>
      ),
    });
  }

  if (!slots.length) return null;
  return (
    <View style={styles.card}>
      <Glow id="momentumGlow" color="#FF8A3D" cx={0} cy={0.5} r={0.7} opacity={0.12} />
      {slots.map((slot, index) => (
        <PressScale
          key={slot.key}
          accessibilityRole="button"
          accessibilityLabel={slot.label}
          onPress={slot.onPress}
          style={[styles.slot, slot.wide && styles.slotWide, index > 0 && styles.rule]}
        >
          {slot.body}
        </PressScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 18,
    paddingVertical: 12,
    backgroundColor: '#0B1011',
    borderWidth: 1,
    borderColor: cine.hairline,
  },
  slot: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  slotWide: { flex: 1.5 },
  rule: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: cine.hairline },
  copy: { flex: 1, minWidth: 0 },
  value: { color: cine.ink, fontSize: 20, lineHeight: 23, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  of: { color: cine.muted, fontSize: 12, fontWeight: '800', fontStyle: 'normal' },
  label: { color: cine.muted, fontSize: 9, fontWeight: '800', letterSpacing: 0.9, textTransform: 'uppercase' },
  badge: { color: cine.ink, fontSize: 13, fontWeight: '800' },
  track: { height: 4, borderRadius: 2, marginVertical: 4, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)' },
});
