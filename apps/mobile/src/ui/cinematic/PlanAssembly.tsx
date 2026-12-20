import { useEffect, useId, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { sense } from '../../sense';
import { LivingPhoto } from '../media';
import { settleCurve } from '../motion';
import { useTheme } from '../theme';
import {
  FACT_FLY,
  FACT_IN,
  FACT_LIFE,
  MEAL_STEP,
  PORTAL,
  SPARK_FALL,
  assemblyCues,
  between,
  ringLevel,
  ringPulse,
  type AssemblyAct,
  type AssemblyDay,
  type AssemblyTimeline,
} from './assembly';
import { useStageMetrics } from './metrics';
import { BackdropVideo, type StageFrame } from './Stage';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const BURST = Array.from({ length: 18 }, (_, index) => index);

/** The strip under the headline: one column per day, training on top, meals beneath. */
const BAR = 46;
const BAR_TOP = 4;
const DOT = 6;
const DOT_GAP = 4;
export const STRIP_HEIGHT = BAR_TOP + BAR + 10 + 4 * (DOT + DOT_GAP) + 24;

/** Room for the headline, fixed so nothing jumps as the words change. */
export function useAssemblyCopyHeight() {
  const { titleSize, compact } = useStageMetrics();
  return Math.round(titleSize * 1.06) * 2 + (compact ? 78 : 96);
}

/**
 * Runs the scene on one clock. Words, taps and moving on are read off that same clock,
 * so a slow phone can't pull the haptics away from the picture.
 */
export function useAssembly(timeline: AssemblyTimeline | null, onLeave: () => void) {
  const reduceMotion = useReducedMotion();
  const clock = useSharedValue(0);
  const [act, setAct] = useState<AssemblyAct>('reading');

  function passed(from: number, to: number) {
    if (!timeline) return;
    const cues = assemblyCues(timeline).slice(from, to);
    for (const cue of cues) {
      if (cue.act) setAct(cue.act);
      if (cue.leave) onLeave();
    }
    const last = cues[cues.length - 1];
    if (last?.sense) void sense.play(last.sense);
  }

  useAnimatedReaction(
    () => {
      if (!timeline) return 0;
      const { facts, days, training, meals, ready, leave } = timeline;
      let count = 0;
      for (let i = 0; i < facts.length; i += 1) if (clock.value >= facts[i]! + FACT_LIFE) count += 1;
      for (let i = 0; i < days.length; i += 1) if (clock.value >= days[i]!.at) count += 1;
      if (clock.value >= training) count += 1;
      if (ready > meals && clock.value >= meals) count += 1;
      if (clock.value >= ready) count += 1;
      if (clock.value >= leave) count += 1;
      return count;
    },
    (count, before) => {
      if (count > (before ?? 0)) runOnJS(passed)(before ?? 0, count);
    },
    [timeline],
  );

  useEffect(() => {
    if (!timeline) return;
    if (reduceMotion) {
      // No flight and no bursts: the finished week, held long enough to read, then on.
      clock.value = timeline.ready + 900;
      const done = setTimeout(() => {
        clock.value = timeline.leave;
      }, 2200);
      return () => clearTimeout(done);
    }
    clock.value = 0;
    clock.value = withTiming(timeline.leave, { duration: timeline.leave, easing: Easing.linear });
    return () => cancelAnimation(clock);
  }, [timeline, reduceMotion, clock]);

  return { clock, act };
}

export type AssemblyShot = { source: ImageSourcePropType; focusY?: number; top?: boolean; video?: number | null };

type SceneProps = {
  clock: SharedValue<number>;
  timeline: AssemblyTimeline;
  frame: StageFrame;
  act: AssemblyAct;
  still: boolean;
  facts: string[];
  shots: Record<AssemblyAct, AssemblyShot>;
};

/** The ring, the coach inside it, and everything that flies in or out. */
export function AssemblyScene({ clock, timeline, frame, act, still, facts, shots }: SceneProps) {
  const { hero } = frame;
  const radius = Math.round(Math.max(48, Math.min(hero.width * 0.31, hero.height / 2 - 32, 190)));
  const cx = hero.x + hero.width / 2;
  const cy = hero.y + hero.height / 2;

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Glow clock={clock} timeline={timeline} cx={cx} cy={cy} radius={radius} />
      <Ring clock={clock} timeline={timeline} cx={cx} cy={cy} radius={radius} still={still} />
      <Lens clock={clock} timeline={timeline} cx={cx} cy={cy} radius={radius} act={act} still={still} shots={shots} />
      {still ? null : (
        <>
          {[0, 1].map((wave) => (
            <Shockwave key={wave} clock={clock} at={timeline.ready + wave * 170} cx={cx} cy={cy} radius={radius} />
          ))}
          {BURST.map((index) => (
            <BurstSpark key={index} index={index} clock={clock} at={timeline.ready} cx={cx} cy={cy} radius={radius} />
          ))}
          {timeline.days.map((day) => (
            <DaySpark key={day.weekday} clock={clock} at={day.at} weekday={day.weekday} frame={frame} cx={cx} cy={cy} radius={radius} />
          ))}
          {timeline.facts.map((at, index) => (
            <FactChip key={index} index={index} count={timeline.facts.length} label={facts[index] ?? ''} clock={clock} at={at} cx={cx} cy={cy} radius={radius} hero={hero} />
          ))}
        </>
      )}
    </View>
  );
}

type Spot = { clock: SharedValue<number>; cx: number; cy: number; radius: number };

function leaving(t: number, timeline: AssemblyTimeline) {
  'worklet';
  return between(t, timeline.portal, PORTAL * 0.5);
}

function Glow({ clock, timeline, cx, cy, radius }: Spot & { timeline: AssemblyTimeline }) {
  const theme = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const size = radius * 4.4;
  const style = useAnimatedStyle(() => {
    const t = clock.value;
    const breath = 0.5 + 0.5 * Math.sin(t / 900);
    return { opacity: (0.3 + 0.12 * breath + 0.22 * ringLevel(t, timeline) + 0.4 * ringPulse(t, timeline)) * (1 - leaving(t, timeline)) };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: cx - size / 2, top: cy - size / 2, width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset={0.3} stopColor={theme.primary} stopOpacity={0.55} />
            <Stop offset={0.55} stopColor={theme.primary} stopOpacity={0.2} />
            <Stop offset={1} stopColor={theme.primary} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={size} height={size} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** A stopwatch bezel turning slowly around an arc that only fills when something lands. */
function Ring({ clock, timeline, cx, cy, radius, still }: Spot & { timeline: AssemblyTimeline; still: boolean }) {
  const theme = useTheme();
  const arc = radius + 9;
  const bezel = radius + 22;
  const size = (bezel + 8) * 2;
  const mid = size / 2;
  const length = 2 * Math.PI * arc;
  const tick = (2 * Math.PI * bezel) / 72;
  const entered = useSharedValue(still ? 1 : 0);

  useEffect(() => {
    if (!still) entered.value = withTiming(1, { duration: 900, easing: Easing.linear });
  }, [still, entered]);

  const box = useAnimatedStyle(() => ({ opacity: settleCurve(entered.value) * (1 - leaving(clock.value, timeline)) }));
  const turn = useAnimatedStyle(() => ({
    transform: [{ rotate: `${still ? 0 : clock.value * 0.012 + (1 - settleCurve(entered.value)) * -70}deg` }],
  }));
  const head = useAnimatedStyle(() => {
    const level = ringLevel(clock.value, timeline);
    return { opacity: level > 0.004 && level < 0.998 ? 1 : 0, transform: [{ rotate: `${level * 360}deg` }] };
  });
  const fill = useAnimatedProps(() => ({
    strokeDasharray: [length * ringLevel(clock.value, timeline), length],
    strokeWidth: 5 + 5 * ringPulse(clock.value, timeline),
  }));

  return (
    <Animated.View style={[{ position: 'absolute', left: cx - mid, top: cy - mid, width: size, height: size }, box]}>
      <Animated.View style={[StyleSheet.absoluteFill, turn]}>
        <Svg width={size} height={size}>
          <Circle cx={mid} cy={mid} r={bezel} stroke="rgba(255,255,255,0.34)" strokeWidth={5} strokeDasharray={[1.5, tick - 1.5]} fill="none" />
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={mid} cy={mid} r={arc} stroke="rgba(255,255,255,0.14)" strokeWidth={5} fill="none" />
        <AnimatedCircle cx={mid} cy={mid} r={arc} stroke={theme.primary} fill="none" strokeLinecap="round" transform={`rotate(-90 ${mid} ${mid})`} animatedProps={fill} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, head]}>
        <View style={[styles.head, { left: mid - 7, top: mid - arc - 7, shadowColor: theme.primary, borderColor: theme.primary }]} />
      </Animated.View>
    </Animated.View>
  );
}

/** The round window: coach, then a session from the week, then a plate. At the end it opens into the next screen's frame. */
function Lens({ clock, timeline, cx, cy, radius, act, still, shots }: Spot & { timeline: AssemblyTimeline; act: AssemblyAct; still: boolean; shots: Record<AssemblyAct, AssemblyShot> }) {
  const insets = useSafeAreaInsets();
  const { width, height, dual } = useStageMetrics();
  // The plan screen's poster frame, so the last photo lands exactly where the next screen shows it.
  const top = dual ? 0 : insets.top + 54;
  const target = { width: dual ? Math.round(width * 0.52) : width, height: dual ? height : Math.round(Math.min(height * 0.8, width * 1.7) - top) };
  const from = [0, timeline.training, timeline.meals, timeline.ready];
  const order: AssemblyAct[] = ['reading', 'training', 'meals', 'ready'];

  const clip = useAnimatedStyle(() => {
    const t = clock.value;
    const open = still ? 0 : settleCurve((t - timeline.portal) / PORTAL);
    // A small dip on every arrival, as if each one has weight.
    const r = radius * (1 - 0.035 * ringPulse(t, timeline));
    const mix = (a: number, b: number) => a + (b - a) * open;
    return {
      left: mix(cx - r, 0),
      top: mix(cy - r, top),
      width: mix(r * 2, target.width),
      height: mix(r * 2, target.height),
      borderRadius: mix(r, 0),
    };
  });

  return (
    <Animated.View style={[styles.lens, clip]}>
      {order.map((name, index) => (
        <LensShot key={name} clock={clock} from={from[index]!} skip={name === 'meals' && timeline.ready <= timeline.meals}>
          <LivingPhoto source={shots[name].source} focusY={shots[name].focusY} focus={shots[name].top ? 'top' : 'center'} motion={act === name && !still && !shots[name].top ? 'in' : 'none'} style={StyleSheet.absoluteFill} />
          {shots[name].video && !still && (act === 'reading' || act === 'training') ? (
            <BackdropVideo source={shots[name].video} playing={act === name} style={[styles.clip, { top: `${-(shots[name].focusY ?? 0.2) * 33.3}%` }]} />
          ) : null}
        </LensShot>
      ))}
    </Animated.View>
  );
}

function LensShot({ clock, from, skip, children }: { clock: SharedValue<number>; from: number; skip: boolean; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: from === 0 ? 1 : between(clock.value, from, 520) }));
  if (skip) return null;
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

/** One answer: it floats up beside the ring, waits its turn, then spirals in. */
function FactChip({ index, count, label, clock, at, cx, cy, radius, hero }: Spot & { index: number; count: number; label: string; at: number; hero: StageFrame['hero'] }) {
  const theme = useTheme();
  const { compact } = useStageMetrics();
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Alternate sides, top to bottom, so neighbours never land on each other.
  const left = index % 2 === 0;
  const row = Math.floor(index / 2);
  const rows = Math.ceil(count / 2);
  const tilt = rows === 1 ? -0.5 : -0.72 + (row / (rows - 1)) * 1.44;
  const angle = left ? Math.PI - tilt : tilt;
  const reach = radius + 34;
  const half = size.width / 2 + 10;

  const style = useAnimatedStyle(() => {
    const since = clock.value - at;
    const enter = settleCurve(since / FACT_IN);
    const fly = Math.min(1, Math.max(0, (since - (FACT_LIFE - FACT_FLY)) / FACT_FLY));
    const pull = fly * fly;
    const bob = Math.sin(clock.value / 420 + index * 1.7) * 3 * (1 - pull);
    const around = angle + pull * 1.5;
    const far = reach * (1 - pull);
    // Chips wait inside the screen edge, then let go of it as they fall in.
    const x = cx + Math.cos(around) * far;
    const kept = Math.min(hero.x + hero.width - half, Math.max(hero.x + half, x));
    return {
      opacity: size.width ? Math.min(1, enter * 1.6) * (1 - Math.pow(fly, 5)) : 0,
      transform: [
        { translateX: kept + (x - kept) * pull - size.width / 2 },
        { translateY: cy + Math.sin(around) * far + bob + (1 - enter) * 26 - size.height / 2 },
        { scale: 1 - 0.72 * pull },
      ],
    };
  });

  return (
    <Animated.View
      onLayout={(event) => setSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
      style={[styles.chip, compact ? styles.chipSmall : null, style]}
    >
      <View style={[styles.chipDot, { backgroundColor: theme.primary }]} />
      <Text numberOfLines={1} style={[styles.chipText, compact ? styles.chipTextSmall : null]}>{label}</Text>
    </Animated.View>
  );
}

/** A spark that drops from the ring onto its day, with a short tail. */
function DaySpark({ clock, at, weekday, frame, cx, cy, radius }: Spot & { at: number; weekday: number; frame: StageFrame }) {
  const { width, gutter, column, dual } = useStageMetrics();
  const copyHeight = useAssemblyCopyHeight();
  const lead = dual ? width * 0.5 : 0;
  const strip = Math.min(column, width - lead - gutter * 2);
  const endX = lead + gutter + (strip / 7) * (weekday + 0.5);
  const endY = frame.copy.y + copyHeight + BAR_TOP;
  const aim = Math.atan2(endY - cy, endX - cx);
  const startX = cx + Math.cos(aim) * (radius + 9);
  const startY = cy + Math.sin(aim) * (radius + 9);
  return (
    <>
      {[0, 1, 2, 3].map((tail) => (
        <SparkDot key={tail} tail={tail} clock={clock} at={at} startX={startX} startY={startY} endX={endX} endY={endY} />
      ))}
    </>
  );
}

function SparkDot({ tail, clock, at, startX, startY, endX, endY }: { tail: number; clock: SharedValue<number>; at: number; startX: number; startY: number; endX: number; endY: number }) {
  const theme = useTheme();
  const size = 11 - tail * 2;
  const style = useAnimatedStyle(() => {
    const p = (clock.value - (at - SPARK_FALL) - tail * 26) / SPARK_FALL;
    const x = Math.min(1, Math.max(0, p));
    // Sideways first, then down, like something thrown.
    const fall = x * x;
    const bow = Math.sin(x * Math.PI) * 26 * (endX < startX ? -1 : 1);
    return {
      opacity: p <= 0 || p >= 1 ? 0 : 1 - tail * 0.22,
      transform: [{ translateX: startX + (endX - startX) * x + bow - size / 2 }, { translateY: startY + (endY - startY) * fall - size / 2 }],
    };
  });
  return <Animated.View style={[styles.spark, { width: size, height: size, borderRadius: size / 2, backgroundColor: tail ? theme.primary : '#FFFFFF', shadowColor: theme.primary }, style]} />;
}

function Shockwave({ clock, at, cx, cy, radius }: Spot & { at: number }) {
  const theme = useTheme();
  const style = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (clock.value - at) / 1000));
    const r = radius + 9 + settleCurve(p) * radius * 1.5;
    return { opacity: p <= 0 || p >= 1 ? 0 : 0.75 * (1 - p), left: cx - r, top: cy - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 3 * (1 - p) + 0.5 };
  });
  return <Animated.View style={[styles.wave, { borderColor: theme.primary }, style]} />;
}

function BurstSpark({ index, clock, at, cx, cy, radius }: Spot & { index: number; at: number }) {
  const theme = useTheme();
  const angle = (index / BURST.length) * Math.PI * 2 + (index % 3) * 0.09;
  const reach = radius * (0.55 + ((index * 37) % 10) / 14);
  const size = 4 + (index % 3) * 2;
  const style = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (clock.value - at) / 1100));
    const far = radius + 8 + settleCurve(p) * reach;
    return {
      opacity: p <= 0 || p >= 1 ? 0 : 1 - p * p,
      transform: [{ translateX: cx + Math.cos(angle) * far - size / 2 }, { translateY: cy + Math.sin(angle) * far + p * p * 46 - size / 2 }],
    };
  });
  return <Animated.View style={[styles.spark, { width: size, height: size, borderRadius: size / 2, backgroundColor: index % 4 ? theme.primary : '#FFFFFF', shadowColor: theme.primary }, style]} />;
}

/** The person's real week filling in: a bar per training day, a dot per meal. */
export function AssemblyWeek({ clock, timeline, days }: { clock: SharedValue<number>; timeline: AssemblyTimeline; days: AssemblyDay[] }) {
  const longest = Math.max(1, ...days.map((day) => day.minutes));
  const training = days.filter((day) => day.minutes > 0).length;
  return (
    <View accessible accessibilityLabel={`Your week: ${training} training ${training === 1 ? 'day' : 'days'}, ${days.length - training} to recover.`} style={styles.strip}>
      {days.map((day) => (
        <DayColumn key={day.weekday} day={day} share={day.minutes / longest} clock={clock} timeline={timeline} />
      ))}
    </View>
  );
}

function DayColumn({ day, share, clock, timeline }: { day: AssemblyDay; share: number; clock: SharedValue<number>; timeline: AssemblyTimeline }) {
  const theme = useTheme();
  const landed = timeline.days.find((item) => item.weekday === day.weekday)?.at ?? null;
  const height = Math.max(0.5, share) * BAR;

  const column = useAnimatedStyle(() => {
    const t = settleCurve((clock.value - 260 - day.weekday * 60) / 620);
    return { opacity: t, transform: [{ translateY: (1 - t) * 16 }] };
  });
  const fill = useAnimatedStyle(() => {
    if (landed === null) return { height: 0 };
    const p = Math.min(1, Math.max(0, (clock.value - landed) / 620));
    // Fills, overshoots a touch, settles.
    const spring = p >= 1 ? 1 : 1 - Math.exp(-6 * p) * Math.cos(9 * p);
    return { height: Math.max(0, height * spring) };
  });
  const flash = useAnimatedStyle(() => {
    const t = clock.value;
    const hit = landed === null ? 0 : t >= landed ? Math.max(0, 1 - (t - landed) / 480) : 0;
    // One last shine runs Monday to Sunday when the week is done.
    const sweep = Math.max(0, 1 - Math.abs(t - timeline.ready - 160 - day.weekday * 70) / 150);
    return { opacity: Math.max(hit, sweep * 0.85) };
  });
  const letter = useAnimatedStyle(() => ({ opacity: landed === null ? 0.45 : 0.45 + 0.55 * between(clock.value, landed, 260) }));

  return (
    <Animated.View style={[styles.column, column]}>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { backgroundColor: theme.primary }, fill]}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.flash, flash]} />
        </Animated.View>
      </View>
      <View style={styles.dots}>
        {Array.from({ length: 4 }, (_, slot) => (
          <MealDot key={slot} clock={clock} at={timeline.meals + 420 + (day.weekday + slot * 1.6) * MEAL_STEP * 1.6} on={slot < day.meals} />
        ))}
      </View>
      <Animated.Text style={[styles.letter, letter]}>{WEEKDAYS[day.weekday]}</Animated.Text>
    </Animated.View>
  );
}

function MealDot({ clock, at, on }: { clock: SharedValue<number>; at: number; on: boolean }) {
  const style = useAnimatedStyle(() => {
    const p = on ? settleCurve((clock.value - at) / 420) : 0;
    const hop = on ? Math.sin(Math.min(1, Math.max(0, (clock.value - at) / 320)) * Math.PI) : 0;
    return { opacity: 0.16 + 0.84 * p, transform: [{ translateY: -5 * hop }] };
  });
  return <Animated.View style={[styles.dot, style]} />;
}

/** Words and strip bow out as the ring opens. */
export function AssemblyExit({ clock, timeline, children }: { clock: SharedValue<number>; timeline: AssemblyTimeline | null; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const out = timeline ? leaving(clock.value, timeline) : 0;
    return { opacity: 1 - out, transform: [{ translateY: out * 18 }] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

const glow = { shadowOpacity: 0.9, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } };

const styles = StyleSheet.create({
  // Clips are 3:4 like the stills, so line them up the same way and keep the head in the round window.
  clip: { position: 'absolute', left: 0, width: '100%', aspectRatio: 3 / 4 },
  lens: { position: 'absolute', overflow: 'hidden', backgroundColor: '#0B0B0B' },
  head: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFFFFF', borderWidth: 3, ...glow },
  chip: {
    position: 'absolute',
    left: 0,
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(18,18,18,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  chipSmall: { paddingHorizontal: 9, paddingVertical: 5, gap: 5 },
  chipTextSmall: { fontSize: 11.5 },
  chipDot: { width: 6, height: 6, borderRadius: 3 },
  chipText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', letterSpacing: -0.1 },
  spark: { position: 'absolute', left: 0, top: 0, ...glow },
  wave: { position: 'absolute' },
  strip: { flexDirection: 'row', height: STRIP_HEIGHT },
  column: { flex: 1, alignItems: 'center', paddingTop: BAR_TOP },
  track: { width: 30, height: BAR, borderRadius: 10, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: 'rgba(255,255,255,0.09)' },
  fill: { width: '100%', borderRadius: 10, overflow: 'hidden' },
  flash: { backgroundColor: '#FFFFFF' },
  dots: { marginTop: 10, gap: DOT_GAP },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: '#FFFFFF' },
  letter: { color: '#FFFFFF', fontSize: 12, lineHeight: 16, fontWeight: '800', marginTop: 4 },
});
