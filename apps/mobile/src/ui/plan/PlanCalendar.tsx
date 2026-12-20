import { addDays, addMonths, monthWeeks, plannedRunOn, runCount, trainingStatus, trainingTally, weekdayOf, weekOf, type TrainingCalendar, type TrainingStatus, type TrainingTally } from '@flex/fitness-engine';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeInLeft, FadeInRight, runOnJS } from 'react-native-reanimated';
import { loadDayLogs, loadDietVersions, type DayLog } from '@/src/data/calendar';
import { formatLongDate, formatMonth, formatShortDate } from '@/src/data/dates';
import { getTargets, type Db, type Profile, type Targets } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { refreshTraining, useTraining } from '@/src/state/training';
import { act, metricTone } from '@/src/ui/activity/primitives';
import { Segment } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { useResponsive } from '@/src/ui/responsive';
import { displayTitle } from '@/src/ui/typography';
import { CoachPlan } from './CoachPlan';
import { DayAgenda } from './DayAgenda';
import { WeekPlan } from './WeekPlan';

const WEEK = 'Week';
const MONTH = 'Month';
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const ROW_HEIGHT = 58;
const LEGEND_HEIGHT = 54;
const ON_LIME = '#0A0D0E';

const marks = {
  run: { color: metricTone.run.color, label: 'Run' },
  food: { color: metricTone.food.color, label: 'Food' },
  health: { color: metricTone.sleep.color, label: 'Health' },
};

const statusLabel: Record<TrainingStatus, string> = {
  done: 'Workout done',
  live: 'Workout in progress',
  planned: 'Workout planned',
  missed: 'Workout missed',
  rest: 'Rest day',
  none: 'No workout planned',
};

const statusStyle: Partial<Record<TrainingStatus, ViewStyle>> = {
  done: { backgroundColor: act.lime, borderColor: act.lime },
  live: { backgroundColor: 'rgba(199,255,50,0.16)', borderColor: act.lime },
  planned: { borderColor: 'rgba(199,255,50,0.6)', borderStyle: 'dashed' },
  missed: { borderColor: 'rgba(255,255,255,0.32)' },
};

/** The first day of the week or month that shows this date. */
function pageOf(date: string, view: string): string {
  return view === MONTH ? `${date.slice(0, 7)}-01` : weekOf(date)[0]!;
}

/** The coach's plan, then the week as a list of days or the month as a grid. */
export function PlanCalendar() {
  const { db, account, profile } = useApp();
  const calendar = useTraining((state) => state.calendar);
  if (!db || !account || !calendar) return null;
  return <Calendar db={db} userId={account.id} profile={profile} calendar={calendar} />;
}

function Calendar({ db, userId, profile, calendar }: { db: Db; userId: string; profile: Profile | null; calendar: TrainingCalendar }) {
  const { titleSize } = useResponsive();
  const { today } = calendar;
  const { date: linked } = useLocalSearchParams<{ date?: string }>();
  /** Null follows today, also when the day changes while the app is open. */
  const [picked, setPicked] = useState<string | null>(null);
  const [view, setView] = useState(WEEK);
  /** The week starts closed, so all seven days fit on the screen. */
  const [open, setOpen] = useState(false);
  /** A new id remounts the grid, so each page slides in from the side it came from. */
  const [page, setPage] = useState({ id: 0, direction: 0 });
  const [logs, setLogs] = useState<Map<string, DayLog>>(() => new Map());
  const [targets, setTargets] = useState<Targets | null>(null);
  const [meals, setMeals] = useState<number | null>(null);

  const selected = picked ?? today;
  const month = selected.slice(0, 7);
  const weeks = useMemo(() => monthWeeks(`${month}-01`), [month]);
  const from = weeks[0]![0]!;
  const to = weeks.at(-1)![6]!;
  const monthShown = view === MONTH;
  const week = weekOf(selected);
  const thisWeek = week.includes(today);

  useFocusEffect(
    useCallback(() => {
      let stale = false;
      void refreshTraining(db, userId);
      void Promise.all([loadDayLogs(db, userId, from, to), getTargets(db, userId), loadDietVersions(db, userId)]).then(([nextLogs, nextTargets, diets]) => {
        if (stale) return;
        setLogs(nextLogs);
        setTargets(nextTargets);
        setMeals(diets.at(-1)?.days[0]?.slots.length || null);
      });
      return () => {
        stale = true;
      };
    }, [db, userId, from, to]),
  );

  // Home can open the calendar on a certain day.
  useFocusEffect(
    useCallback(() => {
      if (!linked) return;
      setPicked(linked);
      setOpen(true);
      router.setParams({ date: undefined });
    }, [linked]),
  );

  const statuses = useMemo(
    () => new Map(weeks.flat().map((date) => [date, trainingStatus(calendar, date)])),
    [calendar, weeks],
  );
  const monthDates = weeks.flat().filter((date) => date.startsWith(month));
  const shown = pageOf(selected, view);
  const ahead = shown > today;
  const pageDates = monthShown ? monthDates : week;
  const tally = trainingTally(calendar, pageDates);
  const runs = ahead ? pageDates.filter((date) => plannedRunOn(calendar, date)).length : tally.runs;
  const show = useCallback(
    (date: string) => {
      setPicked(date === today ? null : date);
      const next = pageOf(date, view);
      if (next !== shown) setPage((current) => ({ id: current.id + 1, direction: next > shown ? 1 : -1 }));
    },
    [today, view, shown],
  );

  const turn = useCallback(
    (direction: 1 | -1) => {
      if (view === MONTH) {
        const first = addMonths(selected, direction);
        show(pageOf(today, view) === first ? today : first);
        return;
      }
      const next = weekOf(addDays(selected, 7 * direction));
      setOpen(false);
      show(next.includes(today) ? today : next[weekdayOf(selected)]!);
    },
    [view, selected, today, show],
  );

  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-16, 16])
        .failOffsetY([-14, 14])
        .onEnd((event) => {
          'worklet';
          if (Math.abs(event.translationX) > 44 || Math.abs(event.velocityX) > 480) runOnJS(turn)(event.translationX < 0 ? 1 : -1);
        }),
    [turn],
  );

  function changeView(next: string) {
    setView(next);
    setPage((current) => ({ ...current, direction: 0 }));
  }

  function toggle(date: string) {
    setOpen(!(open && date === selected));
    show(date);
  }

  /** A day that was planned into opens, so the change is in view. */
  function reveal(date: string) {
    setOpen(true);
    show(date);
  }

  const hideCalories = !!(targets?.hideCalories || profile?.hideCalorieTargets);
  const pageEntering = page.direction === 0 ? undefined : page.direction > 0 ? FadeInRight.duration(220) : FadeInLeft.duration(220);

  const agenda = (
    <DayAgenda calendar={calendar} date={selected} log={logs.get(selected)} profile={profile} hideCalories={hideCalories} heading={monthShown} onSelect={reveal} />
  );
  const head = (
    <View style={styles.head}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" style={styles.month} numberOfLines={1}>
          {monthShown ? formatMonth(selected) : thisWeek ? 'This week' : `${formatShortDate(week[0]!)} – ${formatShortDate(week[6]!)}`}
        </Text>
        <Text style={styles.tally} numberOfLines={1}>
          {tallyLabel({ ...tally, runs }, ahead)}
        </Text>
      </View>
      {(monthShown ? selected !== today : !thisWeek) ? (
        <PressScale accessibilityRole="button" accessibilityLabel="Go to today" sense="select" hitSlop={8} onPress={() => show(today)} style={styles.todayChip}>
          <Text style={styles.todayChipText}>Today</Text>
        </PressScale>
      ) : null}
      <Arrow glyph="‹" label={`Previous ${view.toLowerCase()}`} onPress={() => turn(-1)} />
      <Arrow glyph="›" label={`Next ${view.toLowerCase()}`} onPress={() => turn(1)} />
    </View>
  );

  return (
    <>
      <StaggerItem index={0} style={styles.titleRow}>
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.date}>{formatLongDate(today)}</Text>
          <Text accessibilityRole="header" style={[styles.title, displayTitle(titleSize)]}>
            Plan
          </Text>
        </View>
        <View style={styles.toggle}>
          <Segment options={[WEEK, MONTH]} value={view} onChange={changeView} />
        </View>
      </StaggerItem>

      <StaggerItem index={1}>
        <CoachPlan plan={calendar.plans.at(-1)} goal={profile?.goal ?? null} meals={meals} kcal={hideCalories ? null : (targets?.kcal ?? null)} />
      </StaggerItem>

      {monthShown ? (
        <StaggerItem index={2}>
          <View style={styles.card}>
            {head}
            <View style={styles.week} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {WEEKDAYS.map((label, index) => (
                <Text key={index} style={[styles.weekday, index === weekdayOf(today) && month === today.slice(0, 7) ? { color: act.lime } : null]}>
                  {label}
                </Text>
              ))}
            </View>
            <GestureDetector gesture={swipe}>
              <View collapsable={false}>
                <Animated.View key={page.id} entering={pageEntering}>
                  {weeks.map((dates) => (
                    <View key={dates[0]} style={styles.week}>
                      {dates.map((date) => {
                        const log = logs.get(date);
                        return (
                          <DayCell
                            key={date}
                            date={date}
                            status={statuses.get(date) ?? 'none'}
                            run={!!log?.runs.length}
                            runPlanned={date >= today && !!plannedRunOn(calendar, date)}
                            food={!!(log?.meals.length || log?.waterMl)}
                            health={!!log?.healthLogged}
                            selected={date === selected}
                            today={date === today}
                            dim={!date.startsWith(month)}
                            onSelect={show}
                          />
                        );
                      })}
                    </View>
                  ))}
                </Animated.View>
              </View>
            </GestureDetector>
            <Legend />
          </View>
          <Animated.View key={selected} entering={FadeIn.duration(180)}>
            {agenda}
          </Animated.View>
        </StaggerItem>
      ) : (
        <StaggerItem index={2}>
          {head}
          <GestureDetector gesture={swipe}>
            <View collapsable={false}>
              <Animated.View key={page.id} entering={pageEntering}>
                <WeekPlan calendar={calendar} dates={week} logs={logs} sex={profile?.sex} open={open ? selected : null} onToggle={toggle}>
                  {agenda}
                </WeekPlan>
              </Animated.View>
            </View>
          </GestureDetector>
        </StaggerItem>
      )}
    </>
  );
}

function tallyLabel({ planned, workouts, runs }: TrainingTally, ahead: boolean): string {
  const count = (value: number) => `${value} workout${value === 1 ? '' : 's'}`;
  if (ahead) return `${count(planned)}${runs ? ` · ${runCount(runs)}` : ''} planned`;
  const training = planned >= workouts && planned > 0 ? `${workouts} of ${count(planned)}` : count(workouts);
  return runs ? `${training} · ${runCount(runs)}` : training;
}

function Arrow({ glyph, label, onPress }: { glyph: string; label: string; onPress: () => void }) {
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={label} sense="select" hitSlop={6} onPress={onPress} style={styles.arrow}>
      <Text style={styles.arrowText}>{glyph}</Text>
    </PressScale>
  );
}

const DayCell = memo(function DayCell({
  date,
  status,
  run,
  runPlanned,
  food,
  health,
  selected,
  today,
  dim,
  onSelect,
}: {
  date: string;
  status: TrainingStatus;
  run: boolean;
  runPlanned: boolean;
  food: boolean;
  health: boolean;
  selected: boolean;
  today: boolean;
  dim: boolean;
  onSelect: (date: string) => void;
}) {
  const logged = [run && marks.run, food && marks.food, health && marks.health].filter((mark) => !!mark);
  const filled = status === 'done';
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={[formatLongDate(date), today ? 'today' : null, statusLabel[status], runPlanned ? 'Run planned' : null, ...logged.map((mark) => mark.label)].filter(Boolean).join(', ')}
      sense="select"
      onPress={() => onSelect(date)}
      style={[styles.cell, selected && styles.cellSelected]}
    >
      <View style={[styles.day, statusStyle[status], dim && styles.dim]}>
        <Text style={[styles.dayNumber, { color: filled ? ON_LIME : today ? act.lime : selected ? act.ink : act.soft }]} maxFontSizeMultiplier={1.2}>
          {Number(date.slice(8))}
        </Text>
        {today ? <View style={[styles.todayBar, filled && { backgroundColor: ON_LIME }]} /> : null}
      </View>
      <View style={[styles.marks, dim && styles.dim]}>
        {runPlanned ? <View style={[styles.mark, styles.runPlanned]} /> : null}
        {logged.map((mark) => (
          <View key={mark.label} style={[styles.mark, { backgroundColor: mark.color }]} />
        ))}
      </View>
    </PressScale>
  );
});

function Legend() {
  return (
    <View style={styles.legend}>
      <View style={styles.legendRow}>
        {(['done', 'planned', 'missed'] as const).map((status) => (
          <View key={status} style={styles.legendItem}>
            <View style={[styles.legendDay, statusStyle[status]]} />
            <Text style={styles.legendText}>{status[0]!.toUpperCase() + status.slice(1)}</Text>
          </View>
        ))}
      </View>
      <View style={styles.legendRow}>
        {Object.values(marks).map((mark) => (
          <View key={mark.label} style={styles.legendItem}>
            <View style={[styles.mark, { backgroundColor: mark.color }]} />
            <Text style={styles.legendText}>{mark.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 14 },
  date: { color: act.muted, fontSize: 13, fontWeight: '600', marginBottom: 4 },
  title: { color: act.ink },
  // The shared segment brings its own bottom margin.
  toggle: { width: 168, marginBottom: -14 },
  card: {
    borderRadius: 24,
    padding: 14,
    paddingBottom: 10,
    marginBottom: 20,
    backgroundColor: '#0E1314',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12, paddingLeft: 4 },
  month: { color: act.ink, fontSize: 18, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.5 },
  tally: { color: act.muted, fontSize: 12.5, fontWeight: '700', marginTop: 2 },
  todayChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(199,255,50,0.5)',
    backgroundColor: 'rgba(199,255,50,0.1)',
  },
  todayChipText: { color: act.lime, fontSize: 12, fontWeight: '800' },
  arrow: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' },
  arrowText: { color: act.ink, fontSize: 22, lineHeight: 24, fontWeight: '700', marginTop: -2 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', color: act.muted, fontSize: 11, fontWeight: '800', marginBottom: 4 },
  cell: {
    flex: 1,
    height: ROW_HEIGHT - 4,
    marginVertical: 2,
    marginHorizontal: 1,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  cellSelected: { backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.2)' },
  day: { width: 36, height: 36, borderRadius: 13, borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  dayNumber: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  todayBar: { position: 'absolute', bottom: 4, width: 12, height: 2.5, borderRadius: 2, backgroundColor: act.lime },
  dim: { opacity: 0.35 },
  marks: { flexDirection: 'row', gap: 3, height: 5, marginTop: 3 },
  mark: { width: 5, height: 5, borderRadius: 3 },
  runPlanned: { borderWidth: 1.2, borderColor: marks.run.color },
  legend: { height: LEGEND_HEIGHT, justifyContent: 'center', gap: 6 },
  legendRow: { flexDirection: 'row', justifyContent: 'center', gap: 18 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDay: { width: 12, height: 12, borderRadius: 4, borderWidth: 1.2 },
  legendText: { color: act.muted, fontSize: 11, fontWeight: '700' },
});
