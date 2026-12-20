import { journeyById, journeyWeekOn, phaseForWeek, PROGRAM_CATEGORIES, programsByCategory, programsForBody, recommendedJourneys, searchJourneys, searchPrograms, JOURNEYS, type ProgramCategory } from '@flex/fitness-engine';
import { useBodyCare } from '@/src/state/useBodyCare';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp } from '@/src/state/app';
import { useTraining } from '@/src/state/training';
import { act, MetricGlyph, SectionHeader, type MetricTone } from '@/src/ui/activity/primitives';
import { HeroCard, RowProgramCard } from '@/src/ui/HeroCard';
import { Chip, TabScreen } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { journeyStill, programStill } from '@/src/ui/photos';
import { PlanCalendar } from '@/src/ui/plan/PlanCalendar';
import { ResponsiveGrid, useResponsive } from '@/src/ui/responsive';
import { YourWorkouts } from '@/src/ui/train/YourWorkouts';

/** How many workouts show before "Show all". */
const WORKOUTS_SHOWN = 6;

const SHORTCUTS: { label: string; detail: string; tone: MetricTone; href: `/${string}` }[] = [
  { label: 'Build', detail: 'Make your own workout', tone: 'workouts', href: '/workout/builder' },
  { label: 'Library', detail: 'See every exercise', tone: 'exercise', href: '/exercise/library' },
  { label: 'History', detail: 'Workouts you did', tone: 'steps', href: '/workout/history' },
  { label: 'Records', detail: 'Your best lifts', tone: 'trophy', href: '/workout/records' },
];

/** The Plan tab: the coach's plan and week first, then programs and single workouts to add to it. */
export default function Plan() {
  const { profile } = useApp();
  const { isPhone } = useResponsive();
  const calendar = useTraining((state) => state.calendar);
  const [category, setCategory] = useState<ProgramCategory | 'all'>('all');
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState('');
  const searching = !!query.trim();
  const gap = isPhone ? 0 : 12;

  const enrolled = calendar?.journeys.find((run) => run.endedOn === null);
  const current = enrolled && journeyById(enrolled.journeyId);
  const week = enrolled && current && calendar ? Math.min(current.durationWeeks, Math.max(enrolled.currentWeek, journeyWeekOn(enrolled.startedOn, calendar.today))) : 1;

  const ranked = useMemo(
    () => recommendedJourneys({ goal: profile?.goal, conditionIds: profile?.conditionIds }, JOURNEYS.length),
    [profile?.goal, profile?.conditionIds],
  );
  const programs = useMemo(() => {
    const found = searchJourneys(query);
    return ranked.filter((journey) => found.includes(journey) && (searching || journey.id !== current?.id));
  }, [ranked, query, searching, current?.id]);
  const care = useBodyCare();
  const lowImpact = care?.lowImpact ?? false;
  const beginner = !profile?.experience || profile.experience === 'beginner';
  // Best fit first: a gentle start sees easy, low-impact programs before intense ones.
  const workouts = useMemo(() => {
    const list = searching ? searchPrograms(query) : programsByCategory(category);
    return programsForBody(list, { lowImpact, beginner });
  }, [category, query, searching, lowImpact, beginner]);
  const shownWorkouts = showAll || searching ? workouts : workouts.slice(0, WORKOUTS_SHOWN);

  return (
    <TabScreen>
      <PlanCalendar />

      {enrolled && current ? (
        <StaggerItem index={3}>
          <SectionHeader title="Your program" />
          <HeroCard
            title={current.title}
            subtitle={phaseForWeek(current, week)?.focus ?? current.subtitle}
            minutes={current.minutesPerSession}
            level={`Week ${week} of ${current.durationWeeks}`}
            image={journeyStill(current, profile?.sex)}
            onPress={() => router.push(`/workout/journey/${current.id}`)}
          />
        </StaggerItem>
      ) : null}

      <YourWorkouts />

      <StaggerItem index={4} style={styles.section}>
        <SectionHeader title={current ? 'Other programs' : 'Programs'} style={{ marginBottom: 4 }} />
        <Text style={styles.hint}>
          {current ? 'Starting a new one replaces your current program.' : 'Pick one and it goes on your workout days. You are not in a program yet.'}
        </Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search programs and workouts"
          accessibilityLabel="Search programs and workouts"
          placeholderTextColor={act.muted}
          style={styles.search}
        />
      </StaggerItem>
      {programs.length ? (
        <ResponsiveGrid gap={gap}>
          {programs.map((journey, index) => (
            <StaggerItem key={journey.id} index={5 + Math.min(index, 5)}>
              <RowProgramCard
                title={journey.title}
                subtitle={`${journey.durationWeeks} weeks · ${journey.minutesPerSession} min a day`}
                intensity={!current && journey === ranked[0] ? 'Best for you' : journey.level}
                image={journeyStill(journey, profile?.sex)}
                onPress={() => router.push(`/workout/journey/${journey.id}`)}
              />
            </StaggerItem>
          ))}
        </ResponsiveGrid>
      ) : (
        <Text style={styles.empty}>No programs match that search.</Text>
      )}

      <StaggerItem index={11} style={styles.section}>
        <SectionHeader title="Single workouts" style={{ marginBottom: 4 }} />
        <Text style={styles.hint}>Do one today, or add it to any day of your week.</Text>
        {searching ? null : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ width: '100%' }} contentContainerStyle={{ paddingBottom: 14, paddingRight: 8 }}>
            {PROGRAM_CATEGORIES.map((item) => (
              <Chip key={item.id} label={item.label} selected={category === item.id} onPress={() => setCategory(item.id)} />
            ))}
          </ScrollView>
        )}
      </StaggerItem>
      {shownWorkouts.length ? (
        <ResponsiveGrid gap={gap}>
          {shownWorkouts.map((workout, index) => (
            <StaggerItem key={workout.id} index={12 + Math.min(index, 5)}>
              <RowProgramCard
                title={workout.title}
                subtitle={`${workout.minutes} min · ${workout.exerciseIds.length} exercises`}
                intensity={workout.level}
                image={programStill(workout, profile?.sex)}
                onPress={() => router.push(`/workout/program/${workout.id}`)}
              />
            </StaggerItem>
          ))}
        </ResponsiveGrid>
      ) : (
        <Text style={styles.empty}>No workouts match that search.</Text>
      )}
      {shownWorkouts.length < workouts.length ? (
        <Pressable accessibilityRole="button" onPress={() => setShowAll(true)} style={styles.more}>
          <Text style={styles.moreText}>Show all {workouts.length}</Text>
        </Pressable>
      ) : null}

      <View style={[styles.section, styles.shortcuts]}>
        {SHORTCUTS.map(({ label, detail, tone, href }) => (
          <PressScale key={label} accessibilityRole="button" accessibilityLabel={`${label}, ${detail}`} onPress={() => router.push(href as never)} style={styles.shortcut}>
            <MetricGlyph tone={tone} size={34} />
            <Text style={styles.shortcutLabel}>{label}</Text>
            <Text style={styles.shortcutDetail} numberOfLines={1}>
              {detail}
            </Text>
          </PressScale>
        ))}
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 14, width: '100%' },
  hint: { color: act.muted, fontSize: 13.5, lineHeight: 19, fontWeight: '600', marginBottom: 14 },
  search: {
    minHeight: 48,
    borderRadius: 18,
    paddingHorizontal: 16,
    marginBottom: 14,
    width: '100%',
    fontSize: 15,
    color: act.ink,
    backgroundColor: '#0E1314',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  empty: { color: act.muted, fontSize: 14, marginBottom: 16 },
  more: { minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)', marginBottom: 8 },
  moreText: { color: act.ink, fontSize: 14, fontWeight: '800' },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  shortcut: {
    flexGrow: 1,
    flexBasis: '46%',
    padding: 14,
    borderRadius: 20,
    backgroundColor: '#0E1314',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  shortcutLabel: { color: act.ink, fontSize: 16, fontWeight: '800', marginTop: 10 },
  shortcutDetail: { color: act.muted, fontSize: 12.5, fontWeight: '600', marginTop: 2 },
});
