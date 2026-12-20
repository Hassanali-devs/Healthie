import {
  journeyById,
  plannedRunOn,
  programById,
  readinessFromCheckIn,
  runLabel,
  scheduledDay,
  sumNutrients,
  trainingStatus,
  trainingTally,
  weekOf,
  type CoachBrief,
  type CoachBriefItem,
} from '@flex/fitness-engine';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import FlexHomeHero, { type HealthStatus } from '@/src/ui/FlexHomeHero';
import { listSessionCounts, WATER_GOAL_ML, workoutHref } from '@/src/data/calendar';
import {
  addMedCheckIn,
  getActiveJourneyEnrollment,
  getActiveSession,
  getDailyAggregate,
  getTargets,
  latestBp,
  latestCheckIn,
  latestGlucose,
  latestSleep,
  listDailyAggregates,
  listMeals,
  syncJourneyEnrollmentWeek,
  addWater,
  waterTotal,
  type CheckInRow,
  type DailyMetricRow,
  type JourneyEnrollment,
  type MealItem,
  type MedCheckInRow,
  type SessionRecord,
  type Targets,
} from '@/src/data/db';
import { currentWeek, formatSleepHours, greeting, todayISO } from '@/src/data/dates';
import { loadCoachBrief } from '@/src/data/loadCoachBrief';
import { sense } from '@/src/sense';
import {
  confirmRestDay,
  isRestDayConfirmed,
  getGamificationPrefs,
  getStreakSnapshot,
  nextAttainable,
  type AchievementView,
  type StreakSnapshot,
} from '@/src/gamification';
import { hasRequestedHealthAccess, runHealthSync } from '@/src/health/sync';
import { useConnectHealth } from '@/src/health/useConnectHealth';
import { RunEntryCard } from '@/src/run/components/RunEntryCard';
import { getActiveRun } from '@/src/run/db';
import { useApp } from '@/src/state/app';
import { refreshTraining, useTraining } from '@/src/state/training';
import { formatGlucoseLabel, unitsOf } from '@/src/units/prefs';
import { firstName } from '@/src/ui/cinematic/narrative';
import { SectionHeader } from '@/src/ui/activity/primitives';
import { TodayActivityCard } from '@/src/ui/activity/TodayActivityCard';
import { CoachBriefCard } from '@/src/ui/coach/CoachBriefCard';
import { TabScreen } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { athleteSex, pairedPhotos, photos, restStill, sessionStill } from '@/src/ui/photos';
import { useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';
import { AchievementsRow, HydrationCard, NutritionCard, RecoveryCard, WeeklyActivityCard, WorkoutCard } from '@/src/ui/home/HomeCards';
import { YourWeekStrip } from '@/src/ui/YourWeekStrip';
import { openSession } from '@/src/ui/workout';
import { refreshHomeWidgets } from '@/src/widgets/sync';

const STEP_GOAL = 10_000;
const WEEK_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function formatSyncStamp(iso: string | null | undefined): string | undefined {
  if (!iso) return undefined;
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return undefined;
  const today = todayISO();
  const day = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
  const time = at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (day === today) return `Last sync: Today, ${time}`;
  return `Last sync: ${day}, ${time}`;
}

function checkInReadinessPct(checkIn: CheckInRow | null): number | null {
  if (!checkIn) return null;
  const rough = checkIn.energy - Math.max(0, checkIn.soreness - 3) - Math.max(0, checkIn.stress - 3);
  return Math.max(28, Math.min(96, Math.round(((rough + 3) / 8) * 100)));
}

export default function Today() {
  const theme = useTheme();
  const { gutter } = useResponsive();
  const { db, account, profile } = useApp();
  const calendar = useTraining((state) => state.calendar);
  const health = useConnectHealth();
  const { fullSnap } = useLocalSearchParams<{ fullSnap?: string }>();
  const captureScroll = fullSnap === '1' || fullSnap === 'true';
  const contentPad = { paddingHorizontal: gutter };

  const [meals, setMeals] = useState<MealItem[]>([]);
  const [targets, setTargets] = useState<Targets | null>(null);
  const [active, setActive] = useState<SessionRecord | null>(null);
  const [checkIn, setCheckIn] = useState<CheckInRow | null>(null);
  const [glucoseLabel, setGlucoseLabel] = useState<string | null>(null);
  const [bpLabel, setBpLabel] = useState<string | null>(null);
  const [sleepManual, setSleepManual] = useState<string | null>(null);
  const [streak, setStreak] = useState<StreakSnapshot | null>(null);
  const [restConfirmed, setRestConfirmed] = useState(false);
  const [nextBadge, setNextBadge] = useState<AchievementView | null>(null);
  const [streaksVisible, setStreaksVisible] = useState(true);
  const [journeyEnrollment, setJourneyEnrollment] = useState<JourneyEnrollment | null>(null);
  const [coachBrief, setCoachBrief] = useState<CoachBrief | null>(null);
  const [steps, setSteps] = useState<DailyMetricRow | null>(null);
  const [activeEnergy, setActiveEnergy] = useState<DailyMetricRow | null>(null);
  const [sleepAgg, setSleepAgg] = useState<DailyMetricRow | null>(null);
  const [rhrAgg, setRhrAgg] = useState<DailyMetricRow | null>(null);
  const [sessionsToday, setSessionsToday] = useState(0);
  const [weekSteps, setWeekSteps] = useState<DailyMetricRow[]>([]);
  const [waterMl, setWaterMl] = useState(0);
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  const today = todayISO();
  const week = currentWeek();
  const heroName = firstName(profile?.displayName);
  const isSelectedToday = selectedDate === today;

  const openBriefItem = useCallback(
    (item: CoachBriefItem) => {
      const action = item.action;
      if (!action) return;

      if (item.id === 'meds-important' && db && account) {
        const statuses: { value: MedCheckInRow['status']; label: string }[] = [
          { value: 'taken', label: 'Taken as planned' },
          { value: 'not_today', label: 'Not today' },
          { value: 'missed', label: 'Missed — will ask clinician' },
          { value: 'skipped_with_clinician', label: 'Clinician-directed skip' },
        ];
        Alert.alert('Meds rhythm check', 'Timing habit only — never dosing advice.', [
          ...statuses.map((status) => ({
            text: status.label,
            onPress: () => {
              void (async () => {
                await addMedCheckIn(db, account.id, {
                  status: status.value,
                  localDate: todayISO(),
                  note: 'Rhythm check-in only. No dosing advice.',
                });
                void sense.play('success');
                const next = await loadCoachBrief({ db, userId: account.id, profile });
                setCoachBrief(next);
              })();
            },
          })),
          { text: 'Open meds', onPress: () => router.push('/health/meds' as never) },
          { text: 'Cancel', style: 'cancel' },
        ]);
        return;
      }

      if (action.href) router.push(action.href as never);
    },
    [account, db, profile],
  );

  const load = useCallback(() => {
    if (!db || !account) return;
    void refreshTraining(db, account.id);
    void loadCoachBrief({ db, userId: account.id, profile }).then(setCoachBrief);
    listMeals(db, account.id, today, today).then(setMeals);
    getTargets(db, account.id).then(setTargets);
    getActiveSession(db, account.id).then(setActive);
    getActiveRun(db, account.id).then((run) => setActiveRunId(run?.id ?? null));
    getActiveJourneyEnrollment(db, account.id).then(async (row) => {
      if (!row) {
        setJourneyEnrollment(null);
        return;
      }
      const journey = journeyById(row.journeyId);
      if (!journey) {
        setJourneyEnrollment(row);
        return;
      }
      const synced = await syncJourneyEnrollmentWeek(db, account.id, row.id, journey.durationWeeks);
      setJourneyEnrollment(synced?.status === 'active' ? synced : synced?.status === 'completed' ? null : row);
    });
    latestCheckIn(db, account.id).then(setCheckIn);
    void (async () => {
      const glucoseUnit = unitsOf(profile).glucoseUnit;
      const imported = await getDailyAggregate(db, account.id, today, 'blood_glucose');
      if (imported && imported.value > 0) {
        setGlucoseLabel(formatGlucoseLabel(imported.value, glucoseUnit));
        return;
      }
      const row = await latestGlucose(db, account.id);
      setGlucoseLabel(row ? formatGlucoseLabel(row.mgDl, glucoseUnit) : null);
    })();
    latestBp(db, account.id).then((row) => setBpLabel(row ? `${row.systolic}/${row.diastolic}` : null));
    latestSleep(db, account.id).then((row) => setSleepManual(row ? formatSleepHours(row.hours) : null));
    getGamificationPrefs(db, account.id).then((prefs) => setStreaksVisible(prefs.streaksVisible));
    getStreakSnapshot(db, account.id).then(setStreak);
    nextAttainable(db, account.id).then(setNextBadge);
    isRestDayConfirmed(db, account.id, today).then(setRestConfirmed);
    waterTotal(db, account.id, today).then((row) => setWaterMl(row.total));
    getDailyAggregate(db, account.id, today, 'steps').then(setSteps);
    getDailyAggregate(db, account.id, today, 'active_energy').then(setActiveEnergy);
    listSessionCounts(db, account.id, today, today).then(([row]) => setSessionsToday(Math.round(row?.value ?? 0)));
    listDailyAggregates(db, account.id, week.from, week.to, 'steps').then(setWeekSteps);
    void (async () => {
      const todaySleep = await getDailyAggregate(db, account.id, today, 'sleep');
      if (todaySleep && todaySleep.value > 0) {
        setSleepAgg(todaySleep);
      } else {
        const recent = await listDailyAggregates(db, account.id, week.from, today, 'sleep');
        const last = [...recent].reverse().find((row) => row.value > 0) ?? null;
        setSleepAgg(last);
      }
    })();
    void (async () => {
      const todayRhr = await getDailyAggregate(db, account.id, today, 'resting_heart_rate');
      if (todayRhr && todayRhr.value > 0) {
        setRhrAgg(todayRhr);
      } else {
        const recent = await listDailyAggregates(db, account.id, week.from, today, 'resting_heart_rate');
        const last = [...recent].reverse().find((row) => row.value > 0) ?? null;
        setRhrAgg(last);
      }
    })();
  }, [db, account, today, week.from, week.to, profile]);

  useFocusEffect(
    useCallback(() => {
      load();
      void health.refresh();
      if (db && account) {
        void refreshHomeWidgets(db, account.id, profile);
        void hasRequestedHealthAccess(db, account.id).then((ready) => {
          if (!ready) return;
          void runHealthSync(db, account.id).then(() => {
            load();
            void health.refresh();
          });
        });
      }
    }, [load, db, account, profile, health.refresh]),
  );

  const day = calendar ? scheduledDay(calendar, selectedDate) : null;
  const plannedRun = calendar && plannedRunOn(calendar, today);
  const dayStatus = calendar ? trainingStatus(calendar, selectedDate) : 'none';
  const completedForSelected = calendar?.workouts.find((workout) => workout.date === selectedDate) ?? null;
  const weekTally = calendar ? trainingTally(calendar, weekOf(today)) : null;
  const activeDates = useMemo(() => new Set([...(calendar?.workouts ?? []), ...(calendar?.runs ?? [])].map((session) => session.date)), [calendar]);
  const totals = sumNutrients(meals.map((meal) => ({ kcal: meal.kcal, proteinG: meal.proteinG, carbsG: meal.carbsG, fatG: meal.fatG })));
  const hideCalories = profile?.hideCalorieTargets || targets?.hideCalories;
  const stepsValue = steps ? Math.round(steps.value) : 0;
  const stepsRemaining = Math.max(0, STEP_GOAL - stepsValue);
  const activeKcal = activeEnergy ? Math.round(activeEnergy.value) : 0;
  const sleepLabel =
    sleepAgg && sleepAgg.value > 0
      ? formatSleepHours(sleepAgg.value)
      : sleepManual;
  const readiness = readinessFromCheckIn(checkIn);
  const recoveryPct = checkInReadinessPct(checkIn);
  const rhrLabel = rhrAgg && rhrAgg.value > 0 ? String(Math.round(rhrAgg.value)) : null;
  const lastSyncLabel = formatSyncStamp(
    steps?.updatedAt ?? activeEnergy?.updatedAt ?? sleepAgg?.updatedAt ?? rhrAgg?.updatedAt,
  );
  const heroHealthStatus: HealthStatus =
    health.busy || health.state === 'connecting'
      ? 'syncing'
      : health.state === 'connected' || (health.state === 'empty' && lastSyncLabel)
        ? 'connected'
        : health.state === 'unknown'
          ? 'unavailable'
          : 'disconnected';

  const activeJourney = journeyEnrollment ? journeyById(journeyEnrollment.journeyId) : undefined;
  const journeyWeekSession = day?.journey ? programById(day.journey.programId) : undefined;

  const showActiveSession = Boolean(active && (isSelectedToday || active.localDate === selectedDate));
  const toDo = dayStatus === 'planned' || dayStatus === 'missed' ? day : null;
  const workoutTitle = showActiveSession
    ? active!.label || 'Resume workout'
    : completedForSelected
      ? completedForSelected.label || 'Workout done'
      : toDo
        ? toDo.label
        : dayStatus === 'rest'
          ? 'Recovery day'
          : 'No workout planned';
  // Nothing to train, so there is no session to picture: show the athlete resting.
  const isRestDay = !showActiveSession && !completedForSelected && !toDo;
  const workoutImage = isRestDay
    ? restStill(profile?.sex)
    : sessionStill(workoutTitle, showActiveSession ? active!.exercises.map((block) => block.exerciseId) : day?.exerciseIds, profile?.sex);
  const workoutSectionTitle = isSelectedToday ? 'Today’s Workout' : 'Workout';
  const workoutMeta = [
    toDo && !showActiveSession ? `${toDo.minutes} min` : null,
    toDo && !showActiveSession ? `${toDo.kcal} kcal` : null,
    showActiveSession ? 'In progress' : null,
    !showActiveSession && completedForSelected ? 'Completed' : null,
    !isSelectedToday && !completedForSelected && selectedDate > today ? 'Upcoming' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const workoutCta = showActiveSession
    ? 'Resume Workout'
    : completedForSelected
      ? 'View Session'
      : toDo
        ? isSelectedToday
          ? 'Start Workout'
          : 'View Workout'
        : 'Open Plan';

  const weekBars = useMemo(() => {
    const byDate = new Map(weekSteps.map((row) => [row.localDate, row.value]));
    return WEEK_LABELS.map((label, index) => {
      const [y, m, d] = week.from.split('-').map(Number);
      const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + index));
      const iso = date.toISOString().slice(0, 10);
      return { label, value: byDate.get(iso) ?? 0, iso, isToday: iso === today };
    });
  }, [weekSteps, week.from, today]);

  const conditions = (profile?.conditionIds ?? []).filter((id) => id && id !== 'none');
  const protectiveBits = [
    glucoseLabel && conditions.some((id) => id.includes('diabetes')) ? `Glucose ${glucoseLabel}` : null,
    bpLabel && conditions.includes('hypertension') ? `BP ${bpLabel}` : null,
  ].filter(Boolean) as string[];

  const openPlan = () => router.push({ pathname: '/(tabs)/train', params: { date: selectedDate } });
  const openTodayPlan = () => {
    if (showActiveSession && active) {
      openSession(active.id);
      return;
    }
    if (completedForSelected) {
      router.push(`/workout/history/${completedForSelected.id}`);
      return;
    }
    if (toDo) {
      router.push(workoutHref(toDo));
      return;
    }
    openPlan();
  };

  const quickAddWater = useCallback(async () => {
    if (!db || !account) return;
    await addWater(db, account.id, today, 250);
    const row = await waterTotal(db, account.id, today);
    setWaterMl(row.total);
    void refreshHomeWidgets(db, account.id, profile);
  }, [db, account, today, profile]);

  const onSelectWeekDate = useCallback((iso: string) => {
    setSelectedDate(iso);
  }, []);

  // Only for a day off: the workout card already leads a training day.
  const isRestToday = !!calendar && trainingStatus(calendar, today) === 'rest';

  const greetLine = `${greeting().replace(/\.$/, '')},`;

  return (
    <TabScreen autoScroll={captureScroll} flushTop showBrand={false}>
      <FlexHomeHero
        firstName={heroName || undefined}
        sex={profile?.sex}
        greeting={greetLine}
        unreadNotifications={false}
        onNotifications={() => router.push('/settings/notifications')}
        onProfile={() => router.push('/settings')}
      />

      <View style={contentPad}>
        {/* Today's activity */}
        <StaggerItem index={1}>
          <View style={{ marginTop: -14 }}>
          <TodayActivityCard
            title="Today’s Activity"
            steps={stepsValue}
            goal={STEP_GOAL}
            onPress={() => router.push('/progress/activity')}
            source={{
              provider: health.providerLabel,
              status: heroHealthStatus,
              onPress: () => {
                if (health.needsConnect) void health.connect().then(() => load());
                else router.push('/settings/health');
              },
            }}
            tiles={[
              { tone: 'energy', label: 'Active', value: activeKcal ? String(activeKcal) : '—', unit: activeKcal ? 'kcal' : undefined },
              { tone: 'heart', label: 'Resting', value: rhrLabel ?? '—', unit: rhrLabel ? 'bpm' : undefined },
              { tone: 'sleep', label: 'Sleep', value: sleepLabel ?? '—' },
              { tone: 'exercise', label: 'Exercise', value: sessionsToday ? String(sessionsToday) : '—', unit: sessionsToday ? (sessionsToday === 1 ? 'session' : 'sessions') : undefined },
            ]}
          />
          </View>
        </StaggerItem>

        <StaggerItem index={2}>
          <RunEntryCard
            resume={!!activeRunId}
            stepsRemaining={stepsRemaining}
            planned={plannedRun && runLabel(plannedRun)}
            onPress={() => router.push(activeRunId ? '/run/active' : '/run')}
          />
        </StaggerItem>

        {isRestToday ? (
          <StaggerItem index={3}>
            <SectionHeader title="Rest day" />
            <View style={[styles.card, styles.darkCard]}>
              <Text style={{ color: theme.ink, fontSize: 16, fontWeight: '700', lineHeight: 22, marginBottom: 14 }}>
                {restConfirmed ? 'Rest day confirmed. It counts toward your streak.' : 'Nothing to train today. Confirm it and your streak carries on.'}
              </Text>
              <PressScale
                accessibilityRole="button"
                accessibilityLabel={restConfirmed ? 'Log a check-in' : 'Confirm rest day'}
                onPress={async () => {
                  if (restConfirmed) {
                    router.push('/recovery/check-in');
                    return;
                  }
                  if (!db || !account) return;
                  await confirmRestDay(db, account.id, today);
                  void sense.play('success');
                  load();
                }}
                style={[styles.primaryBtn, { backgroundColor: restConfirmed ? theme.surface : theme.primary }]}
              >
                
                <Text style={{ color: restConfirmed ? theme.ink : theme.onPrimary, fontWeight: '800', fontSize: 15 }}>
                  {restConfirmed ? 'Log a check-in' : 'Confirm rest day'}
                </Text>
              </PressScale>
            </View>
          </StaggerItem>
        ) : null}

      {/* Week strip + day's workout */}
      <StaggerItem index={4}>
        <YourWeekStrip
          selectedDate={selectedDate}
          onSelectDate={onSelectWeekDate}
          completedDates={activeDates}
        />
        <SectionHeader title={workoutSectionTitle} action="View plan" onAction={openPlan} />
        <WorkoutCard
          image={workoutImage}
          widePhoto={isRestDay}
          title={workoutTitle}
          meta={workoutMeta}
          cta={workoutCta}
          status={showActiveSession ? 'live' : completedForSelected ? 'done' : dayStatus === 'missed' ? 'missed' : selectedDate > today ? 'upcoming' : null}
          onPress={openTodayPlan}
        />
      </StaggerItem>

      {/* Nutrition + Hydration */}
      <StaggerItem index={5}>
        <View style={styles.splitRow}>
          <NutritionCard
            kcal={totals.kcal}
            kcalTarget={targets?.kcal ?? null}
            meals={meals.length}
            hideCalories={!!hideCalories}
            protein={{ value: totals.proteinG, target: targets?.proteinG ?? null }}
            carbs={{ value: totals.carbsG, target: targets?.carbsG ?? null }}
            fat={{ value: totals.fatG, target: targets?.fatG ?? null }}
            onPress={() => router.push('/(tabs)/fuel')}
            onLog={() => router.push('/nutrition/search')}
          />
          <HydrationCard
            ml={waterMl}
            goalMl={WATER_GOAL_ML}
            bottle={photos.hydration_bottle}
            onPress={() => router.push('/nutrition/water')}
            onQuickAdd={quickAddWater}
          />
        </View>
      </StaggerItem>

      {/* Weekly activity */}
      <StaggerItem index={6}>
        <SectionHeader title="Weekly Activity" action="Progress" onAction={() => router.push('/(tabs)/progress')} />
        <WeeklyActivityCard
          bars={weekBars}
          goal={STEP_GOAL}
          onOpenDay={(iso) => router.push({ pathname: '/progress/activity', params: { date: iso } })}
        />
      </StaggerItem>

      {/* Recovery — check-in based, not a medical score */}
      <StaggerItem index={7}>
        <SectionHeader title="Recovery" />
        <RecoveryCard
          pct={recoveryPct}
          photo={pairedPhotos.stage_health[athleteSex(profile?.sex)]}
          status={recoveryPct == null ? 'How do you feel?' : readiness.label.includes('Ready') ? 'Good to train' : 'Train carefully'}
          note={recoveryPct == null ? '30-second check-in unlocks today’s readiness.' : readiness.note}
          onPress={() => router.push('/recovery/check-in')}
        />
      </StaggerItem>

      {/* Protective vitals when relevant */}
      {protectiveBits.length ? (
        <StaggerItem index={8}>
          <View style={[styles.card, styles.darkCard]}>
            <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>YOUR LOGS</Text>
            <Text style={{ color: theme.ink, fontWeight: '700', marginTop: 8 }}>{protectiveBits.join(' · ')}</Text>
            <Text style={{ color: theme.muted, fontSize: 12, marginTop: 6, lineHeight: 17 }}>Self-logged · not a diagnosis.</Text>
          </View>
        </StaggerItem>
      ) : null}

      {coachBrief ? (
        <StaggerItem index={9}>
          <CoachBriefCard
            brief={coachBrief}
            onOpenItem={openBriefItem}
            onOpenAction={() => {
              const href = coachBrief.nextAction?.href;
              if (href) router.push(href as never);
              else router.push('/(tabs)/coach');
            }}
          />
        </StaggerItem>
      ) : null}

      {/* Achievements */}
      {streaksVisible ? (
        <StaggerItem index={10}>
          <SectionHeader title="Achievements" action="All" onAction={() => router.push('/achievements')} />
          <AchievementsRow
            tiles={[
              { tone: 'streak', value: String(streak?.current ?? 0), label: 'Day streak', onPress: () => router.push('/achievements') },
              { tone: 'workouts', value: String(weekTally ? weekTally.workouts + weekTally.runs : 0), label: 'This week', onPress: () => router.push('/(tabs)/progress') },
              {
                tone: 'trophy',
                value: nextBadge ? `${nextBadge.current}/${nextBadge.target}` : '✓',
                label: nextBadge?.title ?? 'Weekly goal',
                progress: nextBadge && nextBadge.target > 0 ? nextBadge.current / nextBadge.target : undefined,
                onPress: () => router.push('/achievements'),
              },
            ]}
          />
        </StaggerItem>
      ) : null}

      {activeJourney && journeyEnrollment ? (
        <StaggerItem index={11}>
          <PressScale
            accessibilityRole="button"
            onPress={() => router.push(`/workout/journey/${activeJourney.id}`)}
            style={[styles.card, styles.darkCard]}
          >
            <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>YOUR PROGRAM</Text>
            <Text style={{ color: theme.ink, fontSize: 22, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, marginTop: 6 }}>{activeJourney.title}</Text>
            <Text style={{ color: theme.muted, marginTop: 4 }}>
              Week {journeyEnrollment.currentWeek} of {activeJourney.durationWeeks}
              {journeyWeekSession ? ` · ${journeyWeekSession.title}` : ''}
            </Text>
          </PressScale>
        </StaggerItem>
      ) : null}
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    padding: 16,
    marginBottom: 12,
    width: '100%',
  },
  darkCard: {
    borderRadius: 24,
    backgroundColor: '#0E1314',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 4,
  },
  splitRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
    width: '100%',
  },
});
