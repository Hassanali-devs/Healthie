import { exerciseById, type Exercise } from '@flex/fitness-engine';
import { useApp } from '@/src/state/app';
import { router, useLocalSearchParams } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Card, Eyebrow, Screen, Section, StackHeader, Title } from '@/src/ui/kit';
import { DemoStill, DemoVideo } from '@/src/ui/media';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { exerciseStill, exerciseVideo, muscleStill } from '@/src/ui/photos';
import { useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';
import { Glyph, isGlyphName, type GlyphName } from '@/src/ui/workout';

const HAIRLINE = 'rgba(255,255,255,0.10)';
const AMBER_SOFT = 'rgba(255,184,77,0.14)';

/** The catalog carries its "draft, not reviewed" disclaimer as a cue line; it is shown once as a note instead. */
const DRAFT_MARKERS = ['draft text', 'not trainer-reviewed', 'no video is licensed'];

function cues(lines: string[]) {
  return lines.filter((line) => !DRAFT_MARKERS.some((marker) => line.toLowerCase().includes(marker)));
}

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

function Stat({ glyph, value, label }: { glyph: GlyphName; value: string; label: string }) {
  const theme = useTheme();
  // Three tiles share the row; on the narrowest phones the value steps down rather than truncating.
  const compact = useResponsive().width < 360;
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={[styles.stat, { backgroundColor: theme.card }]}>
      <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
        <Glyph name={glyph} color={theme.primary} size={18} weight={2} />
      </View>
      <Text numberOfLines={1} style={[styles.statValue, compact && styles.statValueCompact, { color: theme.ink }]}>
        {value}
      </Text>
      <Text numberOfLines={1} style={[styles.kicker, { color: theme.muted }]}>
        {label}
      </Text>
    </View>
  );
}

function Chip({ glyph, label }: { glyph: GlyphName; label: string }) {
  const theme = useTheme();
  return (
    <View style={styles.chip}>
      <Glyph name={glyph} color={theme.primary} size={15} weight={2} />
      <Text style={[styles.chipText, { color: theme.ink }]}>{label}</Text>
    </View>
  );
}

type StepSpec = { glyph: GlyphName; title: string; lines: string[] };

function Step({ step, last }: { step: StepSpec; last: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.step}>
      <View style={styles.rail}>
        <View style={[styles.node, { backgroundColor: theme.primarySoft }]}>
          <Glyph name={step.glyph} color={theme.primary} size={20} weight={2} />
        </View>
        {last ? null : <View style={styles.connector} />}
      </View>
      <View style={[styles.stepBody, styles.stepCopy, { paddingBottom: last ? 0 : 22 }]}>
        <Text style={[styles.kicker, { color: theme.primary, marginBottom: 6 }]}>{step.title}</Text>
        {step.lines.map((line) => (
          <Text key={line} style={[styles.cue, { color: theme.ink }]}>
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** A figure standing inside viewfinder corners: how the form camera would frame you. */
function FramingArt({ color }: { color: string }) {
  return (
    <Svg width={34} height={34} viewBox="0 0 48 48" fill="none">
      <Path
        d="M6 16v-6a4 4 0 0 1 4-4h6M32 6h6a4 4 0 0 1 4 4v6M42 32v6a4 4 0 0 1-4 4h-6M16 42h-6a4 4 0 0 1-4-4v-6"
        stroke={color}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={24} cy={15.5} r={3} stroke={color} strokeWidth={2.4} />
      <Path d="M24 20.5v9M17.5 23l6.5 2 6.5-2M19.5 37l4.5-7.5 4.5 7.5" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function Swap({ exercise, sex }: { exercise: Exercise; sex?: 'female' | 'male' | null }) {
  const theme = useTheme();
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`Swap for ${exercise.name}`}
      onPress={() => router.push(`/exercise/${exercise.id}`)}
      style={styles.swap}
    >
      <View style={[styles.swapFrame, { backgroundColor: theme.cardMuted, borderColor: HAIRLINE }]}>
        <Image
          source={exerciseStill(exercise.id, exercise.primaryMuscle, exercise.pattern, sex)}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
          style={styles.fill}
        />
      </View>
      <Text numberOfLines={2} style={[styles.swapName, { color: theme.ink }]}>
        {exercise.name}
      </Text>
      <Text numberOfLines={1} style={[styles.swapMeta, { color: theme.muted }]}>
        {exercise.primaryMuscle}
      </Text>
    </PressScale>
  );
}

export default function ExerciseDetail() {
  const theme = useTheme();
  const { profile } = useApp();
  const { isPhone, width } = useResponsive();
  const { id, sex: sexParam } = useLocalSearchParams<{ id: string; sex?: string }>();
  // Optional `sex` query overrides the profile — used to preview the other athlete set.
  const sex = sexParam === 'female' || sexParam === 'male' ? sexParam : profile?.sex;
  const exercise = exerciseById(String(id));

  if (!exercise) {
    return (
      <Screen>
        <StackHeader title="Exercise" />
        <Title>Exercise not found.</Title>
      </Screen>
    );
  }

  const timed = exercise.measure === 'seconds';
  // `pattern` is a free string in the catalog; an unknown one falls back to the generic rep glyph.
  const patternGlyph: GlyphName = isGlyphName(exercise.pattern) ? exercise.pattern : 'repeat';
  const steps = (
    [
      { glyph: 'target', title: 'Set up', lines: cues(exercise.setup) },
      { glyph: patternGlyph, title: 'Move', lines: cues(exercise.execution) },
      { glyph: 'bulb', title: 'Keep in mind', lines: cues(exercise.tips) },
    ] satisfies StepSpec[]
  ).filter((step) => step.lines.length > 0);
  const mistakes = cues(exercise.mistakes);
  const swaps = exercise.alternatives.map(exerciseById).filter((alt): alt is Exercise => alt !== undefined);
  const pending = exercise.cameraMode === 'pending';
  const musclePhoto = muscleStill(exercise.primaryMuscle, sex);
  const still = exerciseStill(exercise.id, exercise.primaryMuscle, exercise.pattern, sex);
  const video = exerciseVideo(exercise.id, sex);
  const heroHeight = isPhone ? 280 : 320;

  return (
    <Screen>
      <StackHeader title="Exercise" />

      <StaggerItem index={0}>
        {video != null ? (
          <DemoVideo source={video} poster={still} height={heroHeight} />
        ) : (
          <DemoStill
            source={still}
            height={heroHeight}
            onPressAffordance={false}
          />
        )}
      </StaggerItem>

      <StaggerItem index={1}>
        <Eyebrow>{exercise.difficulty}</Eyebrow>
      </StaggerItem>
      <Title>{exercise.name}</Title>

      <StaggerItem index={2} style={styles.statRow}>
        <Stat glyph="layers" value={String(exercise.sets)} label="Sets" />
        <Stat
          glyph={timed ? 'stopwatch' : 'repeat'}
          value={`${exercise.repLow}–${exercise.repHigh}${timed ? 's' : ''}`}
          label={timed ? 'Time' : 'Reps'}
        />
        <Stat glyph="hourglass" value={`${exercise.restSeconds}s`} label="Rest" />
      </StaggerItem>

      <Card index={3} style={styles.muscleCard}>
        <View style={styles.muscleCopy}>
          <Text style={[styles.kicker, { color: theme.muted }]}>Targets</Text>
          <Text style={[styles.muscleName, { color: theme.ink }]}>{exercise.primaryMuscle}</Text>
          <View style={styles.chips}>
            <Chip glyph={patternGlyph} label={cap(exercise.pattern)} />
            {exercise.equipment.map((item) => (
              <Chip key={item} glyph={item} label={cap(item)} />
            ))}
          </View>
        </View>
        {musclePhoto ? (
          <View style={[styles.muscleFrame, { width: width < 360 ? 104 : 132 }]}>
            <Image
              source={musclePhoto}
              resizeMode="cover"
              accessibilityIgnoresInvertColors
              accessibilityLabel={`Athlete with ${exercise.primaryMuscle.toLowerCase()} highlighted`}
              style={styles.fill}
            />
          </View>
        ) : null}
      </Card>

      {steps.length ? (
        <>
          <Section title="How to do it" />
          <Card index={4} style={styles.stepsCard}>
            {steps.map((step, index) => (
              <Step key={step.title} step={step} last={index === steps.length - 1} />
            ))}
          </Card>
        </>
      ) : null}

      {mistakes.length ? (
        <Card index={5} style={styles.watchCard}>
          <View style={[styles.node, { backgroundColor: AMBER_SOFT }]}>
            <Glyph name="alert" color={theme.warning} size={20} weight={2} />
          </View>
          <View style={[styles.stepBody, styles.stepCopy]}>
            <Text style={[styles.kicker, { color: theme.warning, marginBottom: 6 }]}>Watch for</Text>
            {mistakes.map((line) => (
              <Text key={line} style={[styles.cue, { color: theme.ink }]}>
                {line}
              </Text>
            ))}
          </View>
        </Card>
      ) : null}

      {swaps.length ? (
        <>
          <Section title="Swap it for" />
          <StaggerItem index={6} style={styles.swapRow}>
            {swaps.map((alt) => (
              <Swap key={alt.id} exercise={alt} sex={sex} />
            ))}
          </StaggerItem>
        </>
      ) : null}

      <StaggerItem index={7}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Form camera, off. Open camera setup."
          onPress={() => router.push('/workout/form/setup')}
          style={[styles.cameraCard, { backgroundColor: theme.card, borderColor: HAIRLINE }]}
        >
          <View style={[styles.cameraArt, { backgroundColor: theme.primarySoft }]}>
            <FramingArt color={theme.primary} />
          </View>
          <View style={styles.stepBody}>
            <View style={styles.cameraHead}>
              <Text style={[styles.cameraTitle, { color: theme.ink }]}>Form camera</Text>
              <View style={styles.offTag}>
                <Text style={[styles.offText, { color: theme.muted }]}>Off</Text>
              </View>
            </View>
            <Text style={[styles.cameraBody, { color: theme.muted }]}>
              {pending ? 'Live form cues coming soon for this move.' : 'Live form cues aren’t available for this move.'}
            </Text>
          </View>
          <Text style={[styles.arrow, { color: theme.primary }]}>→</Text>
        </PressScale>
      </StaggerItem>
    </Screen>
  );
}

const styles = StyleSheet.create({
  kicker: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase' },

  statRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  stat: { flex: 1, minWidth: 0, borderRadius: 22, padding: 12 },
  badge: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  statValue: { fontSize: 22, lineHeight: 28, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, fontVariant: ['tabular-nums'], marginBottom: 2 },
  statValueCompact: { fontSize: 17, letterSpacing: -0.5 },

  muscleCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  muscleCopy: { flex: 1, minWidth: 0, paddingLeft: 6, paddingVertical: 6 },
  // Same 3:4 as the exercise stills; the radius is the card's (28) less its padding, so the corners stay concentric.
  muscleFrame: { aspectRatio: 3 / 4, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000000' },
  muscleName: { fontSize: 26, lineHeight: 31, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.8, marginTop: 6, marginBottom: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  chipText: { fontSize: 12.5, fontWeight: '700' },

  stepsCard: { padding: 18 },
  step: { flexDirection: 'row', gap: 14 },
  rail: { alignItems: 'center' },
  node: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  connector: { flex: 1, width: 2, borderRadius: 1, marginVertical: 6, backgroundColor: 'rgba(199,255,50,0.22)' },
  stepBody: { flex: 1, minWidth: 0 },
  stepCopy: { paddingTop: 3 },
  cue: { fontSize: 15, lineHeight: 22, fontWeight: '500', marginBottom: 4 },
  watchCard: { flexDirection: 'row', gap: 14, padding: 18 },

  swapRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  swap: { flex: 1, minWidth: 0 },
  // The stills are shot on black, so the frame needs its own edge against the black screen.
  swapFrame: { aspectRatio: 3 / 4, borderRadius: 20, overflow: 'hidden', marginBottom: 8, borderWidth: StyleSheet.hairlineWidth },
  // Bundled stills carry their pixel size as a default width/height; pin them to the frame.
  fill: { width: '100%', height: '100%' },
  // Two lines are always reserved so the captions under neighbouring tiles stay level.
  swapName: { fontSize: 13.5, lineHeight: 18, minHeight: 36, fontWeight: '700', letterSpacing: -0.1 },
  swapMeta: { fontSize: 12, lineHeight: 16, marginTop: 2 },

  cameraCard: {
    borderRadius: 28,
    padding: 16,
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cameraArt: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  cameraHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cameraTitle: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
  offTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' },
  offText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  cameraBody: { marginTop: 4, fontSize: 13, lineHeight: 18 },
  arrow: { fontWeight: '800', fontSize: 18 },
});
