import { liveOn, plannedRunOn, runCount, runLabel, scheduledDay, trainingStatus, type TrainingCalendar } from '@flex/fitness-engine';
import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { DayLog } from '@/src/data/calendar';
import { formatLongDate, formatShortDay } from '@/src/data/dates';
import { act } from '@/src/ui/activity/primitives';
import { PressScale } from '@/src/ui/motion';
import { restStill, sessionStill, type AthleteSex } from '@/src/ui/photos';

type WeekPlanProps = {
  calendar: TrainingCalendar;
  dates: string[];
  logs: Map<string, DayLog>;
  sex: AthleteSex | null | undefined;
  /** The day that shows its details. */
  open: string | null;
  onToggle: (date: string) => void;
  /** The details of the open day. */
  children: ReactNode;
};

/** Seven days on one screen: what the coach planned, what is done. A tap opens the day in place. */
export function WeekPlan({ dates, open, children, ...row }: WeekPlanProps) {
  return (
    <View style={styles.list}>
      {dates.map((date) => (
        <View key={date}>
          <DayRow {...row} date={date} open={date === open} />
          {date === open ? (
            <Animated.View entering={FadeIn.duration(200)} style={styles.details}>
              {children}
            </Animated.View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function DayRow({ calendar, date, logs, sex, open, onToggle }: Omit<WeekPlanProps, 'dates' | 'open' | 'children'> & { date: string; open: boolean }) {
  const { today } = calendar;
  const isToday = date === today;
  const status = trainingStatus(calendar, date);
  const day = scheduledDay(calendar, date);
  const done = calendar.workouts.filter((workout) => workout.date === date);
  const live = liveOn(calendar, date);
  const log = logs.get(date);
  const run = plannedRunOn(calendar, date);

  const logged = done.at(-1) ?? live;
  // A workout logged from a program is stored as "Program · W2 · Workout".
  const workout = logged?.label.split(' · ').at(-1) ?? (status === 'planned' || status === 'missed' ? day?.label : null);
  const asPlanned = !!day && workout === day.label;
  const title = workout ?? (status === 'rest' ? 'Rest day' : 'No workout');
  const details = [
    asPlanned && `${day.minutes} min`,
    run ? runLabel(run) : log?.runs.length ? runCount(log.runs.length) : null,
    log?.plannedMeals.length ? `${log.plannedMeals.length} meals` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const state = status === 'done' ? 'Done' : status === 'live' ? 'Started' : status === 'missed' ? 'Missed' : isToday ? 'Today' : null;
  const [weekday, number] = formatShortDay(date).split(' ');

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={[formatLongDate(date), state, title, details].filter(Boolean).join(', ')}
      sense="select"
      onPress={() => onToggle(date)}
      style={[styles.row, isToday && styles.rowToday, open && styles.rowOpen]}
    >
      <View style={styles.date}>
        <Text style={[styles.weekday, isToday && { color: act.lime }]}>{weekday}</Text>
        <Text style={[styles.number, isToday && { color: act.lime }]} maxFontSizeMultiplier={1.2}>
          {number}
        </Text>
      </View>
      <View style={styles.thumb}>
        <Image
          source={workout ? sessionStill(workout, asPlanned ? day.exerciseIds : undefined, sex) : restStill(sex)}
          style={styles.photo}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.title, !workout && { color: act.soft }]} numberOfLines={1}>
          {title}
        </Text>
        {details ? (
          <Text style={styles.detail} numberOfLines={2}>
            {details}
          </Text>
        ) : null}
      </View>
      {state ? (
        <View style={[styles.state, status === 'done' && styles.stateDone, isToday && status !== 'done' && styles.stateToday]}>
          <Text style={[styles.stateText, status === 'done' ? { color: '#0A0D0E' } : isToday ? { color: act.lime } : null]}>{state}</Text>
        </View>
      ) : null}
      <Text style={[styles.chevron, open && { transform: [{ rotate: '90deg' }] }]}>›</Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, marginBottom: 22 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 66,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 12,
    borderRadius: 20,
    backgroundColor: '#0E1314',
    borderWidth: 1,
    borderColor: act.hairline,
  },
  rowToday: { borderColor: 'rgba(199,255,50,0.5)' },
  rowOpen: { backgroundColor: 'rgba(255,255,255,0.1)' },
  date: { width: 36, alignItems: 'center' },
  weekday: { color: act.muted, fontSize: 12, fontWeight: '800' },
  number: { color: act.ink, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  thumb: { width: 52, height: 52, borderRadius: 15, overflow: 'hidden', backgroundColor: '#06090A' },
  photo: { width: 52, height: 52 },
  copy: { flex: 1, minWidth: 0 },
  title: { color: act.ink, fontSize: 15.5, fontWeight: '800', letterSpacing: -0.3 },
  detail: { color: act.muted, fontSize: 12.5, fontWeight: '600', marginTop: 3 },
  state: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' },
  stateDone: { backgroundColor: act.lime },
  stateToday: { backgroundColor: 'rgba(199,255,50,0.12)' },
  stateText: { color: act.soft, fontSize: 11, fontWeight: '800' },
  chevron: { color: act.faint, fontSize: 22, lineHeight: 24, fontWeight: '600' },
  details: { paddingTop: 12 },
});
