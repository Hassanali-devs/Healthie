import { buildWeeklyPlan, exerciseById, type WeeklyPlan } from '@formiq/fitness-engine';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { acceptPlan, saveProfile, saveTargets } from '@/src/data/db';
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
import { enterRight } from '@/src/ui/motion';
import { sessionPhoto } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const SAVE_OPTIONS: ChoiceOption<'save' | 'skip'>[] = [
  { value: 'save', label: 'Save to my goals', detail: 'Becomes your nutrition target. Change it anytime.' },
  { value: 'skip', label: 'Just show me', detail: 'Nothing is saved. Set goals later in Nutrition.' },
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
  const story = storyOf(profile);
  const { chapter, step } = intake.position(beat, hasEstimate ? [] : ['energy']);

  async function confirm() {
    if (!db || !account || !profile || typeof built !== 'object' || !built) return;
    await acceptPlan(db, account.id, built, built.rationale);
    await saveProfile(db, { ...profile, onboardingComplete: true });
    if (saveCalories && energy && energy.status === 'estimate') {
      await saveTargets(db, account.id, {
        kcal: profile.hideCalorieTargets ? null : energy.suggestedKcal,
        proteinG: energy.proteinG,
        carbsG: null,
        fatG: null,
        hideCalories: profile.hideCalorieTargets,
        source: 'mifflin-estimate-confirmed',
      });
    }
    await refresh();
    router.replace('/(tabs)/today');
  }

  function advance() {
    if (pager.atEnd) return confirm();
    pager.next();
  }

  return (
    <Stage
      photo={intake.backdrop(beat, story)}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy(beat, story)}
      echo={intake.echo(beat, story)}
      atStart={pager.atStart}
      onBack={pager.atStart ? leaveStage : pager.back}
      footer={<StageCTA id={beat} {...intake.cta(beat, story, pager.atEnd)} onPress={advance} disabled={!plan} />}
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'week' && plan ? (
          <>
            <WeekStrip plan={plan} />
            <FinePrint>{plan.rationale}</FinePrint>
            {hasEstimate ? null : (
              <FinePrint title="Energy estimate">
                Not enough optional details for an estimate, or the estimate does not apply. You can still train and log food.
              </FinePrint>
            )}
          </>
        ) : null}
        {beat === 'week' && !plan ? (
          <FinePrint title="Could not build a plan">{(typeof built === 'string' && built) || 'Go back and choose equipment or fewer constraints.'}</FinePrint>
        ) : null}
        {beat === 'energy' && estimate ? (
          <>
            <EnergyReadout kcal={estimate.suggestedKcal} proteinG={estimate.proteinG} hidden={!!profile?.hideCalorieTargets} />
            <MarqueeChoice label="Save the estimate" options={SAVE_OPTIONS} value={saveCalories ? 'save' : 'skip'} onChange={(value) => setSaveCalories(value === 'save')} />
            <FinePrint>{estimate.note}</FinePrint>
          </>
        ) : null}
      </Beat>
    </Stage>
  );
}

/** The week as a strip of film frames — one still per session. */
function WeekStrip({ plan }: { plan: WeeklyPlan }) {
  const theme = useTheme();
  const { gutter, dual, compact } = useStageMetrics();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: dual ? 0 : -gutter, marginBottom: 4 }}
      contentContainerStyle={{ paddingHorizontal: dual ? 0 : gutter }}
    >
      {plan.days.map((day, index) => {
        const rest = day.kind === 'rest';
        const moves = day.exerciseIds.map((id) => exerciseById(id)?.name ?? id).join(', ');
        return (
          <Animated.View
            key={day.weekday}
            entering={enterRight(index)}
            accessible
            accessibilityLabel={`${WEEKDAY_NAMES[day.weekday]}: ${rest ? 'Rest' : `${day.label}, ${day.minutes} minutes. ${moves}`}`}
            style={styles.cell}
          >
            <Perforations />
            <View style={[styles.frame, { height: compact ? 150 : 178 }, rest ? styles.frameRest : null]}>
              {rest ? null : <Image source={sessionPhoto(day.label)} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />}
              {rest ? null : <View style={styles.frameShade} />}
              <View style={styles.frameInner}>
                <Text style={[styles.frameDay, { color: rest ? 'rgba(255,255,255,0.45)' : theme.primary }]}>{WEEKDAYS[day.weekday]}</Text>
                <View>
                  <Text numberOfLines={2} style={[styles.frameLabel, rest ? styles.frameLabelRest : null]}>
                    {rest ? 'Rest' : day.label}
                  </Text>
                  {rest ? null : (
                    <Text numberOfLines={2} style={styles.frameMeta}>
                      {day.minutes} min · {moves}
                    </Text>
                  )}
                </View>
              </View>
            </View>
            <Perforations />
          </Animated.View>
        );
      })}
    </ScrollView>
  );
}

function Perforations() {
  return (
    <View style={styles.perforations}>
      {Array.from({ length: 8 }, (_, index) => (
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
  cell: { width: 140, paddingHorizontal: 5, backgroundColor: 'rgba(8,8,8,0.82)' },
  perforations: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 3, paddingVertical: 6 },
  hole: { width: 8, height: 5, borderRadius: 1.5, backgroundColor: 'rgba(255,255,255,0.2)' },
  frame: { borderRadius: 8, overflow: 'hidden', backgroundColor: '#141414' },
  frameRest: { backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.14)' },
  frameShade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.42)' },
  frameInner: { flex: 1, padding: 10, justifyContent: 'space-between' },
  frameDay: { fontSize: 11, fontWeight: '800', letterSpacing: 1.3, textTransform: 'uppercase' },
  frameLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
  frameLabelRest: { color: 'rgba(255,255,255,0.6)' },
  frameMeta: { color: 'rgba(255,255,255,0.75)', fontSize: 11, lineHeight: 14, marginTop: 3 },
  readout: { flexDirection: 'row', alignItems: 'flex-end', gap: 16, marginBottom: 14 },
  readoutCell: { flex: 1, minWidth: 0 },
  readoutRule: { width: 2, alignSelf: 'stretch', borderRadius: 1, opacity: 0.6 },
  figure: { color: '#FFFFFF', fontWeight: '800', fontVariant: ['tabular-nums'] },
  figureMuted: { color: 'rgba(255,255,255,0.35)' },
  figureUnit: { fontSize: 22, fontWeight: '800', letterSpacing: 0 },
  figureLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 12.5, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 2 },
});
