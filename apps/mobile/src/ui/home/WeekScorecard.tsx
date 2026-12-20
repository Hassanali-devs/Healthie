import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { useState } from 'react';
import type { WeekScore } from '@/src/data/loadHomeOverview';
import { CinematicPhoto, cine, Fade, Glow } from '@/src/run/components/Cinematic';
import { ActivityRing } from '@/src/ui/activity/primitives';
import { PressScale } from '@/src/ui/motion';

const BASE = '#06090A';

type Ring = { label: string; value: number; of: number; color: string; empty?: boolean };

/** This week against the plan: training, food logging, sleep and check-ins. Steps stay in Weekly Activity above. */
export function WeekScorecard({ week, photo, onOpen }: { week: WeekScore; photo: ImageSourcePropType; onOpen: () => void }) {
  const [width, setWidth] = useState(0);
  const rings: Ring[] = [
    { label: 'Workouts', value: week.workouts.done, of: week.workouts.planned, color: cine.lime, empty: week.workouts.planned === 0 },
    { label: 'Food logged', value: week.food.days, of: week.food.of, color: '#FF9F43' },
    { label: 'Sleep 7h+', value: week.sleep.good, of: week.sleep.nights, color: '#8E7CFF', empty: week.sleep.nights === 0 },
    { label: 'Check-ins', value: week.checkIns.days, of: week.checkIns.of, color: '#45C8EE' },
  ];

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`This week: ${week.verdict}. Open weekly report`}
      onPress={onOpen}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={styles.card}
    >
      {width > 0 ? <CinematicPhoto source={photo} width={width} height={200} aspect={2 / 3} focusY={0.3} opacity={0.42} /> : null}
      <Fade id="weekShade" stops={[[0, BASE, 0.55], [0.45, BASE, 0.88], [1, BASE, 1]]} />
      <Glow id="weekGlow" cx={0.9} cy={0} r={0.8} opacity={0.14} />
      <Text style={styles.kicker}>THIS WEEK · PLAN VS. DONE</Text>
      <Text style={styles.verdict} numberOfLines={2}>
        {week.verdict}
      </Text>
      <View style={styles.rings}>
        {rings.map((ring) => (
          <View key={ring.label} style={styles.ringCell}>
            <ActivityRing progress={ring.empty || !ring.of ? 0 : ring.value / ring.of} size={62} stroke={6} color={ring.color}>
              <Text style={styles.ringValue}>
                {ring.empty ? '—' : ring.value}
                {ring.empty ? null : <Text style={styles.ringOf}>/{ring.of}</Text>}
              </Text>
            </ActivityRing>
            <Text style={styles.ringLabel} numberOfLines={1}>
              {ring.label}
            </Text>
          </View>
        ))}
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 26,
    overflow: 'hidden',
    marginBottom: 18,
    padding: 16,
    backgroundColor: BASE,
    borderWidth: 1,
    borderColor: cine.hairline,
  },
  kicker: { color: cine.lime, fontSize: 10, fontWeight: '800', letterSpacing: 1.3 },
  verdict: { color: cine.ink, marginTop: 6, fontSize: 21, lineHeight: 25, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, maxWidth: '80%' },
  rings: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 },
  ringCell: { flex: 1, alignItems: 'center', gap: 8 },
  ringValue: { color: cine.ink, fontSize: 16, fontWeight: '900', fontVariant: ['tabular-nums'] },
  ringOf: { color: cine.muted, fontSize: 11, fontWeight: '800' },
  ringLabel: { color: cine.soft, fontSize: 11, fontWeight: '800', letterSpacing: 0.2 },
});
