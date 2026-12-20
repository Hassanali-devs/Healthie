import { StyleSheet, Text, View } from 'react-native';
import type { DistanceUnit } from '@flex/fitness-engine';
import { PressScale } from '@/src/ui/motion';
import { formatSpeed, speedUnit } from '../metrics';
import { clock, phaseAt, resultLabel } from '../workouts/engine';
import type { RunWorkout, WorkoutPhase } from '../workouts/types';
import { cine, Glass } from './Cinematic';
import { EffortGraph } from './EffortGraph';

function nextText(next: WorkoutPhase, belt: boolean, unit: DistanceUnit): string {
  const base = `Next: ${next.label} ${clock(next.seconds)}`;
  return belt ? `${base} · ${formatSpeed(next.kmh, unit)} ${speedUnit(unit)} · ${next.inclinePct}%` : base;
}

/** What to do now, for how long, and what comes next. */
export function PhaseCard({
  workout,
  durationMs,
  accent,
  disabled,
  belt = false,
  unit,
  onSkip,
}: {
  workout: RunWorkout;
  durationMs: number;
  accent: string;
  disabled: boolean;
  /** Treadmill runs also show the belt settings to dial in next. */
  belt?: boolean;
  unit: DistanceUnit;
  onSkip: () => void;
}) {
  const at = phaseAt(workout, durationMs);
  const phase = at.phase;
  return (
    <Glass tone="strong" style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.eyebrow, { color: accent }]} numberOfLines={1}>
            {workout.name}
            {phase?.rep && phase.reps ? ` · ${phase.rep} of ${phase.reps}` : ''}
          </Text>
          <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {phase ? phase.label : 'Workout done'}
          </Text>
        </View>
        {phase ? (
          <Text style={styles.time} accessibilityLabel={`${clock(Math.ceil(at.remainingMs / 1000))} left`}>
            {clock(Math.ceil(at.remainingMs / 1000))}
          </Text>
        ) : null}
      </View>
      <EffortGraph phases={workout.phases} height={26} activeIndex={at.index} />
      <View style={styles.foot}>
        <Text style={styles.next} numberOfLines={1}>
          {at.next ? nextText(at.next, belt, unit) : phase ? 'Last part' : `${resultLabel(workout, durationMs)}. Keep going or finish.`}
        </Text>
        {phase ? (
          <PressScale
            accessibilityRole="button"
            accessibilityLabel={`Skip ${phase.label}`}
            hitSlop={8}
            disabled={disabled}
            onPress={onSkip}
            style={[styles.skip, { opacity: disabled ? 0.4 : 1 }]}
          >
            <Text style={styles.skipText}>Skip</Text>
          </PressScale>
        ) : null}
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10, marginBottom: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eyebrow: { fontSize: 12, fontWeight: '800' },
  label: { color: cine.ink, fontSize: 26, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, marginTop: 2 },
  time: { color: cine.ink, fontSize: 44, lineHeight: 48, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'], letterSpacing: -1.4 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  next: { flex: 1, color: cine.soft, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  skip: { height: 32, paddingHorizontal: 14, borderRadius: 16, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  skipText: { color: cine.ink, fontSize: 13, fontWeight: '800' },
});
