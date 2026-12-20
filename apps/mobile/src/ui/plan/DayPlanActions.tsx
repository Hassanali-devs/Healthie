import { addDays, canMoveWorkout, easyRunKmCap, canPlanRun, plannedRunOn, runLabel, scheduledDay, trainingStatus, type TrainingCalendar } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatDayMonth, formatShortDay, relativeDay } from '@/src/data/dates';
import { movePlannedRun, saveWorkoutMove, setPlannedRun, setWorkout, undoChange } from '@/src/data/planChanges';
import { useApp } from '@/src/state/app';
import { changePlan } from '@/src/state/training';
import { useBodyCare } from '@/src/state/useBodyCare';
import { act } from '@/src/ui/activity/primitives';
import { PressScale } from '@/src/ui/motion';

/** How far ahead a workout or run can move. */
const MOVE_DAYS = 14;
const RUN_KM = [3, 5, 8, 10];
/** A shorter first step for new runners the body check asks to build up gently. */
const GENTLE_RUN_KM = [2, 3, 5, 8, 10];

type Choosing = 'workout' | 'run' | 'distance';

/** What the member can change about this day's plan. Choices open right below the buttons. */
export function DayPlanActions({ calendar, date, onSelect }: { calendar: TrainingCalendar; date: string; onSelect: (date: string) => void }) {
  const { db, account, profile } = useApp();
  const [choosing, setChoosing] = useState<Choosing | null>(null);
  const care = useBodyCare();
  const beginner = !profile?.experience || profile.experience === 'beginner';
  // Steer, don't lock: every distance stays, the longer ones are marked as something to build up to.
  const kmCap = care ? easyRunKmCap(care, beginner) : null;
  const { today } = calendar;
  const status = trainingStatus(calendar, date);
  const day = scheduledDay(calendar, date);
  const run = plannedRunOn(calendar, date);
  const ahead = date >= today;
  const missed = status === 'missed';

  function change(save: (member: { db: NonNullable<typeof db>; userId: string }) => Promise<void>, next = date) {
    if (!db || !account) return;
    setChoosing(null);
    void changePlan(db, account.id, profile, () => save({ db, userId: account.id })).then(() => {
      if (next !== date) onSelect(next);
    });
  }

  const toggle = (next: Choosing) => () => setChoosing(choosing === next ? null : next);
  const days = Array.from({ length: MOVE_DAYS }, (_, offset) => addDays(today, offset));
  const actions = [
    (missed || status === 'planned') && { label: run ? 'Move workout' : 'Move', onPress: toggle('workout'), open: choosing === 'workout' },
    ahead && status === 'planned' && { label: 'Swap', onPress: () => router.push(`/workout/add?date=${date}`) },
    ahead && status === 'planned' && { label: 'Remove', onPress: () => change(({ db: to, userId }) => setWorkout(to, userId, date, null)) },
    ahead && (status === 'rest' || status === 'none') && { label: 'Add workout', onPress: () => router.push(`/workout/add?date=${date}`) },
    canPlanRun(calendar, date) && { label: 'Add run', onPress: toggle('distance'), open: choosing === 'distance' },
    run && { label: 'Move run', onPress: toggle('run'), open: choosing === 'run' },
    run && ahead && { label: 'Remove run', onPress: () => change(({ db: to, userId }) => setPlannedRun(to, userId, date, null)) },
    ahead && day?.changed && status !== 'done' && status !== 'live' && { label: 'Undo change', onPress: () => change(({ db: to, userId }) => undoChange(to, userId, date)) },
  ].filter((action) => !!action);
  if (!actions.length) return null;

  const dayName = (to: string) => (to <= addDays(today, 1) ? relativeDay(to, today) : formatShortDay(to));
  const choices =
    choosing === 'workout'
      ? days
          .filter((to) => canMoveWorkout(calendar, date, to))
          .map((to) => {
            const other = trainingStatus(calendar, to) === 'planned' ? scheduledDay(calendar, to) : null;
            return {
              key: to,
              label: dayName(to),
              detail: other ? `Trade with ${other.label}` : 'Free',
              spoken: `${formatDayMonth(to)}, ${other ? `trade with ${other.label}` : 'free'}`,
              onPress: () => change(({ db: at, userId }) => saveWorkoutMove(at, userId, calendar, date, to), to),
            };
          })
      : choosing === 'run' && run
        ? days
            .filter((to) => canPlanRun(calendar, to))
            .map((to) => ({
              key: to,
              label: dayName(to),
              detail: null,
              spoken: formatDayMonth(to),
              onPress: () => change(({ db: at, userId }) => movePlannedRun(at, userId, run, to), to),
            }))
        : choosing === 'distance'
          ? (kmCap === null ? RUN_KM : GENTLE_RUN_KM).map((km) => ({
              key: String(km),
              label: `${km} km`,
              detail: kmCap === null ? null : km <= kmCap ? 'Good start' : 'Build up to it',
              spoken: kmCap === null ? runLabel({ km }) : `${runLabel({ km })}, ${km <= kmCap ? 'good start' : 'build up to it'}`,
              onPress: () => change(({ db: at, userId }) => setPlannedRun(at, userId, date, km, run?.runType ?? null)),
            }))
          : [];

  return (
    <View style={styles.root}>
      <View style={styles.actions}>
        {actions.map(({ label, onPress, open }) => (
          <PressScale
            key={label}
            accessibilityRole="button"
            accessibilityState={open === undefined ? undefined : { expanded: open }}
            sense="select"
            hitSlop={4}
            onPress={onPress}
            style={[styles.pill, open && styles.pillOpen]}
          >
            <Text style={[styles.pillText, open && { color: act.lime }]}>{label}</Text>
          </PressScale>
        ))}
      </View>
      {choices.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.choices} contentContainerStyle={{ gap: 8 }}>
          {choices.map((choice) => (
            <PressScale key={choice.key} accessibilityRole="button" accessibilityLabel={choice.spoken} sense="commit" onPress={choice.onPress} style={styles.choice}>
              <Text style={styles.choiceLabel}>{choice.label}</Text>
              {choice.detail ? (
                <Text style={styles.choiceDetail} numberOfLines={1}>
                  {choice.detail}
                </Text>
              ) : null}
            </PressScale>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginBottom: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 15,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  pillOpen: { backgroundColor: 'rgba(199,255,50,0.1)', borderColor: 'rgba(199,255,50,0.5)' },
  pillText: { color: act.ink, fontSize: 13.5, fontWeight: '800' },
  choices: { marginTop: 10, flexGrow: 0 },
  choice: {
    minWidth: 74,
    maxWidth: 170,
    minHeight: 50,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#0E1314',
    borderWidth: 1,
    borderColor: 'rgba(199,255,50,0.35)',
  },
  choiceLabel: { color: act.ink, fontSize: 14, fontWeight: '800' },
  choiceDetail: { color: act.muted, fontSize: 12, fontWeight: '600', marginTop: 2 },
});
