import { journeyById, liveOn, nextTrainingDay, plannedRunOn, runLabel, scheduledDay, trainingStatus, type TrainingCalendar } from '@flex/fitness-engine';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WATER_GOAL_ML, workoutHref, type DayLog, type PlannedMeal } from '@/src/data/calendar';
import { formatDayMonth, formatSleepHours, relativeDay } from '@/src/data/dates';
import type { MedCheckInRow, Profile } from '@/src/data/db';
import { formatDuration, paceSecPerKm } from '@/src/run/metrics';
import { act, MetricGlyph, SectionHeader, type MetricTone } from '@/src/ui/activity/primitives';
import { WorkoutCard } from '@/src/ui/home/HomeCards';
import { PressScale } from '@/src/ui/motion';
import { sessionStill } from '@/src/ui/photos';
import { openSession } from '@/src/ui/workout';
import { formatGlucoseLabel, formatPaceDisplay, formatRunDistance, formatWater, formatWeight, unitsOf } from '@/src/units/prefs';
import { DayPlanActions } from './DayPlanActions';

type AgendaProps = {
  calendar: TrainingCalendar;
  date: string;
  /** Undefined while the day is still loading. */
  log: DayLog | undefined;
  profile: Profile | null;
  hideCalories: boolean;
  /** Names the day. Off where the day is already named right above. */
  heading: boolean;
  onSelect: (date: string) => void;
};

type Row = {
  key: string;
  tone: MetricTone;
  title: string;
  detail: string;
  /** What there is to do, for something that is not logged yet. */
  action?: string;
  onPress?: () => void;
  extra?: ReactNode;
};

const MED_STATUS: Record<MedCheckInRow['status'], string> = {
  taken: 'Taken as planned',
  not_today: 'Not today',
  missed: 'Missed',
  skipped_with_clinician: 'Clinician-directed skip',
};

const open = (href: string) => () => router.push(href as never);
const count = (value: number, noun: string) => `${value} ${noun}${value === 1 ? '' : 's'}`;

/** The readings that matter to this member, so they are offered before the first one is logged. */
function tracked(profile: Profile | null) {
  const conditions: string[] = profile?.conditionIds ?? [];
  return {
    meds: !!profile?.medications.length,
    bp: conditions.includes('hypertension'),
    glucose: conditions.some((id) => id.includes('diabetes')),
  };
}

/** Everything planned and logged on one day. Each entry opens its own page. */
export function DayAgenda(props: AgendaProps) {
  const { calendar, date, log, profile, heading, onSelect } = props;
  const { today } = calendar;
  const status = trainingStatus(calendar, date);
  const day = scheduledDay(calendar, date);
  const live = liveOn(calendar, date);
  const done = calendar.workouts.filter((workout) => workout.date === date);
  const still = (label: string) => sessionStill(label, label === day?.label ? day.exerciseIds : undefined, profile?.sex);
  const rows = agendaRows(props);

  return (
    <View>
      {heading ? (
        <View style={styles.head}>
          <SectionHeader title={relativeDay(date, today)} style={styles.headTitle} />
          <Text style={styles.headDate}>{formatDayMonth(date)}</Text>
        </View>
      ) : null}

      {live ? <WorkoutCard image={still(live.label)} title={live.label} meta="" cta="Resume Workout" status="live" onPress={() => openSession(live.id)} /> : null}
      {done.map((workout) => (
        <WorkoutCard
          key={workout.id}
          image={still(workout.label)}
          title={workout.label}
          meta=""
          cta="View Session"
          status="done"
          onPress={open(`/workout/history/${workout.id}`)}
        />
      ))}
      {day && (status === 'planned' || status === 'missed') ? (
        <WorkoutCard
          image={still(day.label)}
          title={day.label}
          meta={`${day.minutes} min · ${day.kcal} kcal`}
          cta={date === today ? 'Start Workout' : 'View Workout'}
          status={status === 'missed' ? 'missed' : date === today ? null : 'upcoming'}
          onPress={open(workoutHref(day))}
        />
      ) : null}
      <DayPlanActions calendar={calendar} date={date} onSelect={onSelect} />

      {rows.length ? (
        <View style={styles.card}>
          <View style={styles.rows}>
            {rows.map(({ key, ...row }) => (
              <AgendaRow key={key} {...row} />
            ))}
          </View>
        </View>
      ) : log && !live && !done.length && status !== 'missed' ? (
        <View style={[styles.card, styles.notice]}>
          <Text style={styles.noticeBody}>{date < today ? 'Nothing was logged on this day.' : 'Nothing else is planned yet.'}</Text>
        </View>
      ) : null}
      {log && date < today ? <AddToDay date={date} log={log} profile={profile} trained={!!done.length} runPlanned={!!plannedRunOn(calendar, date)} /> : null}
    </View>
  );
}

function agendaRows({ calendar, date, log, profile, hideCalories, onSelect }: AgendaProps): Row[] {
  const { today } = calendar;
  const isToday = date === today;
  const status = trainingStatus(calendar, date);
  const journey = status === 'none' ? null : scheduledDay(calendar, date)?.journey;
  const units = unitsOf(profile);
  const rows: Row[] = [];

  if (status === 'rest') {
    const next = isToday ? nextTrainingDay(calendar) : null;
    rows.push({
      key: 'rest',
      tone: 'recovery',
      title: 'Rest day',
      detail: next ? `Next up: ${next.label} · ${relativeDay(next.date, today)}` : 'Recovery is part of the plan',
      onPress: next ? () => onSelect(next.date) : undefined,
    });
  }
  if (journey) {
    rows.push({
      key: 'journey',
      tone: 'challenge',
      title: journey.title,
      detail: `Week ${journey.week} of ${journeyById(journey.id)?.durationWeeks}`,
      onPress: open(`/workout/journey/${journey.id}`),
    });
  }
  if (!log) return rows;

  for (const run of log.runs) {
    rows.push({
      key: run.id,
      tone: 'run',
      title: run.title || 'Run',
      detail: `${formatRunDistance(run.distanceM, units.distanceUnit)} · ${formatDuration(run.durationMs)} · ${formatPaceDisplay(paceSecPerKm(run.distanceM, run.durationMs), units.distanceUnit)} /${units.distanceUnit}`,
      onPress: open(`/run/detail?id=${run.id}`),
    });
  }
  const plannedRun = plannedRunOn(calendar, date);
  if (plannedRun) {
    rows.push({
      key: 'run',
      tone: 'run',
      title: runLabel(plannedRun),
      detail: date < today ? 'Planned, not logged' : 'Planned',
      action: isToday ? 'Start' : date < today ? 'Log' : undefined,
      onPress: isToday ? open('/run') : date < today ? open(`/run/manual?date=${date}&km=${plannedRun.km}`) : undefined,
    });
  } else if (isToday && !log.runs.length) rows.push({ key: 'run', tone: 'run', title: 'Run', detail: 'Outdoor or treadmill', action: 'Start', onPress: open('/run') });

  const foods = log.meals.length;
  const kcal = Math.round(log.meals.reduce((sum, meal) => sum + meal.kcal, 0));
  const mealPlan = `/nutrition/meal-plan?date=${date}`;
  if (date > today && log.plannedMeals.length) {
    rows.push({
      key: 'food',
      tone: 'food',
      title: 'Meals',
      detail: `${count(log.plannedMeals.length, 'meal')} planned`,
      onPress: open(mealPlan),
      extra: <PlannedMeals meals={log.plannedMeals} />,
    });
  } else if (foods || isToday || log.plannedMeals.length) {
    rows.push({
      key: 'food',
      tone: 'food',
      title: 'Food',
      detail: !foods ? (isToday ? 'Nothing logged yet' : 'Nothing logged') : hideCalories ? count(foods, 'food') : `${count(foods, 'food')} · ${kcal.toLocaleString('en-US')} kcal`,
      action: foods ? undefined : 'Log',
      onPress: open(`/nutrition/diary?date=${date}`),
      extra: log.plannedMeals.length ? <PlannedMeals meals={log.plannedMeals} onPress={open(mealPlan)} /> : undefined,
    });
  }

  /** Something the member writes down. A row opens its log page for this day. */
  const entry = (tone: MetricTone, title: string, value: string | null, prompt: string, href: string) => {
    if (value || isToday) rows.push({ key: title, tone, title, detail: value ?? prompt, action: value ? undefined : 'Log', onPress: open(isToday ? href : `${href}?date=${date}`) });
  };
  entry('water', 'Water', log.waterMl ? `${formatWater(log.waterMl, units.volumeUnit)} of ${formatWater(WATER_GOAL_ML, units.volumeUnit)}` : null, `Goal ${formatWater(WATER_GOAL_ML, units.volumeUnit)}`, '/nutrition/water');
  entry('sleep', 'Sleep', log.sleepHours ? formatSleepHours(log.sleepHours) : null, 'How did you sleep?', '/health/sleep');
  const { checkIn } = log;
  entry('recovery', 'Check-in', checkIn && `Energy ${checkIn.energy} · Soreness ${checkIn.soreness} · Stress ${checkIn.stress}`, 'How do you feel?', '/recovery/check-in');
  const tracks = tracked(profile);
  if (log.meds || tracks.meds) entry('pulse', 'Medication', log.meds && MED_STATUS[log.meds], 'Rhythm check-in', '/health/meds');
  if (log.bp || tracks.bp) entry('heart', 'Blood pressure', log.bp, 'Not logged yet', '/health/bp');
  if (log.glucoseMgDl || tracks.glucose) {
    entry('glucose', 'Blood glucose', log.glucoseMgDl ? formatGlucoseLabel(log.glucoseMgDl, units.glucoseUnit) : null, 'Not logged yet', '/health/glucose');
  }

  if (log.weightKg) {
    rows.push({ key: 'weight', tone: 'weight', title: 'Weight', detail: formatWeight(log.weightKg, units.weightUnit), onPress: open(isToday ? '/progress/weight/new' : `/progress/weight/new?date=${date}`) });
  }
  if (log.measured) rows.push({ key: 'measured', tone: 'tape', title: 'Measurements', detail: 'Tape check saved', onPress: open(isToday ? '/progress/measurements' : `/progress/measurements?date=${date}`) });
  if (log.photos) rows.push({ key: 'photos', tone: 'photo', title: 'Progress photos', detail: count(log.photos, 'photo'), onPress: open(isToday ? '/progress/photos' : `/progress/photos?date=${date}`) });
  if (log.steps) rows.push({ key: 'steps', tone: 'steps', title: 'Steps', detail: Math.round(log.steps).toLocaleString('en-US'), onPress: open(`/progress/activity?date=${date}`) });
  return rows;
}

/** What is still missing on a day that is over. Planned runs and meals have their own row. */
function AddToDay({ date, log, profile, trained, runPlanned }: { date: string; log: DayLog; profile: Profile | null; trained: boolean; runPlanned: boolean }) {
  const tracks = tracked(profile);
  const missing = [
    !trained && { label: 'Workout', href: '/workout/add' },
    !log.runs.length && !runPlanned && { label: 'Run', href: '/run/manual' },
    !log.meals.length && !log.plannedMeals.length && { label: 'Food', href: '/nutrition/diary' },
    !log.waterMl && { label: 'Water', href: '/nutrition/water' },
    !log.sleepHours && { label: 'Sleep', href: '/health/sleep' },
    !log.checkIn && { label: 'Check-in', href: '/recovery/check-in' },
    !log.weightKg && { label: 'Weight', href: '/progress/weight/new' },
    tracks.meds && !log.meds && { label: 'Medication', href: '/health/meds' },
    tracks.bp && !log.bp && { label: 'Blood pressure', href: '/health/bp' },
    tracks.glucose && !log.glucoseMgDl && { label: 'Blood glucose', href: '/health/glucose' },
    !log.measured && { label: 'Measurements', href: '/progress/measurements' },
    !log.photos && { label: 'Photos', href: '/progress/photos' },
  ].filter((item) => !!item);
  if (!missing.length) return null;
  return (
    <View style={styles.add}>
      <Text style={styles.addTitle}>Add to this day</Text>
      <View style={styles.addRow}>
        {missing.map(({ label, href }) => (
          <PressScale key={label} accessibilityRole="button" accessibilityLabel={`Add ${label.toLowerCase()}`} onPress={open(`${href}?date=${date}`)} style={styles.addPill}>
            <Text style={styles.addText}>+ {label}</Text>
          </PressScale>
        ))}
      </View>
    </View>
  );
}

function AgendaRow({ tone, title, detail, action, onPress, extra }: Omit<Row, 'key'>) {
  const content = (
    <>
      <MetricGlyph tone={tone} size={36} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.rowDetail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      {action ? <Text style={styles.rowAction}>{action}</Text> : onPress ? <Text style={styles.chevron}>›</Text> : null}
    </>
  );
  return (
    <View style={styles.rowWrap}>
      {onPress ? (
        <PressScale accessibilityRole="button" accessibilityLabel={[title, detail, action].filter(Boolean).join(', ')} onPress={onPress} style={styles.row}>
          {content}
        </PressScale>
      ) : (
        <View accessible accessibilityLabel={`${title}, ${detail}`} style={styles.row}>
          {content}
        </View>
      )}
      {extra}
    </View>
  );
}

/** The day's meal plan. A meal is ticked once it was eaten and never marked as missed. */
function PlannedMeals({ meals, onPress }: { meals: PlannedMeal[]; onPress?: () => void }) {
  const list = meals.map((meal) => (
    <View key={meal.mealType} style={styles.meal}>
      <View style={[styles.tick, meal.logged && styles.tickOn]}>{meal.logged ? <Text style={styles.tickMark}>✓</Text> : null}</View>
      <Text style={styles.mealText} numberOfLines={1}>
        {meal.mealType} <Text style={styles.mealName}>· {meal.name}</Text>
      </Text>
    </View>
  ));
  if (!onPress) return <View style={styles.meals}>{list}</View>;
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={`Meal plan, ${meals.filter((meal) => meal.logged).length} of ${meals.length} eaten`} onPress={onPress} style={styles.meals}>
      {list}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 10 },
  headTitle: { width: 'auto', marginBottom: 0 },
  headDate: { color: act.muted, fontSize: 13, fontWeight: '700', marginBottom: 3 },
  card: {
    borderRadius: 24,
    overflow: 'hidden',
    marginBottom: 18,
    backgroundColor: '#0E1314',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  notice: { padding: 16 },
  noticeBody: { color: act.muted, fontSize: 14, lineHeight: 20 },
  // Pulls the first divider out of sight under the card's edge.
  rows: { marginTop: -StyleSheet.hairlineWidth },
  rowWrap: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: act.hairline },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  rowTitle: { color: act.ink, fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
  rowDetail: { color: act.muted, fontSize: 13, fontWeight: '600', marginTop: 2, fontVariant: ['tabular-nums'] },
  rowAction: { color: act.lime, fontSize: 13, fontWeight: '800' },
  chevron: { color: act.faint, fontSize: 22, lineHeight: 24, fontWeight: '600' },
  add: { marginBottom: 18 },
  addTitle: { color: act.muted, fontSize: 13, fontWeight: '700', marginBottom: 10 },
  addRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  addPill: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  addText: { color: act.ink, fontSize: 13.5, fontWeight: '700' },
  meals: { paddingLeft: 62, paddingRight: 14, paddingBottom: 14, gap: 8 },
  meal: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  tick: { width: 17, height: 17, borderRadius: 9, borderWidth: 1.4, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: act.lime, borderColor: act.lime },
  tickMark: { color: '#0A0D0E', fontSize: 10.5, lineHeight: 13, fontWeight: '900' },
  mealText: { flex: 1, color: act.soft, fontSize: 13.5, fontWeight: '700' },
  mealName: { color: act.muted, fontWeight: '600' },
});
