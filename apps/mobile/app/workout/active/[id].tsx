import { displayWeight, lbToKg, restDeadline, restRemaining } from '@flex/fitness-engine';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import Animated, { Easing, FadeInDown, Keyframe, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addSet, completeSet, discardSession, finishSession, getSession, type LoggedSet, type SessionRecord } from '@/src/data/db';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { useUiStore } from '@/src/state/ui';
import { wallClockMs } from '@/src/time';
import { Backdrop, ChapterRail, StageCTA, StageError, leaveStage, useStageMetrics } from '@/src/ui/cinematic';
import { Icon } from '@/src/ui/kit';
import { PressScale, enterUp } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';
import { stillSource } from '@/src/ui/photos';
import {
  Glyph,
  GoBeat,
  RestBeat,
  SetEntry,
  SetReel,
  blockMuscle,
  blockPhoto,
  currentBlock,
  effortText,
  isBodyweight,
  lastCompleted,
  targetRange,
  unitLabel,
  weightFigure,
} from '@/src/ui/workout';
import { setSpark, volumeLine } from '@/src/ui/workout/spark';

const settleIn = Easing.bezier(0.16, 1, 0.3, 1);

// Web uses a preset: Reanimated web leaves custom entering keyframes absolutely positioned.
const titleIn =
  Platform.OS === 'web'
    ? FadeInDown.duration(480).easing(settleIn)
    : new Keyframe({
        0: { opacity: 0, transform: [{ translateY: 22 }] },
        100: { opacity: 1, transform: [{ translateY: 0 }], easing: settleIn },
      }).duration(520);

const GO_CUE_MS = 4000;
const MAX_RAIL = 8;

export default function ActiveWorkout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height, dual, compact, gutter, column, titleSize } = useStageMetrics();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, profile } = useApp();
  const draftWeight = useUiStore((state) => state.draftWeight);
  const draftReps = useUiStore((state) => state.draftReps);
  const setDraft = useUiStore((state) => state.setDraft);
  const [session, setSession] = useState<SessionRecord | null | undefined>(undefined);
  const [now, setNow] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [fit, setFit] = useState({ reel: 0, entry: 0, footer: 0 });
  const scroller = useRef<ScrollViewInstance>(null);
  const columnY = useRef(0);
  const entryY = useRef(0);
  const announced = useRef<string | undefined>(undefined);
  const dim = useSharedValue(0);
  const unit = profile?.unitSystem ?? 'metric';

  const load = useCallback(() => {
    if (!db || !id) return;
    getSession(db, String(id)).then(setSession);
  }, [db, id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => {
    const kick = setTimeout(() => setNow(wallClockMs()), 0);
    const timer = setInterval(() => setNow(wallClockMs()), 1000);
    return () => {
      clearTimeout(kick);
      clearInterval(timer);
    };
  }, []);

  const block = currentBlock(session);
  const nextSet = block?.sets.find((set) => !set.completedAt);
  const index = session ? session.exercises.findIndex((exercise) => exercise.id === block?.id) + 1 : 0;
  const remaining = session?.restDeadline ? restRemaining(session.restDeadline, now) : 0;
  const resting = remaining > 0;
  const restTotal = lastCompleted(session)?.block.restSeconds ?? block?.restSeconds ?? 0;
  const sinceRest = session?.restDeadline ? now - session.restDeadline : Number.POSITIVE_INFINITY;
  const cue = !resting && !!nextSet && sinceRest >= 0 && sinceRest < GO_CUE_MS;
  const bodyweight = isBodyweight(block);
  const logged = block?.sets.filter((set) => set.completedAt).length ?? 0;
  const chapters = session?.exercises.map((exercise) => ({ id: exercise.id, label: blockMuscle(exercise) ?? exercise.name })) ?? [];
  const spark = block ? setSpark(logged, block.sets.length, block.name) : null;
  const volume = block ? volumeLine(block.sets, unit) : null;
  const still = block ? stillSource(blockPhoto(block), profile?.sex) : undefined;

  const previous = block?.sets.filter((set) => set.completedAt).at(-1);
  const repeatWeight = previous && !(bodyweight && !previous.weightKg) ? String(displayWeight(previous.weightKg ?? 0, unit)) : '';
  const repeatReps = previous?.reps ? String(previous.reps) : '';
  const canRepeat = !!nextSet && !!repeatReps && (draftWeight !== repeatWeight || draftReps !== repeatReps);

  const blockId = block?.id;
  const blockName = block?.name;
  useEffect(() => {
    if (!blockId || !blockName) return;
    if (announced.current && announced.current !== blockId) AccessibilityInfo.announceForAccessibility(`Next exercise: ${blockName}`);
    announced.current = blockId;
  }, [blockId, blockName]);

  useEffect(() => {
    dim.value = withTiming(resting ? 1 : 0, { duration: 700 });
  }, [resting, dim]);
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value * 0.45 }));

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      scroller.current?.scrollTo({ y: Math.max(0, columnY.current + entryY.current - 12), animated: true });
    });
    return () => subscription.remove();
  }, []);

  async function log() {
    if (!db || !session || !block || !nextSet) return;
    const reps = Number(draftReps);
    if (!Number.isInteger(reps) || reps < 0 || reps > 300) return setError('Enter a whole number of reps or seconds.');
    let weightKg = 0;
    if (draftWeight.trim()) {
      const parsed = Number(draftWeight);
      if (!Number.isFinite(parsed) || parsed < 0) return setError('Enter a weight of zero or more.');
      weightKg = unit === 'imperial' ? lbToKg(parsed) : parsed;
    }
    await completeSet(db, {
      setId: nextSet.id,
      sessionId: session.id,
      weightKg,
      reps,
      restDeadline: restDeadline(wallClockMs(), block.restSeconds),
    });
    void sense.play('success');
    setError(null);
    Keyboard.dismiss();
    scroller.current?.scrollTo({ y: 0, animated: true });
    load();
  }

  function finish() {
    if (!db || !session) return;
    void sense.play('warn');
    Alert.alert('Finish workout?', 'Your completed sets will be saved.', [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Finish', onPress: async () => { await finishSession(db, session.id); void sense.play('success'); router.replace(`/workout/summary/${session.id}`); } },
    ]);
  }

  function discard() {
    if (!session) return;
    void sense.play('warn');
    Alert.alert('Discard this workout?', 'Logged sets in this session will be hidden.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: async () => { if (!db) return; await discardSession(db, session.id); router.replace('/(tabs)/train'); } },
    ]);
  }

  function swap() {
    if (block) router.push({ pathname: '/workout/swap', params: { sessionExerciseId: block.id, sessionId: session?.id ?? '' } });
  }

  async function add() {
    if (db && block) {
      await addSet(db, block.id);
      load();
    }
  }

  function editSet(set: LoggedSet) {
    router.push({ pathname: '/workout/set/edit', params: { setId: set.id, sessionId: session?.id ?? '' } });
  }

  function measure(key: keyof typeof fit) {
    return (event: LayoutChangeEvent) => {
      const value = Math.round(event.nativeEvent.layout.height);
      setFit((current) => (Math.abs(current[key] - value) < 2 ? current : { ...current, [key]: value }));
    };
  }

  const lead = dual ? width * 0.5 : 0;
  const gap = compact ? 16 : 20;
  const topBar = insets.top + 6 + 48;
  const frame = Math.min(height * 0.64, width * 1.2);
  // On phones the title lands low on the photo so the athlete stays in frame, but never so low that
  // the reel and the entry fall behind the log button.
  const room = height - topBar - fit.footer - fit.reel - fit.entry - gap * 2;
  const heroMin = dual ? 0 : Math.max(compact ? 170 : 210, Math.min(Math.round(frame * (compact ? 0.8 : 0.86)) - topBar, room));
  const titleType = { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.06), letterSpacing: -titleSize * 0.035 };

  return (
    <View style={styles.root}>
      {block ? <Backdrop photo={blockPhoto(block)} /> : null}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim, dimStyle]} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <View style={{ paddingTop: insets.top + 6, paddingHorizontal: gutter }}>
          <View style={styles.topBar}>
            <PressScale accessibilityRole="button" accessibilityLabel="Back" onPress={leaveStage} hitSlop={8} style={styles.glassCircle}>
              <Icon name="back" color="#FFFFFF" />
            </PressScale>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.railSlot}>
              {block && chapters.length > 1 && chapters.length <= MAX_RAIL ? (
                <ChapterRail chapters={chapters} active={index - 1} step={{ index: logged - 1, count: block.sets.length }} />
              ) : null}
            </View>
            <PressScale accessibilityRole="button" accessibilityLabel="Finish or discard" onPress={finish} hitSlop={8} style={styles.end}>
              <Text style={[styles.endText, { color: theme.primary }]}>End</Text>
            </PressScale>
          </View>
        </View>

        <ScrollView
          ref={scroller}
          style={styles.fill}
          contentContainerStyle={[styles.body, { paddingLeft: gutter + lead, paddingRight: gutter, justifyContent: dual ? 'flex-end' : 'flex-start' }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View onLayout={(event) => (columnY.current = event.nativeEvent.layout.y)} style={{ width: '100%', maxWidth: column }}>
            {session === null ? (
              <View style={[styles.hero, { minHeight: heroMin }]}>
                <Text style={[styles.eyebrow, { color: theme.primary }]}>Workout</Text>
                <Text accessibilityRole="header" style={[styles.title, titleType]}>
                  That workout was not found.
                </Text>
              </View>
            ) : null}

            {session && block ? (
              <>
                <View style={[styles.hero, { minHeight: heroMin }]}>
                  {resting && session.restDeadline ? (
                    <RestBeat
                      key={session.restDeadline}
                      deadline={session.restDeadline}
                      remaining={remaining}
                      total={restTotal}
                      caption={nextSet ? `Set ${nextSet.setIndex} up next` : 'Final set logged'}
                      onOpen={() => router.push('/workout/rest')}
                    />
                  ) : cue && nextSet ? (
                    <GoBeat key={`go-${session.restDeadline}`} caption={`Set ${nextSet.setIndex} · ${block.name}`} />
                  ) : null}
                  <Animated.View key={block.id} entering={titleIn}>
                    <Text numberOfLines={1} style={[styles.eyebrow, { color: theme.primary }]}>
                      Exercise {index} of {session.exercises.length} · {session.label}
                    </Text>
                    <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, titleType]}>
                      {block.name}
                    </Text>
                    <View style={styles.metaRow}>
                      <Text numberOfLines={2} style={styles.meta}>
                        {`${block.targetSets} sets · ${block.repLow}–${block.repHigh} ${block.measure} · ${block.restSeconds}s rest`}
                        {volume ? ` · ${volume}` : ''}
                      </Text>
                      <PressScale accessibilityRole="button" accessibilityLabel={`Swap ${block.name}`} onPress={swap} hitSlop={6} scaleTo={0.94} style={styles.chip}>
                        <Glyph name="swap" color={theme.primary} size={14} />
                        <Text style={[styles.chipText, { color: theme.primary }]}>Swap</Text>
                      </PressScale>
                    </View>
                    {spark && !resting && !cue ? (
                      <Animated.Text key={`spark-${logged}`} entering={FadeInDown.duration(360)} style={styles.spark}>
                        {spark.split('*').map((part, partIndex) =>
                          partIndex % 2 ? (
                            <Text key={partIndex} style={{ color: theme.primary, fontWeight: '800' }}>
                              {part}
                            </Text>
                          ) : (
                            part
                          ),
                        )}
                      </Animated.Text>
                    ) : null}
                  </Animated.View>
                </View>

                <View onLayout={measure('reel')} style={{ marginTop: gap }}>
                  <SetReel
                    sets={block.sets}
                    currentId={nextSet?.id}
                    unit={unit}
                    measure={block.measure}
                    target={targetRange(block)}
                    bodyweight={bodyweight}
                    draft={{ weight: draftWeight, reps: draftReps }}
                    still={still}
                    onOpen={editSet}
                    onAdd={add}
                  />
                </View>

                {nextSet ? (
                  <Animated.View entering={enterUp(2)} onLayout={(event) => (entryY.current = event.nativeEvent.layout.y)} style={{ marginTop: gap }}>
                    <View onLayout={measure('entry')}>
                      <SetEntry
                        weight={draftWeight}
                        reps={draftReps}
                        onWeight={(value) => setDraft(value, useUiStore.getState().draftReps)}
                        onReps={(value) => setDraft(useUiStore.getState().draftWeight, value)}
                        unit={unit}
                        measure={block.measure}
                        target={targetRange(block)}
                      />
                    </View>
                    {canRepeat && previous ? (
                      <PressScale
                        accessibilityRole="button"
                        accessibilityLabel={`Same as set ${previous.setIndex}`}
                        onPress={() => setDraft(repeatWeight, repeatReps)}
                        scaleTo={0.95}
                        style={[styles.chip, styles.repeat]}
                      >
                        <Glyph name="repeat" color={theme.primary} size={14} />
                        <Text style={styles.repeatText}>Same as set {previous.setIndex}</Text>
                        <Text style={styles.repeatDetail}>
                          {weightFigure(previous.weightKg, unit, bodyweight)}
                          {repeatWeight ? ` ${unitLabel(unit)}` : ''} {effortText(previous.reps ?? 0, block.measure)}
                        </Text>
                      </PressScale>
                    ) : null}
                  </Animated.View>
                ) : (
                  <View style={{ marginTop: gap }}>
                    <Text style={[styles.eyebrow, { color: theme.primary }]}>All sets logged</Text>
                    <Text style={styles.finale}>Review the summary to save this session, or add a set to keep going.</Text>
                  </View>
                )}

                <View style={styles.coda}>
                  <Text style={styles.saved}>Session saved</Text>
                  <PressScale accessibilityRole="button" onPress={discard} hitSlop={8}>
                    <Text style={[styles.discard, { color: theme.warning }]}>Discard workout</Text>
                  </PressScale>
                </View>
              </>
            ) : null}
          </View>
        </ScrollView>

        <View onLayout={measure('footer')} style={{ paddingLeft: gutter + lead, paddingRight: gutter, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16) }}>
          <View style={{ width: '100%', maxWidth: column }}>
            <StageError message={error ?? undefined} />
            {session ? (
              <StageCTA
                id={nextSet?.id ?? 'summary'}
                label={nextSet ? `Log set ${nextSet.setIndex}` : 'Review summary'}
                onPress={nextSet ? () => { void log(); } : finish}
              />
            ) : null}
            {session === null ? <StageCTA id="missing" label="Back to Train" tone="skip" onPress={() => router.replace('/(tabs)/train')} /> : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const glass = {
  backgroundColor: 'rgba(0,0,0,0.38)',
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: 'rgba(255,255,255,0.24)',
} as const;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  fill: { flex: 1 },
  dim: { backgroundColor: '#000000' },
  topBar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 8 },
  glassCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', ...glass },
  railSlot: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  end: { height: 36, minWidth: 58, paddingHorizontal: 14, borderRadius: 18, alignItems: 'center', justifyContent: 'center', ...glass },
  endText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.2 },
  body: { flexGrow: 1, paddingBottom: 12 },
  hero: { justifyContent: 'flex-end', paddingTop: 12 },
  eyebrow: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 8 },
  title: {
    color: '#FFFFFF',
    fontWeight: '800',
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 14,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  meta: { flex: 1, color: 'rgba(255,255,255,0.74)', fontSize: 15, lineHeight: 20 },
  spark: {
    marginTop: 14,
    color: 'rgba(255,255,255,0.82)',
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    maxWidth: 340,
  },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 13, borderRadius: 17, ...glass },
  chipText: { fontSize: 13, fontWeight: '800' },
  repeat: { alignSelf: 'flex-start', marginTop: 12, backgroundColor: 'rgba(255,255,255,0.06)' },
  repeatText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  repeatDetail: { color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  finale: { color: 'rgba(255,255,255,0.74)', fontSize: 15, lineHeight: 21 },
  coda: { alignItems: 'center', marginTop: 26 },
  saved: { color: 'rgba(255,255,255,0.45)', fontSize: 12.5, fontWeight: '600' },
  discard: { fontSize: 13, fontWeight: '700', paddingVertical: 8 },
});
