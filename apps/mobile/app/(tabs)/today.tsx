import {
  journeyById,
  programById,
  readinessFromCheckIn,
  sessionForJourneyWeek,
  sumNutrients,
  type CoachBrief,
  type CoachBriefItem,
} from '@flex/fitness-engine';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import FlexHomeHero, { type HealthStatus } from '@/src/ui/FlexHomeHero';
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
  listSessions,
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
import { currentWeek, greeting, todayISO, weekdayIndex } from '@/src/data/dates';
import { loadCoachBrief } from '@/src/data/loadCoachBrief';
import { sense } from '@/src/sense';
import {
  confirmRestDay,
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
import { formatGlucoseLabel, unitsOf } from '@/src/units/prefs';
import { firstName } from '@/src/ui/cinematic/narrative';
import { SectionHeader } from '@/src/ui/activity/primitives';
import { TodayActivityCard } from '@/src/ui/activity/TodayActivityCard';
import { CoachBriefCard } from '@/src/ui/coach/CoachBriefCard';
import { GuidanceRail } from '@/src/ui/GuidanceRail';
import { Icon, TabScreen } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { photos, restStill, sessionStill } from '@/src/ui/photos';
import { useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';
import { AchievementsRow, HydrationCard, NutritionCard, RecoveryCard, WeeklyActivityCard, WorkoutCard } from '@/src/ui/home/HomeCards';
import { YourWeekStrip } from '@/src/ui/YourWeekStrip';
import { openSession } from '@/src/ui/workout';
import { refreshHomeWidgets } from '@/src/widgets/sync';

const STEP_GOAL = 10_000;
const WATER_GOAL_ML = 3000;
const WEEK_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function formatSleepHours(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m <= 0) return `${h}h`;
  return `${h}h ${m}m`;
}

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
  const { db, account, profile, plan } = useApp();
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
  const [nextBadge, setNextBadge] = useState<AchievementView | null>(null);
  const [streaksVisible, setStreaksVisible] = useState(true);
  const [weekSessions, setWeekSessions] = useState(0);
  const [completedSessionDates, setCompletedSessionDates] = useState<Set<string>>(() => new Set());
  const [completedSessionByDate, setCompletedSessionByDate] = useState<Map<string, { id: string; label: string }>>(
    () => new Map(),
  );
  const [journeyEnrollment, setJourneyEnrollment] = useState<JourneyEnrollment | null>(null);
  const [coachBrief, setCoachBrief] = useState<CoachBrief | null>(null);
  const [steps, setSteps] = useState<DailyMetricRow | null>(null);
  const [activeEnergy, setActiveEnergy] = useState<DailyMetricRow | null>(null);
  const [sleepAgg, setSleepAgg] = useState<DailyMetricRow | null>(null);
  const [rhrAgg, setRhrAgg] = useState<DailyMetricRow | null>(null);
  const [workoutsAgg, setWorkoutsAgg] = useState<DailyMetricRow | null>(null);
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
                const next = await loadCoachBrief({ db, userId: account.id, profile, plan });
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
    [account, db, plan, profile],
  );

  const load = useCallback(() => {
    if (!db || !account) return;
    void loadCoachBrief({ db, userId: account.id, profile, plan }).then(setCoachBrief);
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
    listSessions(db, account.id).then((rows) => {
      const doneThisWeek = rows.filter(
        (row) => row.status === 'completed' && row.localDate >= week.from && row.localDate <= week.to,
      );
      setWeekSessions(doneThisWeek.length);
      const completed = new Set<string>();
      const byDate = new Map<string, { id: string; label: string }>();
      for (const row of rows) {
        if (row.status !== 'completed') continue;
        completed.add(row.localDate);
        if (!byDate.has(row.localDate)) byDate.set(row.localDate, { id: row.id, label: row.label });
      }
      setCompletedSessionDates(completed);
      setCompletedSessionByDate(byDate);
    });
    waterTotal(db, account.id, today).then((row) => setWaterMl(row.total));
    getDailyAggregate(db, account.id, today, 'steps').then(setSteps);
    getDailyAggregate(db, account.id, today, 'active_energy').then(setActiveEnergy);
    getDailyAggregate(db, account.id, today, 'workouts').then(setWorkoutsAgg);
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
  }, [db, account, today, week.from, week.to, profile, plan]);

  useFocusEffect(
    useCallback(() => {
      load();
      void health.refresh();
      if (db && account) {
        void refreshHomeWidgets(db, account.id, profile, plan);
        void hasRequestedHealthAccess(db, account.id).then((ready) => {
          if (!ready) return;
          void runHealthSync(db, account.id).then(() => {
            load();
            void health.refresh();
          });
        });
      }
    }, [load, db, account, profile, plan, health.refresh]),
  );

  const todayPlanDay = plan?.plan.days[weekdayIndex(today)];
  const selectedPlanDay = plan?.plan.days[weekdayIndex(selectedDate)];
  const day = isSelectedToday ? todayPlanDay : selectedPlanDay;
  const completedForSelected = completedSessionByDate.get(selectedDate) ?? null;
  const totals = sumNutrients(meals.map((meal) => ({ kcal: meal.kcal, proteinG: meal.proteinG, carbsG: meal.carbsG, fatG: meal.fatG })));
  const hideCalories = profile?.hideCalorieTargets || targets?.hideCalories;
  const guidance = coachBrief?.cards ?? [];
  const stepsValue = steps ? Math.round(steps.value) : 0;
  const stepsRemaining = Math.max(0, STEP_GOAL - stepsValue);
  const activeKcal = activeEnergy ? Math.round(activeEnergy.value) : 0;
  const sleepLabel =
    sleepAgg && sleepAgg.value > 0
      ? formatSleepHours(sleepAgg.value)
      : sleepManual;
  const exerciseMin =
    isSelectedToday && active?.status === 'active'
      ? null
      : day?.kind === 'training'
        ? day.minutes
        : isSelectedToday && workoutsAgg && workoutsAgg.value > 0
          ? Math.round(workoutsAgg.value) * 30
          : null;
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
  const journeyWeekSession = useMemo(() => {
    if (!activeJourney || !journeyEnrollment) return undefined;
    const pick = sessionForJourneyWeek(activeJourney, journeyEnrollment.currentWeek, weekdayIndex(selectedDate));
    return pick ? programById(pick.programId) : undefined;
  }, [activeJourney, journeyEnrollment, selectedDate]);

  const showActiveSession = Boolean(isSelectedToday && active);
  const workoutTitle = showActiveSession
    ? active!.label || 'Resume workout'
    : completedForSelected
      ? completedForSelected.label || 'Workout done'
      : day?.kind === 'training'
        ? day.label
        : journeyWeekSession?.title ?? 'Recovery day';
  const workoutMinutes = showActiveSession
    ? undefined
    : day?.kind === 'training'
      ? day.minutes
      : journeyWeekSession?.minutes;
  const workoutKcal =
    day?.kind === 'training'
      ? Math.round(day.minutes * 8)
      : journeyWeekSession?.estimatedKcal;
  // Nothing to train, so there is no session to picture: show the athlete resting.
  const isRestDay = !showActiveSession && !completedForSelected && day?.kind !== 'training' && !journeyWeekSession;
  const workoutImage = isRestDay
    ? restStill(profile?.sex)
    : sessionStill(
        workoutTitle,
        showActiveSession
          ? active!.exercises.map((block) => block.exerciseId)
          : day?.exerciseIds ?? journeyWeekSession?.exerciseIds,
        profile?.sex,
      );
  const workoutSectionTitle = isSelectedToday ? 'Today’s Workout' : 'Workout';
  const workoutMeta = [
    workoutMinutes ? `${workoutMinutes} min` : null,
    workoutKcal ? `${workoutKcal} kcal` : null,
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
      : isSelectedToday && day?.kind === 'training'
        ? 'Start Workout'
        : isSelectedToday
          ? 'Open Train'
          : day?.kind === 'training' || journeyWeekSession
            ? 'View Plan'
            : 'Open Train';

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

  const openTodayPlan = () => {
    if (showActiveSession && active) {
      openSession(active.id);
      return;
    }
    if (completedForSelected) {
      openSession(completedForSelected.id);
      return;
    }
    if (day?.kind === 'training') {
      router.push(`/workout/template/plan-${day.weekday}`);
      return;
    }
    if (journeyWeekSession) {
      router.push(`/workout/program/${journeyWeekSession.id}`);
      return;
    }
    router.push('/(tabs)/train');
  };

  const quickAddWater = useCallback(async () => {
    if (!db || !account) return;
    await addWater(db, account.id, today, 250);
    const row = await waterTotal(db, account.id, today);
    setWaterMl(row.total);
    void refreshHomeWidgets(db, account.id, profile, plan);
  }, [db, account, today, profile, plan]);

  const onSelectWeekDate = useCallback((iso: string) => {
    setSelectedDate(iso);
  }, []);

  // Steps-left lives on the Run card. Keep Priority only for rest / recovery days.
  const priorityCopy =
    stepsRemaining > 0 || todayPlanDay?.kind === 'training' || active
      ? null
      : {
          title: 'Recovery focus',
          body: 'No programmed session today.',
          cta: 'Log a check-in',
          href: '/recovery/check-in' as const,
        };

  const greetLine = `${greeting().replace(/\.$/, '')},`;

  return (
    <TabScreen autoScroll={captureScroll} flushTop showBrand={false}>
      <FlexHomeHero
        firstName={heroName || undefined}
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
              exerciseMin != null
                ? { tone: 'exercise', label: 'Exercise', value: String(exerciseMin), unit: 'min' }
                : workoutsAgg
                  ? { tone: 'exercise', label: 'Workouts', value: String(Math.round(workoutsAgg.value)) }
                  : { tone: 'exercise', label: 'Exercise', value: '—' },
            ]}
          />
          </View>
        </StaggerItem>

        <StaggerItem index={2}>
          <RunEntryCard
            resume={!!activeRunId}
            stepsRemaining={stepsRemaining}
            onPress={() => router.push(activeRunId ? '/run/active' : '/run')}
          />
        </StaggerItem>

        {priorityCopy ? (
          <StaggerItem index={3}>
            <SectionHeader title="Priority" />
            <View style={[styles.card, styles.darkCard]}>
              <Text style={{ color: theme.ink, fontSize: 16, fontWeight: '700', lineHeight: 22, marginBottom: 14 }}>
                {priorityCopy.title} · {priorityCopy.body}
              </Text>
              <PressScale
                accessibilityRole="button"
                accessibilityLabel={priorityCopy.cta}
                onPress={() => {
                  if (priorityCopy.href) router.push(priorityCopy.href as never);
                }}
                style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
              >
                <Icon name="play" color={theme.onPrimary} size={16} />
                <Text style={{ color: theme.onPrimary, fontWeight: '800', fontSize: 15, marginLeft: 8 }}>{priorityCopy.cta}</Text>
              </PressScale>
              {todayPlanDay?.kind !== 'training' && !active ? (
                <PressScale
                  accessibilityRole="button"
                  accessibilityLabel="Confirm rest day"
                  onPress={async () => {
                    if (!db || !account) return;
                    await confirmRestDay(db, account.id, today);
                    load();
                  }}
                  style={styles.softLink}
                >
                  <Text style={{ color: theme.primary, fontWeight: '700' }}>Confirm rest day</Text>
                </PressScale>
              ) : null}
            </View>
          </StaggerItem>
        ) : null}

      {/* Week strip + day's workout */}
      <StaggerItem index={2}>
        <YourWeekStrip
          selectedDate={selectedDate}
          onSelectDate={onSelectWeekDate}
          completedDates={completedSessionDates}
        />
        <SectionHeader title={workoutSectionTitle} action="View plan" onAction={() => router.push('/(tabs)/train')} />
        <WorkoutCard
          image={workoutImage}
          widePhoto={isRestDay}
          title={workoutTitle}
          meta={workoutMeta}
          cta={workoutCta}
          status={showActiveSession ? 'live' : completedForSelected ? 'done' : !isSelectedToday && selectedDate > today ? 'upcoming' : null}
          onPress={openTodayPlan}
        />
      </StaggerItem>

      {/* Nutrition + Hydration */}
      <StaggerItem index={3}>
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
      <StaggerItem index={3}>
        <SectionHeader title="Weekly Activity" action="Progress" onAction={() => router.push('/(tabs)/progress')} />
        <WeeklyActivityCard
          bars={weekBars}
          goal={STEP_GOAL}
          onOpenDay={(iso) => router.push({ pathname: '/progress/activity', params: { date: iso } })}
        />
      </StaggerItem>

      {/* Recovery — check-in based, not a medical score */}
      <StaggerItem index={4}>
        <SectionHeader title="Recovery" />
        <RecoveryCard
          pct={recoveryPct}
          photo={photos.recovery_hd}
          status={recoveryPct == null ? 'How do you feel?' : readiness.label.includes('Ready') ? 'Good to train' : 'Train carefully'}
          note={recoveryPct == null ? '30-second check-in unlocks today’s readiness.' : readiness.note}
          onPress={() => router.push('/recovery/check-in')}
        />
      </StaggerItem>

      {/* Protective vitals when relevant */}
      {protectiveBits.length ? (
        <StaggerItem index={4}>
          <View style={[styles.card, styles.darkCard]}>
            <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>YOUR LOGS</Text>
            <Text style={{ color: theme.ink, fontWeight: '700', marginTop: 8 }}>{protectiveBits.join(' · ')}</Text>
            <Text style={{ color: theme.muted, fontSize: 12, marginTop: 6, lineHeight: 17 }}>Self-logged · not a diagnosis.</Text>
          </View>
        </StaggerItem>
      ) : null}

      {coachBrief ? (
        <StaggerItem index={4}>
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
      ) : (
        <GuidanceRail cards={guidance} title="Protective focus" />
      )}

      {/* Achievements */}
      {streaksVisible ? (
        <StaggerItem index={5}>
          <SectionHeader title="Achievements" action="All" onAction={() => router.push('/achievements')} />
          <AchievementsRow
            tiles={[
              { tone: 'streak', value: String(streak?.current ?? 0), label: (streak?.current ?? 0) === 1 ? 'Day streak' : 'Day streak', onPress: () => router.push('/achievements') },
              { tone: 'workouts', value: String(weekSessions), label: 'This week', onPress: () => router.push('/(tabs)/progress') },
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
        <StaggerItem index={5}>
          <PressScale
            accessibilityRole="button"
            onPress={() => router.push(`/workout/journey/${activeJourney.id}`)}
            style={[styles.card, styles.darkCard]}
          >
            <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>YOUR JOURNEY</Text>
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
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    width: '100%',
  },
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
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  ringCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  statStack: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityHead: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  priorityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 4,
  },
  softLink: {
    alignSelf: 'center',
    paddingVertical: 10,
  },
  workoutCard: {
    borderRadius: 28,
    overflow: 'hidden',
    marginBottom: 18,
    width: '100%',
  },
  workoutMedia: {
    width: '100%',
    height: 168,
  },
  workoutBody: {
    padding: 16,
  },
  splitRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
    width: '100%',
  },
  splitCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: 28,
    padding: 14,
  },
  waterTrack: {
    height: 8,
    borderRadius: 8,
    overflow: 'hidden',
    marginTop: 10,
    marginBottom: 8,
  },
  waterFill: {
    height: 8,
    borderRadius: 8,
  },
  bottle: {
    width: '100%',
    height: 148,
    marginTop: 2,
  },
  weekBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 128,
    paddingTop: 8,
  },
  weekCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  weekBar: {
    width: 18,
    borderRadius: 10,
  },
  recoveryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  achieveRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
    width: '100%',
  },
  achieveCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: 22,
    padding: 12,
    alignItems: 'flex-start',
  },
  achieveIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
});
