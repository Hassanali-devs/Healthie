import { displayWeight } from '@flex/fitness-engine';
import { timelineLine } from '@/src/ui/cinematic';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import {
  listDailyAggregates,
  listSessions,
  listWeights,
  personalRecords,
  type DailyMetricRow,
  type WeightRow,
} from '@/src/data/db';
import { currentWeek, formatLongDate, todayISO, weekdayIndex } from '@/src/data/dates';
import { getGamificationPrefs, getStreakSnapshot, type StreakSnapshot } from '@/src/gamification';
import { daysAgoLocal } from '@/src/health/dates';
import { hasRequestedHealthAccess, runHealthSync } from '@/src/health/sync';
import { useConnectHealth } from '@/src/health/useConnectHealth';
import { useApp } from '@/src/state/app';
import { SectionHeader } from '@/src/ui/activity/primitives';
import { ConnectHealthBanner } from '@/src/ui/ConnectHealthBanner';
import { TabScreen } from '@/src/ui/kit';
import { AchievementsRow } from '@/src/ui/home/HomeCards';
import { StaggerItem } from '@/src/ui/motion';
import { achievementAssets } from '@/src/brand';
import { progressPhotos } from '@/src/ui/progress/progressPhotos';
import {
  QuickLogRow,
  ReviewGrid,
  TrainingWeekCard,
  TrendGrid,
  WeightTrendCard,
  type DayMetric,
  type TrainingDay,
  type TrendTileData,
  type WeightPoint,
} from '@/src/ui/progress/ProgressCards';
import { useTheme } from '@/src/ui/theme';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const TREND_DAYS = 90;

type SessionRow = { label: string; localDate: string };

/** Monday to Sunday, the same week that Weekly insights and the plan count. */
function weekDatesMondayFirst(): string[] {
  const [year, month, day] = currentWeek().from.split('-').map(Number);
  return Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(year!, month! - 1, day! + index)).toISOString().slice(0, 10));
}

const n = (value: number) => Math.round(value).toLocaleString('en-US');

function average(values: number[]): number | null {
  const present = values.filter((v) => v > 0);
  return present.length ? present.reduce((a, b) => a + b, 0) / present.length : null;
}

export default function Progress() {
  const theme = useTheme();
  const { db, account, profile, plan } = useApp();
  const [weights, setWeights] = useState<WeightRow[]>([]);
  const [records, setRecords] = useState(0);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [streak, setStreak] = useState<StreakSnapshot | null>(null);
  const [challengesEnabled, setChallengesEnabled] = useState(true);
  const [selectedDay, setSelectedDay] = useState(() => weekdayIndex());
  const [weekSteps, setWeekSteps] = useState<DailyMetricRow[]>([]);
  const [weekSleep, setWeekSleep] = useState<DailyMetricRow[]>([]);
  const [weekRhr, setWeekRhr] = useState<DailyMetricRow[]>([]);
  const [weekEnergy, setWeekEnergy] = useState<DailyMetricRow[]>([]);
  const health = useConnectHealth();
  const unit = profile?.weightUnit ?? (profile?.unitSystem === 'imperial' ? 'lb' : 'kg');
  const unitLabel = unit;
  const weekDates = useMemo(() => weekDatesMondayFirst(), []);
  const today = todayISO();

  const loadWeights = useCallback(async () => {
    if (!db || !account) return;
    const manual = await listWeights(db, account.id);
    if (manual.length) {
      setWeights(manual);
      return;
    }
    // Fall back to Apple Health / Health Connect body-mass aggregates when no local weigh-ins.
    const imported = await listDailyAggregates(db, account.id, daysAgoLocal(TREND_DAYS), today, 'weight');
    setWeights(
      imported.map((row, index) => ({
        id: `imported-weight-${row.localDate}-${index}`,
        weightKg: row.value,
        loggedAt: `${row.localDate}T12:00:00.000Z`,
        localDate: row.localDate,
      })),
    );
  }, [db, account, today]);

  const loadWeekHealth = useCallback(async () => {
    if (!db || !account) return;
    const from = weekDates[0]!;
    const to = weekDates[6]!;
    const [steps, sleep, rhr, energy] = await Promise.all([
      listDailyAggregates(db, account.id, from, to, 'steps'),
      listDailyAggregates(db, account.id, from, to, 'sleep'),
      listDailyAggregates(db, account.id, from, to, 'resting_heart_rate'),
      listDailyAggregates(db, account.id, from, to, 'active_energy'),
    ]);
    setWeekSteps(steps);
    setWeekSleep(sleep);
    setWeekRhr(rhr);
    setWeekEnergy(energy);
  }, [db, account, weekDates]);

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      void loadWeights();
      void loadWeekHealth();
      personalRecords(db, account.id).then((rows) => setRecords(rows.length));
      getStreakSnapshot(db, account.id).then(setStreak);
      getGamificationPrefs(db, account.id).then((prefs) => setChallengesEnabled(prefs.challengesEnabled));
      listSessions(db, account.id).then((rows) => {
        setSessions(rows.filter((row) => row.status === 'completed').map((row) => ({ label: row.label, localDate: row.localDate })));
      });
      void health.refresh();
      // Only hit HealthKit after the user has tapped Connect — querying first throws Code=5.
      void hasRequestedHealthAccess(db, account.id).then((ready) => {
        if (!ready) return;
        void runHealthSync(db, account.id).then(async () => {
          await loadWeights();
          await loadWeekHealth();
          await health.refresh();
        });
      });
    }, [db, account, health.refresh, loadWeights, loadWeekHealth]),
  );

  async function connectHealth() {
    await health.connect();
    await loadWeights();
    await loadWeekHealth();
    await health.refresh();
  }

  /* ── Weight trend ── */
  const trend = useMemo(() => {
    const cutoff = daysAgoLocal(TREND_DAYS);
    // One point per day (the last weigh-in wins) so double logs don't spike the curve.
    const byDay = new Map<string, number>();
    for (const row of weights) byDay.set(row.localDate, row.weightKg);
    const all: WeightPoint[] = [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, kg]) => ({ date, value: displayWeight(kg, unit) }));
    const recent = all.filter((p) => p.date >= cutoff);
    // Sparse logger? Widen to all-time rather than show a one-dot chart.
    const usingRecent = recent.length >= 2;
    return { points: usingRecent ? recent : all, label: usingRecent ? `${TREND_DAYS}D` : 'ALL' };
  }, [weights, unit]);
  const targetWeight = profile?.targetWeightKg ? displayWeight(profile.targetWeightKg, unit) : null;
  const goalTimeline = timelineLine(profile ?? {});

  /* ── Training week ── */
  const trainingDays: TrainingDay[] = useMemo(
    () =>
      weekDates.map((iso, index) => ({
        iso,
        label: DAYS[index]!,
        sessions: sessions.filter((s) => s.localDate === iso).map((s) => s.label),
        isToday: iso === today,
        isFuture: iso > today,
        planned: plan?.plan.days[weekdayIndex(iso)]?.kind === 'training',
      })),
    [weekDates, sessions, today, plan],
  );
  const plannedCount = plan?.plan.days.filter((day) => day.kind === 'training').length ?? 0;
  const weekTotal = trainingDays.reduce((sum, d) => sum + d.sessions.length, 0);

  /* ── Health series (Mon→Sun) ── */
  const series = (rows: DailyMetricRow[]) => weekDates.map((iso) => rows.find((row) => row.localDate === iso)?.value ?? 0);
  const steps = series(weekSteps);
  const sleep = series(weekSleep);
  const rhr = series(weekRhr);
  const energy = series(weekEnergy);
  const todayIndex = weekDates.indexOf(today);
  const selectedDate = weekDates[selectedDay] ?? today;

  const dayMetrics = (
    [
    steps[selectedDay]! > 0 ? { tone: 'steps' as const, value: n(steps[selectedDay]!), unit: 'steps' } : null,
    sleep[selectedDay]! > 0
      ? { tone: 'sleep' as const, value: `${Math.floor(sleep[selectedDay]!)}h ${Math.round((sleep[selectedDay]! % 1) * 60)}m`, unit: 'sleep' }
      : null,
    rhr[selectedDay]! > 0 ? { tone: 'heart' as const, value: n(rhr[selectedDay]!), unit: 'bpm' } : null,
    energy[selectedDay]! > 0 ? { tone: 'energy' as const, value: n(energy[selectedDay]!), unit: 'kcal' } : null,
    ] as (DayMetric | null)[]
  ).filter((m): m is DayMetric => m !== null);

  const avgSteps = average(steps);
  const avgSleep = average(sleep);
  const avgRhr = average(rhr);
  const avgEnergy = average(energy);
  const sleepLabel = avgSleep != null ? `${Math.floor(avgSleep)}h ${Math.round((avgSleep % 1) * 60)}m` : '—';
  const rhrDelta = (() => {
    const present = rhr.filter((v) => v > 0);
    if (present.length < 2) return null;
    return Math.round(present.at(-1)! - present[0]!);
  })();
  const trendTiles: TrendTileData[] = [
    {
      tone: 'steps',
      title: 'Steps',
      value: avgSteps != null ? n(avgSteps) : '—',
      unit: '/ day',
      caption: avgSteps != null ? `${steps.filter((v) => v >= 10000).length} days over 10k` : 'No data this week',
      values: steps,
      kind: 'bars',
      highlight: todayIndex,
    },
    {
      tone: 'sleep',
      title: 'Sleep',
      value: sleepLabel,
      unit: 'avg',
      caption: avgSleep != null ? `${sleep.filter((v) => v >= 7).length} nights 7h+` : 'No data this week',
      values: sleep,
      kind: 'bars',
      highlight: todayIndex,
    },
    {
      tone: 'heart',
      title: 'Resting HR',
      value: avgRhr != null ? n(avgRhr) : '—',
      unit: 'bpm',
      caption: rhrDelta == null ? (avgRhr != null ? 'Weekly average' : 'No data this week') : rhrDelta === 0 ? 'Holding steady' : `${rhrDelta > 0 ? '▲' : '▼'} ${Math.abs(rhrDelta)} bpm this week`,
      values: rhr,
      kind: 'line',
    },
    {
      tone: 'energy',
      title: 'Active energy',
      value: avgEnergy != null ? n(avgEnergy) : '—',
      unit: 'kcal',
      caption: avgEnergy != null ? `${n(energy.reduce((a, b) => a + b, 0))} kcal total` : 'No data this week',
      values: energy,
      kind: 'bars',
      highlight: todayIndex,
    },
  ];

  const lastWeigh = weights.at(-1);
  const stills = progressPhotos(profile?.sex);

  return (
    <TabScreen>
      <StaggerItem index={0}>
        <Text style={[styles.date, { color: theme.muted }]}>{formatLongDate(today)}</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.ink }]}>
          Progress
        </Text>
        {goalTimeline ? (
          <Text style={[styles.date, { color: theme.muted, marginTop: -12, marginBottom: 16 }]}>
            {goalTimeline === 'Ongoing' ? 'Goal stays ongoing' : `Goal timeline · ${goalTimeline}`}
          </Text>
        ) : null}
      </StaggerItem>

      {health.needsConnect ? (
        <StaggerItem index={1}>
          <ConnectHealthBanner
            providerLabel={health.providerLabel}
            busy={health.busy}
            detail={health.detail}
            onConnect={() => void connectHealth()}
          />
        </StaggerItem>
      ) : null}

      <StaggerItem index={2}>
        <AchievementsRow
          tiles={[
            {
              tone: 'streak',
              value: `${streak?.current ?? 0}`,
              label: 'Day streak',
              progress: streak && streak.longest > 0 ? streak.current / streak.longest : 0,
              onPress: () => router.push('/achievements'),
            },
            {
              tone: 'workouts',
              value: plannedCount ? `${weekTotal}/${plannedCount}` : `${weekTotal}`,
              label: 'Sessions',
              progress: plannedCount ? weekTotal / plannedCount : undefined,
              onPress: () => router.push('/(tabs)/train'),
            },
            {
              tone: 'trophy',
              value: `${records}`,
              label: 'PRs',
              onPress: () => router.push('/workout/records'),
            },
          ]}
        />
      </StaggerItem>

      <StaggerItem index={3}>
        <SectionHeader title="Body" action="Measurements" onAction={() => router.push('/progress/measurements')} />
        <WeightTrendCard
          points={trend.points}
          unit={unitLabel}
          target={targetWeight}
          today={today}
          rangeLabel={trend.label}
          onLog={() => router.push('/progress/weight/new')}
        />
      </StaggerItem>

      <StaggerItem index={4}>
        <SectionHeader title="Training week" action="Insights" onAction={() => router.push('/progress/weekly')} />
        <TrainingWeekCard
          days={trainingDays}
          selected={selectedDay}
          onSelect={setSelectedDay}
          planned={plannedCount}
          metrics={dayMetrics}
          onOpenDay={(iso) => router.push({ pathname: '/progress/activity', params: { date: iso } })}
        />
      </StaggerItem>

      <StaggerItem index={5}>
        <SectionHeader title="Health trends" action="Analytics" onAction={() => router.push('/progress/activity')} />
        <TrendGrid
          tiles={trendTiles}
          onPress={() => router.push({ pathname: '/progress/activity', params: { date: selectedDate } })}
        />
      </StaggerItem>

      <StaggerItem index={6}>
        <SectionHeader title="Log" />
        <QuickLogRow
          items={[
            {
              tone: 'weight',
              label: 'Weigh-in',
              hint: lastWeigh ? `Last ${displayWeight(lastWeigh.weightKg, unit)} ${unitLabel}` : 'First one',
              photo: stills.weigh,
              onPress: () => router.push('/progress/weight/new'),
            },
            { tone: 'tape', label: 'Measure', hint: 'Tape check', photo: stills.measure, onPress: () => router.push('/progress/measurements') },
            { tone: 'photo', label: 'Photo', hint: 'Progress still', photo: stills.photo, onPress: () => router.push('/progress/photos') },
          ]}
        />
      </StaggerItem>

      <StaggerItem index={7}>
        <SectionHeader title="Review" />
        <ReviewGrid
          items={[
            { tone: 'insight', title: 'Weekly insights', body: 'Health + training week in review', photo: stills.weekly, onPress: () => router.push('/progress/weekly') },
            { tone: 'pulse', title: 'Analytics', body: 'Steps, sleep, heart, energy', photo: stills.analytics, onPress: () => router.push('/progress/activity') },
            { tone: 'trophy', title: 'Records', body: 'Your best lifts', value: records ? `${records} PRs` : undefined, photo: stills.records, onPress: () => router.push('/workout/records') },
            { tone: 'run', title: 'Runs', body: 'Outdoor and indoor runs', photo: stills.runs, onPress: () => router.push('/run') },
            {
              tone: 'streak',
              title: 'Achievements',
              body: 'Badges, streaks, XP',
              photo: stills.achievements,
              value: streak ? `Lv ${streak.level}` : undefined,
              marks: [
                { source: achievementAssets['personal-best'].unlocked, label: 'Badges' },
                { source: achievementAssets['on-fire'].unlocked, label: 'Streak' },
                { source: achievementAssets.elite.unlocked, label: 'XP' },
              ],
              onPress: () => router.push('/achievements'),
            },
            ...(challengesEnabled
              ? [
                  {
                    tone: 'challenge' as const,
                    title: 'Challenges',
                    body: 'Opt-in goals to push your week',
                    photo: stills.challenges,
                    marks: [
                      { source: achievementAssets['locked-in'].unlocked, label: 'Week' },
                      { source: achievementAssets['iron-mode'].unlocked, label: 'Strength' },
                      { source: achievementAssets['calendar-master'].unlocked, label: 'Rhythm' },
                    ],
                    onPress: () => router.push('/challenges'),
                  },
                ]
              : []),
          ]}
        />
      </StaggerItem>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  date: { fontSize: 13, fontWeight: '600', marginBottom: 4 },
  title: { fontSize: 34, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.2, marginBottom: 18 },
});
