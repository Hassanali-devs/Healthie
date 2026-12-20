import { exerciseById, goalPace, type WeeklyPlan } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import { welcomeTexts } from '@/src/data/coachChat';
import { bodyCareOf } from '@/src/data/bodyCare';
import { saveReadiness } from '@/src/data/coachCare';
import { coachStartingPackage, planRunWeek, startingWhy } from '@/src/data/coachSetup';
import { weekdayIndex } from '@/src/data/dates';
import { acceptDietPlan, acceptPlan, addCoachTexts, getCoachMemoryByKey, saveProfile, saveTargets } from '@/src/data/db';
import { INTAKE_BRIEF_KEY } from '@/src/data/intakeBrief';
import { firstDietPlan, firstTrainingPlan } from '@/src/data/firstWeek';
import { useApp } from '@/src/state/app';
import { CoachAssessment } from '@/src/ui/coach/CoachAssessment';
import { readinessComplete, type ReadinessAnswers } from '@/src/ui/coach/ReadinessQuestions';
import { formatWeight, unitsOf } from '@/src/units/prefs';
import {
  Beat,
  FinePrint,
  MarqueeChoice,
  Stage,
  StageCTA,
  energyEstimate,
  intake,
  leaveStage,
  storyOf,
  useBeats,
  useStageMetrics,
  type ChoiceOption,
  type IntakeBeat,
} from '@/src/ui/cinematic';
import { LivingPhoto } from '@/src/ui/media';
import { enterRight } from '@/src/ui/motion';
import { hasExercisePhoto, restStill, sessionStill } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const SAVE_OPTIONS: ChoiceOption<'save' | 'skip'>[] = [
  { value: 'save', label: 'Save to my goals' },
  { value: 'skip', label: 'Just show me' },
];

export default function PlanPreview() {
  const { db, account, profile, refresh } = useApp();
  // The building scene ends on this screen's photo, in this screen's frame.
  const { carry } = useLocalSearchParams<{ carry?: string }>();
  const [saveCalories, setSaveCalories] = useState(false);
  const built = useMemo(() => firstTrainingPlan(profile), [profile]);
  const energy = energyEstimate(profile);
  const estimate = energy?.status === 'estimate' ? energy : null;
  const hasEstimate = estimate !== null;
  // The coach's assessment always comes last: from there it owns the plans.
  const beats = useMemo<IntakeBeat[]>(() => (hasEstimate ? ['week', 'energy', 'assessment'] : ['week', 'assessment']), [hasEstimate]);
  const [answers, setAnswers] = useState<ReadinessAnswers>({ chestPain: null, dizzy: null, supervised: null });
  const care = useMemo(() => (profile ? bodyCareOf(profile) : null), [profile]);
  const pager = useBeats(beats);
  const plan = typeof built === 'object' && built ? built : null;
  const { beat } = pager;
  const story = storyOf(profile, account);
  const { chapter, step } = intake.position(beat, hasEstimate ? [] : ['energy']);
  const units = unitsOf(profile);
  const pace = profile ? goalPace(profile.weightKg, profile.targetWeightKg, profile.timelineChosen ? profile.timelineWeeks : null) : null;
  const parts = useMemo(() => {
    if (!profile || !care || !plan) return [];
    const fuel = saveCalories && estimate ? { kcal: profile.hideCalorieTargets ? null : estimate.suggestedKcal, proteinG: estimate.proteinG } : { kcal: null, proteinG: null };
    const why = startingWhy(profile, care, plan, fuel, planRunWeek(profile, care, plan));
    return [
      { label: 'Training', why: why.training },
      { label: 'Food', why: why.food },
      ...(why.runs ? [{ label: 'Runs', why: why.runs }] : []),
    ];
  }, [profile, care, plan, saveCalories, estimate]);
  const blocked = !plan || (beat === 'assessment' && !readinessComplete(answers));

  async function confirm() {
    if (!db || !account || !profile || typeof built !== 'object' || !built || !care) return;
    if (readinessComplete(answers)) await saveReadiness(db, account.id, { ...answers, careSignature: care.signature });
    await acceptPlan(db, account.id, built, built.rationale);
    await saveProfile(db, { ...profile, onboardingComplete: true });
    let targetKcal: number | null = null;
    let proteinG: number | null = null;
    if (saveCalories && energy && energy.status === 'estimate') {
      targetKcal = profile.hideCalorieTargets ? null : energy.suggestedKcal;
      proteinG = energy.proteinG;
      await saveTargets(db, account.id, {
        kcal: targetKcal,
        proteinG,
        carbsG: null,
        fatG: null,
        hideCalories: profile.hideCalorieTargets,
        source: 'mifflin-estimate-confirmed',
      });
    }
    const diet = firstDietPlan(profile, built, { kcal: targetKcal, proteinG });
    await acceptDietPlan(
      db,
      account.id,
      diet,
      'Meals to go with your training week.',
    );
    // The coach builds the rest of the starting package: a week of runs, and what the plan is fitted to.
    const pack = await coachStartingPackage(db, account.id, profile, built, { kcal: targetKcal, proteinG });
    const why = ['Here’s how I set it up for you:', pack.why.training, pack.why.food, pack.why.runs].filter(Boolean).join('\n• ').replace('\n• ', '\n\n• ');
    const askAllergies = !profile.allergens.length;
    const welcome = welcomeTexts({
      name: profile.displayName?.trim().split(/\s+/)[0] || null,
      days: built.days.filter((day) => day.kind === 'training').length,
      minutes: profile.sessionMinutes ?? 45,
      first: firstSession(built),
      target: profile.targetWeightKg ? formatWeight(profile.targetWeightKg, unitsOf(profile).weightUnit) : null,
      weeks: profile.timelineChosen ? profile.timelineWeeks : null,
      wroteNote: !!(await getCoachMemoryByKey(db, account.id, INTAKE_BRIEF_KEY)),
      askAllergies,
    });
    await addCoachTexts(
      db,
      account.id,
      [...welcome.slice(0, -1), why, ...welcome.slice(-1)],
      { quickReplies: askAllergies ? ['No allergies, nothing hurts', 'I’ve got an allergy', 'Something hurts'] : ['Mornings', 'After work', 'It changes'] },
    );
    await refresh();
    router.replace('/(tabs)/coach');
  }

  function advance() {
    if (pager.atEnd) return confirm();
    pager.next();
  }

  return (
    <Stage
      photo={intake.backdrop(beat, story)}
      poster={hasExercisePhoto(intake.backdrop(beat, story))}
      sex={story.sex}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy(beat, story)}
      echo={intake.echo(beat, story)}
      atStart={pager.atStart}
      onBack={pager.atStart ? leaveStage : pager.back}
      carryPhoto={carry === '1' && beat === 'week'}
      footer={<StageCTA id={beat} {...intake.cta(beat, story, pager.atEnd)} onPress={advance} disabled={blocked} />}
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'week' && plan ? <WeekStrip plan={plan} sex={profile?.sex} /> : null}
        {beat === 'week' && !plan ? (
          <FinePrint title="Could not build a plan">{(typeof built === 'string' && built) || 'Go back and choose equipment or fewer constraints.'}</FinePrint>
        ) : null}
        {beat === 'assessment' && care ? (
          <CoachAssessment
            care={care}
            pace={pace}
            parts={parts}
            answers={answers}
            onAnswers={setAnswers}
            units={{ weight: (kg) => formatWeight(kg, units.weightUnit) }}
          />
        ) : null}
        {beat === 'energy' && estimate ? (
          <>
            <EnergyReadout kcal={estimate.suggestedKcal} proteinG={estimate.proteinG} hidden={!!profile?.hideCalorieTargets} />
            <MarqueeChoice label="Save the estimate" options={SAVE_OPTIONS} value={saveCalories ? 'save' : 'skip'} onChange={(value) => setSaveCalories(value === 'save')} />
          </>
        ) : null}
      </Beat>
    </Stage>
  );
}

/** The next session from today on, and when it is. */
function firstSession(plan: WeeklyPlan): { when: string; label: string } | null {
  const today = weekdayIndex();
  for (let ahead = 0; ahead < 7; ahead += 1) {
    const weekday = (today + ahead) % 7;
    const day = plan.days.find((entry) => entry.weekday === weekday);
    if (day?.kind === 'training') return { when: ahead === 0 ? 'today' : ahead === 1 ? 'tomorrow' : WEEKDAY_NAMES[weekday]!, label: day.label };
  }
  return null;
}

/** The week as a strip of film frames — one still per session. */
function WeekStrip({ plan, sex }: { plan: WeeklyPlan; sex?: 'female' | 'male' | null }) {
  const theme = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const { gutter, dual, compact, column } = useStageMetrics();
  // Size frames from the stage column so phones show ~2.15 peeks and wider layouts breathe.
  const stageWidth = Math.min(windowWidth, column);
  const cellWidth = dual ? Math.min(200, Math.round(stageWidth * 0.34)) : Math.round(Math.min(176, Math.max(148, stageWidth * 0.42)));
  const frameHeight = Math.round(cellWidth * (compact ? 1.12 : 1.28));
  const pad = dual ? 0 : gutter;

  return (
    <ScrollView
      horizontal
      decelerationRate="fast"
      snapToInterval={cellWidth}
      snapToAlignment="start"
      disableIntervalMomentum
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: dual ? 0 : -gutter, marginTop: -10, marginBottom: 4 }}
      contentContainerStyle={{ paddingHorizontal: pad }}
    >
      {plan.days.map((day, index) => {
        const rest = day.kind === 'rest';
        const moves = day.exerciseIds.map((id) => exerciseById(id)?.name ?? id).join(', ');
        const still = rest ? restStill(sex) : sessionStill(day.label, day.exerciseIds, sex);
        return (
          <Animated.View
            key={day.weekday}
            entering={enterRight(index)}
            accessible
            accessibilityLabel={`${WEEKDAY_NAMES[day.weekday]}: ${rest ? 'Rest' : `${day.label}, ${day.minutes} minutes. ${moves}`}`}
            style={[styles.cell, { width: cellWidth }]}
          >
            <Perforations count={Math.max(6, Math.round(cellWidth / 18))} />
            <View style={[styles.frame, { height: frameHeight }, rest ? styles.frameRest : null]}>
              <LivingPhoto source={still} motion="none" style={styles.framePhoto} />
              <View style={[styles.frameShade, rest ? styles.frameShadeRest : null]} />
              <View style={styles.frameInner}>
                <Text style={[styles.frameDay, { color: rest ? 'rgba(255,255,255,0.55)' : theme.primary }]}>
                  {WEEKDAYS[day.weekday]}
                </Text>
                <View>
                  <Text numberOfLines={2} style={[styles.frameLabel, rest ? styles.frameLabelRest : null]}>
                    {rest ? 'Rest' : day.label}
                  </Text>
                  <Text numberOfLines={1} style={styles.frameMeta}>
                    {rest ? 'Recovery' : `${day.minutes} min`}
                  </Text>
                </View>
              </View>
            </View>
            <Perforations count={Math.max(6, Math.round(cellWidth / 18))} />
          </Animated.View>
        );
      })}
    </ScrollView>
  );
}

function Perforations({ count }: { count: number }) {
  return (
    <View style={styles.perforations}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={styles.hole} />
      ))}
    </View>
  );
}

function EnergyReadout({ kcal, proteinG, hidden }: { kcal: number | null; proteinG: number | null; hidden: boolean }) {
  const theme = useTheme();
  const { numeralSize } = useStageMetrics();
  const size = Math.round(numeralSize * 0.66);
  const figure = [styles.figure, { fontSize: size, lineHeight: Math.round(size * 1.1), letterSpacing: -size * 0.04 }];
  return (
    <View style={styles.readout}>
      <View style={styles.readoutCell}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[figure, hidden || kcal === null ? styles.figureMuted : null]}>
          {hidden || kcal === null ? '—' : kcal.toLocaleString('en-US')}
        </Text>
        <Text style={styles.figureLabel}>{hidden ? 'Calorie target hidden' : kcal === null ? 'No calorie target' : 'kcal a day'}</Text>
      </View>
      <View style={[styles.readoutRule, { backgroundColor: theme.primary }]} />
      <View style={styles.readoutCell}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[figure, proteinG === null ? styles.figureMuted : null]}>
          {proteinG === null ? '—' : proteinG}
          {proteinG === null ? null : <Text style={[styles.figureUnit, { color: theme.primary }]}> g</Text>}
        </Text>
        <Text style={styles.figureLabel}>protein a day</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { paddingHorizontal: 5, backgroundColor: 'rgba(8,8,8,0.82)' },
  perforations: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 3, paddingVertical: 6 },
  hole: { width: 8, height: 5, borderRadius: 1.5, backgroundColor: 'rgba(255,255,255,0.2)' },
  frame: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#141414' },
  frameRest: { borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.14)' },
  // Explicit fill — bare Image+absoluteFill keeps intrinsic 1600×2400 and only a dark corner shows.
  framePhoto: { ...StyleSheet.absoluteFill },
  frameShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.38)' },
  frameShadeRest: { backgroundColor: 'rgba(0,0,0,0.55)' },
  frameInner: { flex: 1, padding: 12, justifyContent: 'space-between' },
  frameDay: { fontSize: 11, fontWeight: '800', letterSpacing: 1.3, textTransform: 'uppercase' },
  frameLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', letterSpacing: -0.25 },
  frameLabelRest: { color: 'rgba(255,255,255,0.72)' },
  frameMeta: { color: 'rgba(255,255,255,0.78)', fontSize: 11.5, lineHeight: 15, marginTop: 3 },
  readout: { flexDirection: 'row', alignItems: 'flex-end', gap: 16, marginBottom: 14 },
  readoutCell: { flex: 1, minWidth: 0 },
  readoutRule: { width: 2, alignSelf: 'stretch', borderRadius: 1, opacity: 0.6 },
  figure: { color: '#FFFFFF', fontWeight: '800', fontVariant: ['tabular-nums'] },
  figureMuted: { color: 'rgba(255,255,255,0.35)' },
  figureUnit: { fontSize: 22, fontWeight: '800', letterSpacing: 0 },
  figureLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 12.5, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 2 },
});
