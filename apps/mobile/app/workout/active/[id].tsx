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
  type ScrollViewInstance,
} from 'react-native';
import Animated, { Easing, FadeInDown, FadeOut, Keyframe, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addSet, completeSet, discardSession, endRest, finishSession, getSession, type LoggedSet, type SessionRecord } from '@/src/data/db';
import { formatClock } from '@/src/data/dates';
import { endWorkoutLiveActivity, syncWorkoutLiveActivity } from '@/src/liveActivities/workoutLive';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { useUiStore } from '@/src/state/ui';
import { wallClockMs } from '@/src/time';
import { Backdrop, ChapterRail, StageCTA, StageError, StageLink, leaveStage, useStageMetrics } from '@/src/ui/cinematic';
import { Icon } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';
import { exerciseVideo } from '@/src/ui/photos';
import {
  CountdownBeat,
  Glyph,
  RestBeat,
  WorkBeat,
  SetEntry,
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
import { volumeLine } from '@/src/ui/workout/spark';
import { useWorkoutVoice, VoiceToggle } from '@/src/voice';

const settleIn = Easing.bezier(0.16, 1, 0.3, 1);

// Web uses a preset: Reanimated web leaves custom entering keyframes absolutely positioned.
const titleIn =
  Platform.OS === 'web'
    ? FadeInDown.duration(480).easing(settleIn)
    : new Keyframe({
        0: { opacity: 0, transform: [{ translateY: 22 }] },
        100: { opacity: 1, transform: [{ translateY: 0 }], easing: settleIn },
      }).duration(520);

const LEAD_IN_MS = 3000;
/** A set clock older than this means the athlete walked away; ask for a fresh start instead of showing it. */
const STALE_MS = 10 * 60_000;
const MAX_RAIL = 8;
/** Longer ago than any workout lasts: it is being written down for an earlier day, without clocks, rests or the voice. */
const EARLIER_MS = 20 * 60 * 60_000;

const beganEarlier = (session: SessionRecord, now: number) => now - Date.parse(session.startedAt) > EARLIER_MS;

type Phase = 'loading' | 'ready' | 'countdown' | 'work' | 'confirm' | 'rest' | 'done';

export default function ActiveWorkout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, dual, gutter, column, titleSize } = useStageMetrics();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, profile, coachWatch } = useApp();
  const draftWeight = useUiStore((state) => state.draftWeight);
  const draftReps = useUiStore((state) => state.draftReps);
  const setDraft = useUiStore((state) => state.setDraft);
  const [session, setSession] = useState<SessionRecord | null | undefined>(undefined);
  const [now, setNow] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [startedSet, setStartedSet] = useState<{ id: string; at: number } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [focused, setFocused] = useState(true);
  const leadIn = useRef(false);
  const prefilled = useRef<string | undefined>(undefined);
  const scroller = useRef<ScrollViewInstance>(null);
  const announced = useRef<string | undefined>(undefined);
  const dim = useSharedValue(0);
  const unit = (profile?.weightUnit ?? (profile?.unitSystem === 'imperial' ? 'lb' : 'kg')) === 'lb' ? 'imperial' : 'metric';

  const load = useCallback(() => {
    if (!db || !id) return;
    getSession(db, String(id)).then((row) => {
      setSession(row);
      if (row && !leadIn.current) {
        leadIn.current = true;
        const at = wallClockMs();
        const first = currentBlock(row)?.sets.find((set) => !set.completedAt);
        const untouched = row.exercises.every((exercise) => exercise.sets.every((set) => !set.completedAt));
        // Only a session that was just started gets the 3-2-1; resuming one waits for "Start set".
        if (first && untouched && at - Date.parse(row.startedAt) < 60_000) setStartedSet({ id: first.id, at: at + LEAD_IN_MS });
      }
      if (row && !beganEarlier(row, wallClockMs())) syncWorkoutLiveActivity(row, 0);
    });
  }, [db, id]);
  useFocusEffect(
    useCallback(() => {
      load();
      setFocused(true);
      return () => setFocused(false);
    }, [load]),
  );
  useEffect(() => {
    const kick = setTimeout(() => setNow(wallClockMs()), 0);
    const timer = setInterval(() => setNow(wallClockMs()), 1000);
    return () => {
      clearTimeout(kick);
      clearInterval(timer);
    };
  }, []);

  const earlier = !!session && beganEarlier(session, now);
  const block = currentBlock(session);
  const nextSet = block?.sets.find((set) => !set.completedAt);
  const index = session ? session.exercises.findIndex((exercise) => exercise.id === block?.id) + 1 : 0;
  const remaining = session?.restDeadline && !earlier ? restRemaining(session.restDeadline, now) : 0;
  const resting = remaining > 0;

  useEffect(() => {
    if (!session || earlier) return;
    syncWorkoutLiveActivity(session, resting ? 1_000 : 15_000);
  }, [session, now, resting, earlier]);
  const restTotal = lastCompleted(session)?.block.restSeconds ?? block?.restSeconds ?? 0;
  const totalLogged = session?.exercises.reduce((sum, exercise) => sum + exercise.sets.filter((set) => set.completedAt).length, 0) ?? 0;
  // A set's clock starts when its rest runs out, so the next set is already live the moment "Go." lands.
  const setStart = !nextSet
    ? null
    : startedSet?.id === nextSet.id
      ? startedSet.at
      : totalLogged > 0
        ? (session?.restDeadline ?? null)
        : null;
  const setElapsed = setStart && now ? Math.max(0, Math.floor((now - setStart) / 1000)) : 0;
  const hold = block?.measure === 'seconds' ? block.repHigh : undefined;
  const phase: Phase =
    !session || !block || !now
      ? 'loading'
      : !nextSet
        ? 'done'
        : earlier || confirming === nextSet.id
          ? 'confirm'
          : resting
            ? 'rest'
            : setStart == null || now - setStart > STALE_MS
              ? 'ready'
              : now < setStart
                ? 'countdown'
                : hold && setElapsed >= hold
                  ? 'confirm'
                  : 'work';
  const count = phase === 'countdown' && setStart ? Math.ceil((setStart - now) / 1000) : 0;
  const video = block ? exerciseVideo(block.exerciseId, profile?.sex) : null;
  const bodyweight = isBodyweight(block);
  const logged = block?.sets.filter((set) => set.completedAt).length ?? 0;
  const chapters = session?.exercises.map((exercise) => ({ id: exercise.id, label: blockMuscle(exercise) ?? exercise.name })) ?? [];
  const volume = block ? volumeLine(block.sets, unit) : null;
  const voice = useWorkoutVoice({
    session: earlier ? null : session,
    phase,
    block,
    nextSet,
    restOwner: lastCompleted(session)?.block,
    restRemaining: remaining,
    restTotal,
    setElapsed,
    unit,
    bodyweight,
    draftWeight,
  });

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
    if (!block || !nextSet || prefilled.current === nextSet.id) return;
    prefilled.current = nextSet.id;
    setDraft(repeatWeight, repeatReps || String(block.repHigh));
  }, [block, nextSet, repeatWeight, repeatReps, setDraft]);

  useEffect(() => {
    dim.value = withTiming(phase === 'rest' ? 1 : 0, { duration: 700 });
  }, [phase, dim]);
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value * 0.22 }));

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      scroller.current?.scrollToEnd({ animated: true });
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
      restDeadline: earlier ? null : restDeadline(wallClockMs(), block.restSeconds),
    });
    void sense.play('success');
    if (!earlier) voice.logged(reps, weightKg);
    setError(null);
    setConfirming(null);
    Keyboard.dismiss();
    load();
  }

  /** Stops the clock and opens the quick check: numbers are prefilled, so a matching set is one more tap. */
  function finishSet(held = setElapsed) {
    if (!block || !nextSet) return;
    if (block.measure === 'seconds') setDraft(useUiStore.getState().draftWeight, String(Math.max(1, held)));
    setConfirming(nextSet.id);
  }

  function startSet() {
    if (!nextSet) return;
    const at = wallClockMs();
    setStartedSet({ id: nextSet.id, at });
    setNow(at);
    void sense.play('tap');
  }

  function keepGoing() {
    setConfirming(null);
    if (hold) startSet();
  }

  async function skipRest() {
    if (!db || !session) return;
    const at = wallClockMs();
    voice.skipped();
    await endRest(db, session.id, at);
    setNow(at);
    load();
  }

  function finish() {
    if (!db || !session) return;
    void sense.play('warn');
    Alert.alert('Finish workout?', 'Your completed sets will be saved.', [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Discard workout', style: 'destructive', onPress: discard },
      {
        text: 'Finish',
        onPress: async () => {
          await finishSession(db, session.id);
          coachWatch('workout');
          voice.finished();
          endWorkoutLiveActivity(false);
          void sense.play('success');
          router.replace(`/workout/summary/${session.id}`);
        },
      },
    ]);
  }

  function discard() {
    if (!session) return;
    void sense.play('warn');
    Alert.alert('Discard this workout?', 'Logged sets in this session will be hidden.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: async () => {
          if (!db) return;
          await discardSession(db, session.id);
          voice.discarded();
          endWorkoutLiveActivity(true);
          router.replace('/(tabs)/train');
        },
      },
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

  const lead = dual ? width * 0.5 : 0;
  const titleType = { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.06), letterSpacing: -titleSize * 0.035 };
  const nameType = { fontSize: Math.round(titleSize * 0.66), lineHeight: Math.round(titleSize * 0.74), letterSpacing: -titleSize * 0.02 };
  const eyebrowLine = session ? `Exercise ${index} of ${session.exercises.length} · ${session.label}` : '';
  const track =
    block ? (
      <SetTrack
        sets={block.sets}
        currentId={nextSet?.id}
        unit={unit}
        measure={block.measure}
        bodyweight={bodyweight}
        onOpen={editSet}
        onAdd={add}
      />
    ) : null;

  return (
    <View style={styles.root}>
      {block ? <Backdrop full photo={blockPhoto(block)} sex={profile?.sex} video={video} playing={focused && phase !== 'done'} /> : null}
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
            <VoiceToggle />
            <PressScale accessibilityRole="button" accessibilityLabel="Finish or discard" onPress={finish} hitSlop={8} style={styles.end}>
              <Text style={[styles.endText, { color: theme.primary }]}>End</Text>
            </PressScale>
          </View>
        </View>

        <ScrollView
          ref={scroller}
          style={styles.fill}
          contentContainerStyle={[styles.body, { paddingLeft: gutter + lead, paddingRight: gutter }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          bounces={phase === 'confirm'}
        >
          <View style={{ width: '100%', maxWidth: column }}>
            {session === null ? (
              <View>
                <Text style={[styles.eyebrow, { color: theme.primary }]}>Workout</Text>
                <Text accessibilityRole="header" style={[styles.title, titleType]}>
                  That workout was not found.
                </Text>
              </View>
            ) : null}

            {session && block ? (
              <Animated.View key={`${phase}-${nextSet?.id ?? 'done'}-${block.id}`} entering={beatIn} exiting={FadeOut.duration(140)}>
                {phase === 'ready' || phase === 'loading' ? (
                  <>
                    <Animated.View key={block.id} entering={titleIn}>
                      <Text numberOfLines={1} style={[styles.eyebrow, { color: theme.primary }]}>
                        {eyebrowLine}
                      </Text>
                      <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, titleType]}>
                        {block.name}
                      </Text>
                    </Animated.View>
                    <View style={styles.metaRow}>
                      <Text numberOfLines={2} style={styles.meta}>
                        {`${block.targetSets} sets · ${targetRange(block)} ${block.measure} · ${block.restSeconds}s rest`}
                        {volume ? ` · ${volume}` : ''}
                      </Text>
                      <PressScale accessibilityRole="button" accessibilityLabel={`Swap ${block.name}`} onPress={swap} hitSlop={6} scaleTo={0.94} style={styles.chip}>
                        <Glyph name="swap" color={theme.primary} size={14} />
                        <Text style={[styles.chipText, { color: theme.primary }]}>Swap</Text>
                      </PressScale>
                    </View>
                    {track}
                  </>
                ) : phase === 'countdown' && nextSet ? (
                  <>
                    <CountdownBeat count={count} caption={`Set ${nextSet.setIndex} of ${block.sets.length}`} />
                    <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, nameType]}>
                      {block.name}
                    </Text>
                    {track}
                  </>
                ) : phase === 'work' && nextSet ? (
                  <>
                    <WorkBeat
                      key={`work-${nextSet.id}-${setStart}`}
                      label={`Set ${nextSet.setIndex} of ${block.sets.length}`}
                      elapsed={setElapsed}
                      hold={hold}
                      cue={focused}
                      caption={
                        hold
                          ? `Hold ${hold}s${draftWeight && !bodyweight ? ` · ${draftWeight} ${unitLabel(unit)}` : ''}`
                          : `${targetRange(block)} reps${draftWeight && !bodyweight ? ` · ${draftWeight} ${unitLabel(unit)}` : ''}`
                      }
                    />
                    <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, nameType]}>
                      {block.name}
                    </Text>
                    {track}
                  </>
                ) : phase === 'confirm' && nextSet ? (
                  <View style={styles.sheet}>
                    <View style={styles.sheetHead}>
                      <View style={[styles.doneBadge, { backgroundColor: theme.primary }]}>
                        <Glyph name="check" color={theme.onPrimary} size={14} weight={3} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.sheetTitle} numberOfLines={1}>
                          Set {nextSet.setIndex} {earlier ? `of ${block.sets.length}` : 'done'}{setElapsed && !earlier ? ` · ${formatClock(hold ? Math.min(setElapsed, hold) : setElapsed)}` : ''}
                        </Text>
                        <Text style={styles.sheetSub} numberOfLines={1}>
                          {block.name} · {bodyweight ? `how many ${block.measure}?` : 'confirm your numbers'}
                        </Text>
                      </View>
                    </View>
                    <SetEntry
                      weight={draftWeight}
                      reps={draftReps}
                      onWeight={(value) => setDraft(value, useUiStore.getState().draftReps)}
                      onReps={(value) => setDraft(useUiStore.getState().draftWeight, value)}
                      unit={unit}
                      measure={block.measure}
                      target={targetRange(block)}
                      showWeight={!bodyweight}
                    />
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
                    {earlier ? track : null}
                  </View>
                ) : phase === 'rest' && session.restDeadline ? (
                  <>
                    <RestBeat
                      key={session.restDeadline}
                      deadline={session.restDeadline}
                      remaining={remaining}
                      total={restTotal}
                      caption={nextSet ? (nextSet.setIndex === 1 ? `Up next: ${block.name}` : `Set ${nextSet.setIndex} up next`) : 'Final set logged'}
                      onOpen={() => router.push('/workout/rest')}
                    />
                    <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, nameType]}>
                      {block.name}
                    </Text>
                    {track}
                  </>
                ) : phase === 'done' ? (
                  <>
                    <Text style={[styles.eyebrow, { color: theme.primary }]}>All sets logged</Text>
                    <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, nameType]}>
                      {block.name}
                    </Text>
                    <Text style={styles.finale}>Review the summary to save this session, or add a set to keep going.</Text>
                    {track}
                  </>
                ) : null}
              </Animated.View>
            ) : null}
          </View>
        </ScrollView>

        <View style={{ paddingLeft: gutter + lead, paddingRight: gutter, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 16) }}>
          <View style={{ width: '100%', maxWidth: column }}>
            <StageError message={error ?? undefined} />
            {session && nextSet && phase !== 'loading' && phase !== 'done' ? (
              <>
                <StageCTA
                  id={`${phase}-${nextSet.id}`}
                  tone={phase === 'rest' || phase === 'countdown' ? 'skip' : 'commit'}
                  label={
                    phase === 'ready'
                      ? `Start set ${nextSet.setIndex}`
                      : phase === 'countdown'
                        ? 'Start now'
                        : phase === 'work'
                          ? hold
                            ? 'End hold early'
                            : `Done · log set ${nextSet.setIndex}`
                          : phase === 'confirm'
                            ? earlier
                              ? 'Save set'
                              : `Save · rest ${block?.restSeconds ?? 0}s`
                            : `Skip rest · start set ${nextSet.setIndex}`
                  }
                  onPress={
                    phase === 'ready' || phase === 'countdown'
                      ? startSet
                      : phase === 'work'
                        ? () => finishSet()
                        : phase === 'confirm'
                          ? log
                          : skipRest
                  }
                />
                {phase === 'confirm' && !earlier ? <StageLink label={hold ? 'Redo the hold' : 'Back to the clock'} onPress={keepGoing} /> : null}
              </>
            ) : null}
            {session && phase === 'done' ? <StageCTA id="summary" label="Review summary" onPress={finish} /> : null}
            {session === null ? <StageCTA id="missing" label="Back to your plan" tone="skip" onPress={() => router.replace('/(tabs)/train')} /> : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Compact set progress: logged sets fill lime, the live one is outlined, logged pills open the editor. */
function SetTrack({
  sets,
  currentId,
  unit,
  measure,
  bodyweight,
  onOpen,
  onAdd,
}: {
  sets: LoggedSet[];
  currentId?: string;
  unit: 'metric' | 'imperial';
  measure: 'reps' | 'seconds';
  bodyweight: boolean;
  onOpen: (set: LoggedSet) => void;
  onAdd: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.track}>
      {sets.map((set) => {
        const done = !!set.completedAt;
        const live = set.id === currentId;
        const effort = measure === 'seconds' ? `${set.reps ?? 0}s` : String(set.reps ?? 0);
        const figure = weightFigure(set.weightKg, unit, bodyweight);
        return (
          <PressScale
            key={set.id}
            accessibilityRole="button"
            accessibilityLabel={done ? `Set ${set.setIndex}, ${figure} ${effort}. Edit` : `Set ${set.setIndex}${live ? ', current' : ''}`}
            disabled={!done}
            onPress={() => onOpen(set)}
            scaleTo={0.94}
            style={[
              styles.pill,
              done ? { backgroundColor: theme.primary, borderColor: theme.primary } : null,
              live ? { borderColor: theme.primary, backgroundColor: 'rgba(199,255,50,0.14)' } : null,
            ]}
          >
            <Text numberOfLines={1} style={[styles.pillText, done ? { color: theme.onPrimary } : live ? { color: theme.primary } : null]}>
              {done ? (figure === 'BW' ? `× ${effort}` : `${figure} × ${effort}`) : live ? `Set ${set.setIndex}` : String(set.setIndex)}
            </Text>
          </PressScale>
        );
      })}
      <PressScale accessibilityRole="button" accessibilityLabel="Add set" onPress={onAdd} scaleTo={0.9} hitSlop={4} style={styles.addPill}>
        <Glyph name="plus" color="#FFFFFF" size={14} />
      </PressScale>
    </View>
  );
}

const beatIn =
  Platform.OS === 'web'
    ? FadeInDown.duration(360).easing(settleIn)
    : new Keyframe({
        0: { opacity: 0, transform: [{ translateY: 18 }] },
        100: { opacity: 1, transform: [{ translateY: 0 }], easing: settleIn },
      }).duration(420);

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
  body: { flexGrow: 1, justifyContent: 'flex-end', paddingTop: 12 },
  eyebrow: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 8 },
  title: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontStyle: 'italic',
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 14,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  meta: { flex: 1, color: 'rgba(255,255,255,0.78)', fontSize: 15, lineHeight: 20 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 13, borderRadius: 17, ...glass },
  chipText: { fontSize: 13, fontWeight: '800' },
  repeat: { alignSelf: 'flex-start', marginTop: 12, backgroundColor: 'rgba(255,255,255,0.06)' },
  repeatText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  repeatDetail: { color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  finale: { color: 'rgba(255,255,255,0.74)', fontSize: 15, lineHeight: 21, marginTop: 6 },
  track: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16 },
  pill: {
    flex: 1,
    minWidth: 0,
    height: 38,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  pillText: { color: 'rgba(255,255,255,0.5)', fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  addPill: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center', ...glass },
  sheet: {
    borderRadius: 30,
    padding: 14,
    gap: 12,
    backgroundColor: 'rgba(10,12,12,0.86)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, paddingTop: 2 },
  doneBadge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  sheetTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  sheetSub: { color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '600', marginTop: 1 },
});
