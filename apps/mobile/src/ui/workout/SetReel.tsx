import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, type ImageSourcePropType, type ScrollViewInstance } from 'react-native';
import Animated, { Easing, ZoomIn, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import type { LoggedSet } from '../../data/db';
import { useStageMetrics } from '../cinematic/metrics';
import { PressScale, enterRight } from '../motion';
import { useTheme } from '../theme';
import { Glyph } from './Glyph';
import { effortText, unitLabel, weightFigure, type Units } from './session';

const GAP = 10;
const MIN_FRAME = 108;

type Shared = {
  unit: Units;
  measure: 'reps' | 'seconds';
  /** Planned range for the effort, e.g. "8–12". */
  target: string;
  bodyweight: boolean;
  /** What the entry fields hold right now; the live frame mirrors it. */
  draft: { weight: string; reps: string };
  onOpen: (set: LoggedSet) => void;
  /** Exercise still for the live / logged frames. */
  still?: ImageSourcePropType;
};

type SetReelProps = Shared & {
  sets: LoggedSet[];
  /** The open set the log button completes next. */
  currentId?: string;
  onAdd: () => void;
};

/** Sets as a film strip: logged frames carry the numbers, the live frame glows, open frames wait in shadow. */
export function SetReel({ sets, currentId, onAdd, ...shared }: SetReelProps) {
  const theme = useTheme();
  const { compact } = useStageMetrics();
  const scroller = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const logged = sets.filter((set) => set.completedAt).length;
  const frameHeight = compact ? 118 : 132;
  // Frames fill the row while they fit; past that a sliver of the next frame shows the strip scrolls.
  const roomFor = Math.min(4, Math.max(1, Math.floor((width + GAP) / (MIN_FRAME + GAP))));
  const scrolls = sets.length > roomFor;
  const across = scrolls ? roomFor + 0.35 : Math.max(sets.length, Math.min(3, roomFor));
  const gaps = scrolls ? roomFor : across - 1;
  const frameWidth = width ? (width - gaps * GAP) / across : 0;
  const currentIndex = sets.findIndex((set) => set.id === currentId);

  useEffect(() => {
    if (!frameWidth || !scrolls || currentIndex < 0) return;
    scroller.current?.scrollTo({ x: Math.max(0, currentIndex * (frameWidth + GAP) - (width - frameWidth) / 2), animated: true });
  }, [currentIndex, frameWidth, width, scrolls]);

  return (
    <View>
      <View style={styles.head}>
        <Text style={styles.headLabel}>Sets</Text>
        <Text accessibilityLabel={`${logged} of ${sets.length} logged`} style={styles.headCount}>
          <Text style={{ color: theme.primary }}>{logged}</Text>/{sets.length}
        </Text>
        <View style={styles.flex} />
        <PressScale accessibilityRole="button" accessibilityLabel="Add set" onPress={onAdd} hitSlop={6} scaleTo={0.94} style={styles.add}>
          <Glyph name="plus" color={theme.primary} size={13} weight={2.8} />
          <Text style={[styles.addText, { color: theme.primary }]}>Add set</Text>
        </PressScale>
      </View>
      <View onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))} style={{ minHeight: frameHeight }}>
        {frameWidth ? (
          <ScrollView
            ref={scroller}
            horizontal
            scrollEnabled={scrolls}
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={frameWidth + GAP}
            contentContainerStyle={styles.strip}
          >
            {sets.map((set, index) => (
              <SetFrame
                key={set.id}
                index={index}
                set={set}
                state={set.completedAt ? 'done' : set.id === currentId ? 'now' : 'open'}
                width={frameWidth}
                height={frameHeight}
                {...shared}
              />
            ))}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}

type FrameState = 'done' | 'now' | 'open';

function SetFrame({
  set,
  state,
  width,
  height,
  index,
  unit,
  measure,
  target,
  bodyweight,
  draft,
  still,
  onOpen,
}: Shared & { set: LoggedSet; state: FrameState; width: number; height: number; index: number }) {
  const theme = useTheme();
  const typedWeight = draft.weight.trim();
  const typedReps = draft.reps.trim();

  let figure: string;
  let figureUnit: string | null = null;
  let effort: string;
  if (state === 'done') {
    figure = weightFigure(set.weightKg, unit, bodyweight);
    figureUnit = figure === 'BW' ? null : unitLabel(unit);
    effort = effortText(set.reps ?? 0, measure);
  } else if (state === 'now') {
    const unloaded = bodyweight && (!typedWeight || Number(typedWeight) === 0);
    figure = unloaded ? 'BW' : typedWeight || '—';
    figureUnit = typedWeight && !unloaded ? unitLabel(unit) : null;
    effort = typedReps ? effortText(typedReps, measure) : `${target} ${measure}`;
  } else {
    figure = target;
    effort = measure;
  }

  const big = width >= 110 ? 34 : 28;
  const size = state === 'open' ? big - 8 : figure.length >= 5 ? big - 7 : figure.length === 4 ? big - 4 : big;
  const spokenUnit = unit === 'imperial' ? 'pounds' : 'kilograms';
  const label =
    state === 'done'
      ? `Set ${set.setIndex}, logged, ${figure === 'BW' ? 'bodyweight' : `${figure} ${spokenUnit}`}, ${set.reps ?? 0} ${measure}. Edit set.`
      : state === 'now'
        ? `Set ${set.setIndex}, up now. Edit set.`
        : `Set ${set.setIndex}, open, ${target} ${measure}. Edit set.`;
  const showStill = !!still && state !== 'open';

  return (
    <Animated.View entering={enterRight(index)}>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={label}
        sense="select"
        onPress={() => onOpen(set)}
        scaleTo={0.95}
        style={[styles.frame, { width, height }, state === 'done' ? styles.done : state === 'now' ? styles.now : styles.open]}
      >
        {showStill ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Image source={still} style={styles.still} resizeMode="cover" accessibilityIgnoresInvertColors />
            <View style={[StyleSheet.absoluteFill, state === 'now' ? styles.stillScrimNow : styles.stillScrimDone]} />
          </View>
        ) : null}
        {state === 'done' ? <View style={[styles.cap, { backgroundColor: theme.primary }]} /> : null}
        {state === 'now' ? <Breath color={theme.primary} /> : null}
        <View style={styles.frameTop}>
          <Text style={[styles.number, { color: state === 'done' ? theme.primary : state === 'now' ? '#FFFFFF' : 'rgba(255,255,255,0.38)' }]}>
            {String(set.setIndex).padStart(2, '0')}
          </Text>
          {state === 'done' ? (
            <Animated.View entering={ZoomIn.springify().damping(13)} style={[styles.check, { backgroundColor: theme.primary }]}>
              <Glyph name="check" color={theme.onPrimary} size={12} weight={3.4} />
            </Animated.View>
          ) : null}
          {state === 'now' ? (
            <View style={[styles.nowTag, { backgroundColor: theme.primary }]}>
              <Text style={[styles.nowText, { color: theme.onPrimary }]}>Now</Text>
            </View>
          ) : null}
        </View>
        <View>
          <Text
            numberOfLines={1}
            style={[
              styles.figure,
              { fontSize: size, lineHeight: Math.round(size * 1.12), letterSpacing: -size * 0.03 },
              { color: state === 'open' ? 'rgba(255,255,255,0.4)' : figure === '—' ? 'rgba(255,255,255,0.3)' : '#FFFFFF' },
            ]}
          >
            {figure}
            {figureUnit ? <Text style={[styles.figureUnit, { color: theme.primary }]}> {figureUnit}</Text> : null}
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.effort,
              state === 'now' && !typedReps ? styles.hint : null,
              { color: state === 'done' ? 'rgba(255,255,255,0.8)' : state === 'open' ? 'rgba(255,255,255,0.32)' : typedReps ? '#FFFFFF' : 'rgba(200,255,50,0.78)' },
            ]}
          >
            {effort}
          </Text>
        </View>
      </PressScale>
    </Animated.View>
  );
}

/** Slow lime pulse on the live frame's edge, so the set you're on reads at a glance. */
function Breath({ color }: { color: string }) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(pulse);
  }, [pulse]);

  const style = useAnimatedStyle(() => ({ opacity: 0.2 + pulse.value * 0.7 }));
  return <Animated.View pointerEvents="none" style={[styles.breath, { borderColor: color }, style]} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  headLabel: { color: 'rgba(255,255,255,0.56)', fontSize: 11, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase' },
  headCount: { color: 'rgba(255,255,255,0.56)', fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  addText: { fontSize: 13, fontWeight: '800' },
  strip: { gap: GAP },
  frame: { borderRadius: 24, borderWidth: 1, padding: 14, justifyContent: 'space-between', overflow: 'hidden' },
  done: { backgroundColor: 'rgba(200,255,50,0.1)', borderColor: 'rgba(200,255,50,0.42)' },
  now: {
    backgroundColor: 'rgba(200,255,50,0.16)',
    borderColor: 'rgba(200,255,50,0.55)',
    shadowColor: '#C8FF32',
    shadowOpacity: 0.4,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  open: { backgroundColor: 'rgba(14,14,14,0.72)', borderColor: 'rgba(255,255,255,0.12)' },
  still: { width: '100%', height: '100%' },
  stillScrimNow: { backgroundColor: 'rgba(0,0,0,0.55)' },
  stillScrimDone: { backgroundColor: 'rgba(0,0,0,0.62)' },
  cap: { position: 'absolute', top: 0, left: 0, right: 0, height: 3 },
  breath: { position: 'absolute', top: -1, left: -1, right: -1, bottom: -1, borderRadius: 24, borderWidth: 1.5 },
  frameTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 22, zIndex: 1 },
  number: { fontSize: 12, fontWeight: '800', letterSpacing: 1, fontVariant: ['tabular-nums'] },
  check: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  nowTag: { height: 18, borderRadius: 9, paddingHorizontal: 6, justifyContent: 'center' },
  nowText: { fontSize: 9, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase' },
  figure: { fontWeight: '800', fontVariant: ['tabular-nums'], zIndex: 1 },
  figureUnit: { fontSize: 12, fontWeight: '800', letterSpacing: 0.2 },
  effort: { fontSize: 15, fontWeight: '700', marginTop: 2, fontVariant: ['tabular-nums'], zIndex: 1 },
  hint: { fontSize: 13 },
});
