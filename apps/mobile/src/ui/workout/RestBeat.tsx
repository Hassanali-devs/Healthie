import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { formatClock } from '../../data/dates';
import { useRestGoCue, useRestSense } from '../../sense';
import { playSense } from '../../sense/play';
import { useStageMetrics } from '../cinematic/metrics';
import { PressScale } from '../motion';
import { useTheme } from '../theme';
import { Glyph } from './Glyph';
import { spokenClock } from './session';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function shareLeft(deadline: number | null, totalSeconds: number): number {
  if (!deadline || totalSeconds <= 0) return 0;
  return Math.min(1, Math.max(0, (deadline - Date.now()) / (totalSeconds * 1000)));
}

/** Share of the rest still ahead, draining linearly to zero at the saved deadline. */
function useRestDrain(deadline: number | null, totalSeconds: number) {
  const left = useSharedValue(shareLeft(deadline, totalSeconds));

  useEffect(() => {
    const ms = deadline ? Math.max(0, deadline - Date.now()) : 0;
    left.value = shareLeft(deadline, totalSeconds);
    if (ms > 0) left.value = withTiming(0, { duration: ms, easing: Easing.linear });
    return () => cancelAnimation(left);
  }, [deadline, totalSeconds, left]);

  return left;
}

function useClockType(scale = 1) {
  const { numeralSize } = useStageMetrics();
  const size = Math.round(numeralSize * scale);
  return { fontSize: size, lineHeight: Math.round(size * 1.04), letterSpacing: -size * 0.045 };
}

/** The hero shares its height with the title, so its beats run a step under the full numeral. */
const BEAT_SCALE = 0.9;

/** The hero's rest beat: the stage dims and the countdown takes the light. */
export function RestBeat({
  deadline,
  remaining,
  total,
  caption,
  onOpen,
}: {
  deadline: number;
  remaining: number;
  total: number;
  caption: string;
  onOpen: () => void;
}) {
  const theme = useTheme();
  const clock = useClockType(BEAT_SCALE);
  const left = useRestDrain(deadline, total);
  const fill = useAnimatedStyle(() => ({ width: `${left.value * 100}%` }));
  useRestSense(remaining, { ticks: true, go: false });

  return (
    <Animated.View entering={FadeIn.duration(420)} exiting={FadeOut.duration(260)}>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={`Rest, ${spokenClock(remaining)} left`}
        accessibilityHint="Opens the full-screen rest timer"
        onPress={onOpen}
        scaleTo={0.98}
        style={styles.beat}
      >
        <Text style={[styles.eyebrow, { color: theme.primary }]}>Rest</Text>
        <View style={styles.clockRow}>
          <Text style={[styles.clock, clock, { color: remaining <= 5 ? theme.primary : '#FFFFFF' }]}>{formatClock(remaining)}</Text>
          <View style={styles.aside}>
            <Text numberOfLines={2} style={styles.caption}>
              {caption}
            </Text>
            <View style={styles.open}>
              <Glyph name="expand" color={theme.primary} size={12} weight={2.6} />
              <Text style={[styles.openText, { color: theme.primary }]}>Full screen</Text>
            </View>
          </View>
        </View>
        <View style={styles.track}>
          <Animated.View style={[styles.fill, { backgroundColor: theme.primary }, fill]} />
        </View>
      </PressScale>
    </Animated.View>
  );
}

/** A short cue the moment rest runs out. */
export function GoBeat({ caption }: { caption: string }) {
  const theme = useTheme();
  const clock = useClockType(BEAT_SCALE);
  useRestGoCue();

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`Rest done. ${caption}`);
  }, [caption]);

  return (
    <Animated.View entering={FadeInDown.duration(380)} exiting={FadeOut.duration(420)} style={styles.beat}>
      <Text style={[styles.eyebrow, { color: theme.primary }]}>Rest done</Text>
      <View style={styles.clockRow}>
        <Text style={[styles.clock, clock, { color: theme.primary }]}>Go.</Text>
        <Text numberOfLines={2} style={[styles.caption, styles.aside]}>
          {caption}
        </Text>
      </View>
    </Animated.View>
  );
}

/** The lead-in before the first set: 3, 2, 1 with a soft tick on each count. */
export function CountdownBeat({ count, caption }: { count: number; caption: string }) {
  const theme = useTheme();
  const clock = useClockType(BEAT_SCALE);
  useRestSense(count, { ticks: true, go: false });

  return (
    <Animated.View entering={FadeIn.duration(320)} exiting={FadeOut.duration(220)} style={styles.beat}>
      <Text style={[styles.eyebrow, { color: theme.primary }]}>Get set</Text>
      <View style={styles.clockRow}>
        <Animated.Text key={count} entering={FadeInDown.duration(260)} style={[styles.clock, clock, { color: '#FFFFFF' }]}>
          {count}
        </Animated.Text>
        <Text numberOfLines={2} style={[styles.caption, styles.aside]}>
          {caption}
        </Text>
      </View>
    </Animated.View>
  );
}

/**
 * The set in motion. Rep sets count up from the start; timed holds count down to the target
 * and fill a bar toward it. The first seconds carry the "Go." cue.
 */
export function WorkBeat({
  label,
  elapsed,
  hold,
  caption,
  cue,
}: {
  label: string;
  elapsed: number;
  /** Target seconds for a timed hold; omit for rep sets. */
  hold?: number;
  caption: string;
  /** Play the go sound — only while this screen is the one in front. */
  cue: boolean;
}) {
  const theme = useTheme();
  const clock = useClockType(BEAT_SCALE);
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  const fresh = elapsed < 3;
  const left = hold ? Math.max(0, hold - elapsed) : 0;
  const share = hold ? Math.min(1, elapsed / hold) : 0;
  useRestSense(hold ? left : 0, { ticks: !!hold && cue, go: false });

  const opening = useRef({ fresh, cue, hold, caption });
  useEffect(() => {
    const start = opening.current;
    if (start.fresh && start.cue) void playSense('restGo');
    AccessibilityInfo.announceForAccessibility(start.hold ? `Hold for ${spokenClock(start.hold)}` : `Set started. ${start.caption}`);
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    pulse.value = withRepeat(withTiming(0.25, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(pulse);
  }, [reduceMotion, pulse]);
  const dot = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View
      entering={FadeInDown.duration(380)}
      exiting={FadeOut.duration(260)}
      accessible
      accessibilityRole="timer"
      accessibilityLabel={hold ? `${spokenClock(left)} left in the hold` : `${spokenClock(elapsed)} into the set`}
      style={styles.beat}
    >
      <View style={styles.liveRow}>
        <Animated.View style={[styles.liveDot, { backgroundColor: theme.primary }, dot]} />
        <Text style={[styles.eyebrow, styles.liveEyebrow, { color: theme.primary }]}>{fresh ? `${label} · Go` : label}</Text>
      </View>
      <View style={styles.clockRow}>
        <Text style={[styles.clock, clock, { color: hold && left <= 5 ? theme.primary : '#FFFFFF' }]}>
          {fresh && !hold ? 'Go.' : formatClock(hold ? left : elapsed)}
        </Text>
        <Text numberOfLines={2} style={[styles.caption, styles.aside]}>
          {caption}
        </Text>
      </View>
      {hold ? (
        <View style={styles.track}>
          <View style={[styles.fill, { backgroundColor: theme.primary, width: `${share * 100}%` }]} />
        </View>
      ) : null}
    </Animated.View>
  );
}

/** The set just stopped: a beat to check the prefilled numbers before rest starts. */
export function ConfirmBeat({ label, caption }: { label: string; caption: string }) {
  const theme = useTheme();
  useEffect(() => {
    void playSense('commit');
  }, []);

  return (
    <Animated.View entering={FadeInDown.duration(320)} exiting={FadeOut.duration(220)} style={styles.beat}>
      <Text style={[styles.eyebrow, { color: theme.primary }]}>{label}</Text>
      <Text style={styles.confirmCaption}>{caption}</Text>
    </Animated.View>
  );
}

/** Full-screen countdown ring for the rest route. */
export function RestRing({ deadline, remaining, total, size }: { deadline: number | null; remaining: number; total: number; size: number }) {
  const theme = useTheme();
  const clock = useClockType();
  const stroke = 6;
  const radius = size / 2 - stroke;
  const circumference = 2 * Math.PI * radius;
  const left = useRestDrain(deadline, total);
  const arc = useAnimatedProps(() => ({ strokeDasharray: [circumference * left.value, circumference] }));
  const done = remaining <= 0;
  const center = size / 2;
  useRestSense(remaining, { ticks: true, go: true });

  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={done ? 'Rest done' : `${spokenClock(remaining)} of rest left`}
      style={[styles.ring, { width: size, height: size }]}
    >
      <Svg width={size} height={size}>
        <Circle cx={center} cy={center} r={radius} stroke="rgba(255,255,255,0.14)" strokeWidth={stroke} fill="rgba(0,0,0,0.32)" />
        {done ? null : (
          <AnimatedCircle
            cx={center}
            cy={center}
            r={radius}
            stroke={theme.primary}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            transform={`rotate(-90 ${center} ${center})`}
            animatedProps={arc}
          />
        )}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.ringCenter]}>
        <Text style={[styles.clock, clock, { color: done ? theme.primary : '#FFFFFF' }]}>{done ? 'Go.' : formatClock(remaining)}</Text>
        <Text style={styles.ringCaption}>{done ? 'Rest done' : total > 0 ? `of ${formatClock(total)}` : ' '}</Text>
      </View>
    </View>
  );
}

/** Full-screen session clock: time since the start, ringed by the share of sets logged. */
export function SessionRing({ elapsed, logged, total, size }: { elapsed: number; logged: number; total: number; size: number }) {
  const theme = useTheme();
  const clock = useClockType();
  const stroke = 6;
  const radius = size / 2 - stroke;
  const circumference = 2 * Math.PI * radius;
  const share = total > 0 ? Math.min(1, logged / total) : 0;
  const center = size / 2;

  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={`${spokenClock(elapsed)} into the workout, ${logged} of ${total} sets logged`}
      style={[styles.ring, { width: size, height: size }]}
    >
      <Svg width={size} height={size}>
        <Circle cx={center} cy={center} r={radius} stroke="rgba(255,255,255,0.14)" strokeWidth={stroke} fill="rgba(0,0,0,0.32)" />
        {share > 0 ? (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={theme.primary}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={[circumference * share, circumference]}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.ringCenter]}>
        <Text style={[styles.clock, clock, { color: '#FFFFFF' }]}>{formatClock(elapsed)}</Text>
        <Text style={styles.ringCaption}>{`${logged} of ${total} sets`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  beat: { alignSelf: 'stretch', paddingBottom: 18 },
  eyebrow: { fontSize: 11.5, fontWeight: '800', letterSpacing: 2.4, textTransform: 'uppercase', marginBottom: 2 },
  clock: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 16,
  },
  clockRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  aside: { flex: 1, minWidth: 0, gap: 6, paddingTop: 4 },
  track: { height: 3, borderRadius: 2, marginTop: 10, maxWidth: 260, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  fill: { height: 3, borderRadius: 2 },
  caption: { color: 'rgba(255,255,255,0.78)', fontSize: 14, lineHeight: 18, fontWeight: '600' },
  open: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  openText: { fontSize: 13, fontWeight: '800' },
  confirmCaption: { color: 'rgba(255,255,255,0.82)', fontSize: 16, lineHeight: 22, fontWeight: '600', marginTop: 4 },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 2 },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  liveEyebrow: { marginBottom: 0 },
  ring: { alignSelf: 'center' },
  ringCenter: { alignItems: 'center', justifyContent: 'center' },
  ringCaption: { color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '700', letterSpacing: 0.4, marginTop: 2, fontVariant: ['tabular-nums'] },
});
