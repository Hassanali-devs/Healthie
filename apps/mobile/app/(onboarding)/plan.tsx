import { buildWeeklyDietPlan, buildWeeklyPlan, exerciseById, type WeeklyPlan } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import { acceptDietPlan, acceptPlan, addMessage, getCoachMemoryByKey, saveProfile, saveTargets } from '@/src/data/db';
import { INTAKE_BRIEF_KEY } from '@/src/data/intakeBrief';
import { currentWeek } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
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
  const [saveCalories, setSaveCalories] = useState(false);
  const built = useMemo(() => {
    if (!profile?.goal || !profile.daysPerWeek || !profile.sessionMinutes || !profile.experience) return null;
    try {
      return buildWeeklyPlan({
        goal: profile.goal,
        daysPerWeek: profile.daysPerWeek,
        equipment: profile.equipment,
        experience: profile.experience === 'advanced' ? 'intermediate' : profile.experience,
        sessionMinutes: profile.sessionMinutes,
        limitationTags: profile.limitationTags,
      });
    } catch (cause) {
      return cause instanceof Error ? cause.message : 'Plan failed';
    }
  }, [profile]);
  const energy = energyEstimate(profile);
  const estimate = energy?.status === 'estimate' ? energy : null;
  const hasEstimate = estimate !== null;
  const beats = useMemo<IntakeBeat[]>(() => (hasEstimate ? ['week', 'energy'] : ['week']), [hasEstimate]);
  const pager = useBeats(beats);
  const plan = typeof built === 'object' && built ? built : null;
  const { beat } = pager;
  const story = storyOf(profile, account);
  const { chapter, step } = intake.position(beat, hasEstimate ? [] : ['energy']);

  async function confirm() {
    if (!db || !account || !profile || typeof built !== 'object' || !built) return;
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
    const week = currentWeek();
    const diet = buildWeeklyDietPlan({
      allergens: profile.allergens,
      dietPattern: profile.dietPattern,
      goal: profile.goal ?? 'fitness',
      conditionIds: profile.conditionIds,
      targetKcal,
      proteinG,
      hideCalories: profile.hideCalorieTargets,
      trainingPlan: built,
      weekKey: `${week.from}_${week.to}`,
      mealsPerDay: 4,
    });
    await acceptDietPlan(
      db,
      account.id,
      diet,
      'Coach locked your first diet plan with training. Open Coach or Diet plan for today’s meals.',
    );
    const name = profile.displayName?.trim();
    const gaps: string[] = [];
    if (!profile.allergens.length) gaps.push('confirm allergens');
    if (!profile.conditionIds.length) gaps.push('add any lifestyle conditions that matter');
    const gapLine = gaps.length ? ` Next: ${gaps.join(' and ')}.` : '';
    const brief = await getCoachMemoryByKey(db, account.id, INTAKE_BRIEF_KEY);
    const briefLine = brief ? ' I kept the notes you gave me before we started.' : '';
    await addMessage(
      db,
      account.id,
      'coach',
      `${name ? `Welcome, ${name}.` : 'Welcome.'} Your training and diet plans are locked.${briefLine}${
        profile.timelineChosen
          ? profile.timelineWeeks
            ? ` We’ll work this in weekly rhythm across ${profile.timelineWeeks} weeks.`
            : ' The goal stays ongoing — each week is just the current rhythm.'
          : ''
      }${gapLine} Open today’s Diet plan, log meals against it, and train when the schedule says so — I won’t ease the plan unless you ask.`,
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
      chapterCard={!profile?.onboardingComplete}
      footer={<StageCTA id={beat} {...intake.cta(beat, story, pager.atEnd)} onPress={advance} disabled={!plan} />}
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'week' && plan ? <WeekStrip plan={plan} sex={profile?.sex} /> : null}
        {beat === 'week' && !plan ? (
          <FinePrint title="Could not build a plan">{(typeof built === 'string' && built) || 'Go back and choose equipment or fewer constraints.'}</FinePrint>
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
