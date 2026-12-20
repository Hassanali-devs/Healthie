import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { displaySpeed, mphToKmh, speedToKmh } from '@flex/fitness-engine';
import { EffortGraph, effortColor, effortName } from '@/src/run/components/EffortGraph';
import { getRunPrefs, saveRunPrefs } from '@/src/run/db';
import { formatSpeed, speedUnit } from '@/src/run/metrics';
import { RunHeroPage } from '@/src/run/components/RunHeroPage';
import { RunMark } from '@/src/run/components/RunMark';
import { runScene } from '@/src/run/stills';
import { useRunStore } from '@/src/run/store';
import type { RunKind } from '@/src/run/types';
import { runTypeById } from '@/src/run/workouts/catalog';
import { buildWorkout, DEFAULT_EASY_KMH, describeBlocks, workoutSeconds } from '@/src/run/workouts/engine';
import { isBeginner, isGentle, runNotes } from '@/src/run/workouts/recommend';
import { getReadiness, readinessDue, readinessFlagged, saveReadiness } from '@/src/data/coachCare';
import { ReadinessQuestions, readinessComplete, type ReadinessAnswers } from '@/src/ui/coach/ReadinessQuestions';
import type { RunLength, RunType } from '@/src/run/workouts/types';
import { useRunner } from '@/src/run/workouts/useRunner';
import { useApp } from '@/src/state/app';
import { Card, Section, Segment } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';
import { TypedValue } from '@/src/ui/TypedValue';
import { unitsOf } from '@/src/units/prefs';

const LENGTHS: RunLength[] = ['short', 'standard', 'long'];

export default function RunWorkoutScreen() {
  const params = useLocalSearchParams<{ type?: string; kind?: string; length?: string }>();
  const type = runTypeById(params.type);
  const kind: RunKind = params.kind === 'indoor' ? 'indoor' : 'outdoor';
  if (!type || !type.kinds.includes(kind)) return <Redirect href="/run" />;
  const asked = LENGTHS.find((id) => id === params.length);
  return <Workout key={type.id} type={type} kind={kind} asked={asked} />;
}

function Workout({ type, kind, asked }: { type: RunType; kind: RunKind; /** The length the coach's pick opens at. */ asked?: RunLength }) {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const units = unitsOf(profile);
  const unit = units.distanceUnit;
  const configure = useRunStore((s) => s.configure);
  const indoor = kind === 'indoor';
  const { runner, runs, now, care } = useRunner();
  const beginner = isBeginner(runner);
  const gentle = isGentle(runner);
  const [length, setLength] = useState<RunLength>(asked ?? 'standard');
  const lengthTouched = useRef(false);
  const [check, setCheck] = useState<'ask' | 'flagged' | null>(null);
  const [answers, setAnswers] = useState<ReadinessAnswers>({ chestPain: null, dizzy: null, supervised: null });

  // A gentle start begins with the shortest version until they pick another.
  useEffect(() => {
    if (gentle && !asked && !lengthTouched.current) setLength('short');
  }, [gentle, asked]);
  const [easyKmh, setEasyKmh] = useState(DEFAULT_EASY_KMH);

  useEffect(() => {
    if (!db || !account || !indoor) return;
    let alive = true;
    void getRunPrefs(db, account.id).then((prefs) => {
      if (alive && prefs.easyKmh) setEasyKmh(prefs.easyKmh);
    });
    return () => {
      alive = false;
    };
  }, [db, account, indoor]);

  const workout = useMemo(() => buildWorkout(type, length, { beginner, gentle, easyKmh }), [type, length, beginner, gentle, easyKmh]);
  const steps = useMemo(() => describeBlocks(type, length, { beginner, gentle }), [type, length, beginner, gentle]);
  const notes = useMemo(() => runNotes(type, length, runner, runs, now), [type, length, runner, runs, now]);
  const minutes = Math.round(workoutSeconds(workout) / 60);
  // The part the run is about; plain runs and walks are one effort throughout.
  const main = workout.phases.find((phase) => phase.work) ?? workout.phases[0]!;
  const reps = main.reps ?? 1;
  // Fixed-speed workouts (walks) have nothing to scale.
  const scales = indoor && workout.phases.some((phase) => phase.effort !== 'walk') && !type.walking;

  const nudge = (direction: 1 | -1) => {
    const stepKmh = unit === 'mi' ? mphToKmh(0.1) : 0.1;
    setEasyKmh((value) => Math.max(4.5, Math.min(14, value + direction * stepKmh * 2)));
  };

  /** Hard sessions for a gentle start ask the readiness questions first. They inform; they never block. */
  const start = async () => {
    if (type.vigorous && gentle && db && account && care) {
      const readiness = await getReadiness(db, account.id);
      if (readinessDue(readiness, care.signature)) {
        setAnswers({ chestPain: null, dizzy: null, supervised: null });
        setCheck('ask');
        return;
      }
      if (readinessFlagged(readiness)) {
        setCheck('flagged');
        return;
      }
    }
    go();
  };

  const submitReadiness = async () => {
    if (!db || !account || !care || !readinessComplete(answers)) return;
    await saveReadiness(db, account.id, { ...answers, careSignature: care.signature });
    if (readinessFlagged(answers)) setCheck('flagged');
    else {
      setCheck(null);
      go();
    }
  };

  const go = () => {
    setCheck(null);
    const first = workout.phases[0]!;
    if (scales && db && account) void saveRunPrefs(db, account.id, { easyKmh });
    configure({
      goal: { kind: 'open', value: null },
      audioCues: true,
      paceGoalSecPerKm: null,
      routeVisible: true,
      kind,
      indoor: indoor ? { source: 'treadmill', speedKmh: first.kmh, inclinePct: first.inclinePct } : null,
      distanceUnit: unit,
      lengthUnit: units.lengthUnit,
      workout,
    });
    router.push('/run/countdown');
  };

  return (
    <RunHeroPage
      id="workout"
      tall
      photo={runScene(type, kind, profile?.sex)}
      aspect={3 / 4}
      focusY={0.3}
      eyebrow={type.term !== type.name ? type.term : undefined}
      title={type.name}
      subtitle={type.tagline}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/run'))}
      footer={
        <PressScale accessibilityRole="button" sense="commit" onPress={() => void start()} style={[styles.start, { backgroundColor: theme.primary }]}>
          <RunMark name="play" tone="white" size={18} style={{ tintColor: theme.onPrimary }} />
          <Text style={[styles.startText, { color: theme.onPrimary }]}>{type.walking ? 'Start walk' : 'Start run'}</Text>
        </PressScale>
      }
    >
      <StaggerItem index={0} style={styles.stats}>
        <Stat value={`${minutes} min`} label="Total time" />
        {reps > 1 ? <Stat value={`${reps}×`} label="Repeats" /> : null}
        <Stat value={effortName[main.effort]} label="Effort" />
      </StaggerItem>

      <Section title="How long" />
      <Segment
        options={LENGTHS.map((id) => type.lengths[id])}
        value={type.lengths[length]}
        onChange={(label) => {
          lengthTouched.current = true;
          setLength(LENGTHS.find((id) => type.lengths[id] === label) ?? 'standard');
        }}
      />

      <Section title="What you do" />
      <Card index={1} style={styles.plan}>
        {workout.phases.length > 1 ? <EffortGraph phases={workout.phases} height={72} /> : null}
        {steps.map((item, i) => (
          <View key={`${item.title}-${i}`} style={styles.step}>
            <View style={[styles.dot, { backgroundColor: effortColor[item.effort] }]} />
            <View style={styles.copy}>
              <Text style={[styles.strong, { color: theme.ink }]}>{item.title}</Text>
              <Text style={[styles.body, { color: theme.muted }]}>{item.detail}</Text>
            </View>
          </View>
        ))}
      </Card>

      {scales ? (
        <Card index={2} style={styles.speed}>
          <View>
            <Text style={[styles.strong, { color: theme.ink }]}>Your easy jog speed</Text>
            {workout.phases.length > 1 ? <Text style={[styles.body, { color: theme.muted }]}>The other parts adjust to it</Text> : null}
          </View>
          <View style={styles.stepper}>
            <PressScale accessibilityRole="button" accessibilityLabel="Slower" onPress={() => nudge(-1)} style={[styles.stepBtn, { backgroundColor: theme.cardMuted }]}>
              <Text style={[styles.stepGlyph, { color: theme.ink }]}>−</Text>
            </PressScale>
            <TypedValue
              value={displaySpeed(easyKmh, unit)}
              display={formatSpeed(easyKmh, unit)}
              unit={speedUnit(unit)}
              decimals={1}
              min={displaySpeed(4.5, unit)}
              max={displaySpeed(14, unit)}
              onCommit={(next) => setEasyKmh(Math.max(4.5, Math.min(14, speedToKmh(next, unit))))}
              accessibilityLabel="Easy jog speed"
              textStyle={[styles.speedValue, { color: theme.ink }]}
              unitStyle={[styles.speedUnit, { color: theme.muted }]}
            />
            <PressScale accessibilityRole="button" accessibilityLabel="Faster" onPress={() => nudge(1)} style={[styles.stepBtn, { backgroundColor: theme.cardMuted }]}>
              <Text style={[styles.stepGlyph, { color: theme.ink }]}>+</Text>
            </PressScale>
          </View>
        </Card>
      ) : null}

      {notes.map((note) => (
        <Card key={note.id} index={2}>
          <Text style={[styles.body, { color: theme.warning }]}>{note.text}</Text>
        </Card>
      ))}

      <Section title="How it should feel" />
      <Text style={[styles.body, { color: theme.muted }]}>{type.feel}</Text>
      <Section title="Good for" />
      <Text style={[styles.body, { color: theme.muted }]}>{type.goodFor}</Text>

      <Modal visible={check != null} transparent animationType="fade" onRequestClose={() => setCheck(null)}>
        <View style={styles.backdrop}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setCheck(null)} style={StyleSheet.absoluteFill} />
          <View style={[styles.sheet, { backgroundColor: theme.card }]}>
            {check === 'ask' ? (
              <>
                <Text style={[styles.sheetTitle, { color: theme.ink }]}>Quick check before a hard session</Text>
                <ReadinessQuestions answers={answers} onChange={setAnswers} />
                <PressScale
                  accessibilityRole="button"
                  disabled={!readinessComplete(answers)}
                  onPress={() => void submitReadiness()}
                  style={[styles.sheetButton, { backgroundColor: theme.primary, opacity: readinessComplete(answers) ? 1 : 0.4 }]}
                >
                  <Text style={{ color: theme.onPrimary, fontWeight: '900', fontSize: 16 }}>Continue</Text>
                </PressScale>
              </>
            ) : (
              <>
                <Text style={[styles.sheetTitle, { color: theme.ink }]}>An easier one today</Text>
                <Text style={[styles.body, { color: theme.muted }]}>
                  With those answers, hard efforts should wait until a doctor says they’re fine for you. A Walk & Run builds fitness at an easy effort.
                </Text>
                <PressScale
                  accessibilityRole="button"
                  onPress={() => {
                    setCheck(null);
                    router.replace({ pathname: '/run/workout', params: { type: kind === 'indoor' ? 'incline-walk' : 'walk-run', kind } });
                  }}
                  style={[styles.sheetButton, { backgroundColor: theme.primary }]}
                >
                  <Text style={{ color: theme.onPrimary, fontWeight: '900', fontSize: 16 }}>{kind === 'indoor' ? 'Do an Incline Walk' : 'Do a Walk & Run'}</Text>
                </PressScale>
                <PressScale accessibilityRole="button" onPress={go} style={[styles.sheetButton, { backgroundColor: theme.input }]}>
                  <Text style={{ color: theme.ink, fontWeight: '800', fontSize: 15 }}>Start {type.name} anyway</Text>
                </PressScale>
              </>
            )}
          </View>
        </View>
      </Modal>
    </RunHeroPage>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const theme = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={[styles.stat, { backgroundColor: theme.card }]}>
      <Text style={[styles.statValue, { color: theme.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.muted }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, minWidth: 0, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 14 },
  statValue: { fontSize: 22, lineHeight: 28, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 13, marginTop: 2 },
  start: { height: 60, borderRadius: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  startText: { fontSize: 18, fontWeight: '800' },
  plan: { padding: 18, gap: 14 },
  step: { flexDirection: 'row', gap: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  copy: { flex: 1, minWidth: 0 },
  strong: { fontSize: 16, fontWeight: '800' },
  body: { fontSize: 14, lineHeight: 20 },
  speed: { padding: 18, gap: 14 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  speedValue: { fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'], minWidth: 84, textAlign: 'center' },
  speedUnit: { fontSize: 12, fontWeight: '700' },
  stepBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stepGlyph: { fontSize: 24, fontWeight: '700', marginTop: -2 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { padding: 22, paddingBottom: 36, gap: 16, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  sheetTitle: { fontSize: 22, fontWeight: '900', fontStyle: 'italic' },
  sheetButton: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
});
