import type { Goal } from '@flex/fitness-engine';
import { displayWeight } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import {
  getDailyAggregate,
  listDailyAggregates,
  listSessions,
  listWeights,
  personalRecords,
  type DailyMetricRow,
  type WeightRow,
} from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { daysAgoLocal } from '@/src/health/dates';
import { hasRequestedHealthAccess, runHealthSync } from '@/src/health/sync';
import { useConnectHealth } from '@/src/health/useConnectHealth';
import { useApp } from '@/src/state/app';
import { ConnectHealthBanner } from '@/src/ui/ConnectHealthBanner';
import { Segment, TabScreen, Title } from '@/src/ui/kit';
import { LivingPhoto, MediaTile } from '@/src/ui/media';
import { AnimatedBar, PressScale, StaggerItem, useProgress } from '@/src/ui/motion';
import { photos, progressActionPhoto, type PhotoKey } from '@/src/ui/photos';
import { ResponsiveGrid } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const HERO_STILL: Record<Goal, PhotoKey> = {
  strength: 'strength',
  fitness: 'outdoor_run',
  composition: 'weigh_in',
  consistency: 'yoga_mat',
};

function weekDatesSundayFirst(now = new Date()): string[] {
  const today = todayISO(now);
  const [year, month, day] = today.split('-').map(Number);
  const utc = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  const start = new Date(utc);
  start.setUTCDate(start.getUTCDate() - utc.getUTCDay());
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
}

function formatSessionTip(count: number): string {
  if (count <= 0) return 'Rest';
  if (count === 1) return '1 sess';
  return `${count} sess`;
}

export default function Progress() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const [weights, setWeights] = useState<WeightRow[]>([]);
  const [records, setRecords] = useState(0);
  const [sessionDates, setSessionDates] = useState<string[]>([]);
  const [metric, setMetric] = useState('Weight');
  const [selectedDay, setSelectedDay] = useState(new Date().getDay());
  const [stepsToday, setStepsToday] = useState<DailyMetricRow | null>(null);
  const [weekSteps, setWeekSteps] = useState<DailyMetricRow[]>([]);
  const [weekSleep, setWeekSleep] = useState<DailyMetricRow[]>([]);
  const [weekRhr, setWeekRhr] = useState<DailyMetricRow[]>([]);
  const [weekEnergy, setWeekEnergy] = useState<DailyMetricRow[]>([]);
  const health = useConnectHealth();
  const unit = profile?.unitSystem ?? 'metric';
  const weekDates = useMemo(() => weekDatesSundayFirst(), []);
  const heroKey = HERO_STILL[profile?.goal ?? 'composition'] ?? 'weigh_in';
  const today = todayISO();
  const healthConnected = health.state === 'connected' || health.state === 'empty';
  const selectedDate = weekDates[selectedDay] ?? today;

  const loadWeights = useCallback(async () => {
    if (!db || !account) return;
    const manual = await listWeights(db, account.id);
    if (manual.length) {
      setWeights(manual);
      return;
    }
    // Fall back to Apple Health / Health Connect body-mass aggregates when no local weigh-ins.
    const imported = await listDailyAggregates(db, account.id, daysAgoLocal(90), today, 'weight');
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
      listSessions(db, account.id).then((rows) => {
        setSessionDates(rows.filter((row) => row.status === 'completed').map((row) => row.localDate));
      });
      getDailyAggregate(db, account.id, today, 'steps').then(setStepsToday);
      void health.refresh();
      // Only hit HealthKit after the user has tapped Connect — querying first throws Code=5.
      void hasRequestedHealthAccess(db, account.id).then((ready) => {
        if (!ready) return;
        void runHealthSync(db, account.id).then(async () => {
          setStepsToday(await getDailyAggregate(db, account.id, today, 'steps'));
          await loadWeights();
          await loadWeekHealth();
          await health.refresh();
        });
      });
    }, [db, account, today, health.refresh, loadWeights, loadWeekHealth]),
  );

  async function connectHealth() {
    await health.connect();
    if (!db || !account) return;
    setStepsToday(await getDailyAggregate(db, account.id, today, 'steps'));
    await loadWeights();
    await health.refresh();
  }

  const activity = useMemo(
    () => weekDates.map((date) => sessionDates.filter((sessionDate) => sessionDate === date).length),
    [weekDates, sessionDates],
  );

  const maxActivity = Math.max(...activity, 1);
  const selectedCount = activity[selectedDay] ?? 0;
  const weekTotal = activity.reduce((sum, count) => sum + count, 0);
  const metricOn = (rows: DailyMetricRow[]) => rows.find((row) => row.localDate === selectedDate)?.value ?? 0;
  const selectedSteps = metricOn(weekSteps);
  const selectedSleep = metricOn(weekSleep);
  const selectedRhr = metricOn(weekRhr);
  const selectedEnergy = metricOn(weekEnergy);
  const selectedHealthBits = [
    selectedSteps > 0 ? `${Math.round(selectedSteps).toLocaleString('en-US')} steps` : null,
    selectedSleep > 0
      ? `${Math.floor(selectedSleep)}h ${Math.round((selectedSleep % 1) * 60)}m sleep`
      : null,
    selectedRhr > 0 ? `${Math.round(selectedRhr)} bpm RHR` : null,
    selectedEnergy > 0 ? `${Math.round(selectedEnergy)} kcal` : null,
  ].filter(Boolean);
  const latest = weights.at(-1);
  const weightLabel = latest ? `${displayWeight(latest.weightKg, unit)}${unit === 'imperial' ? ' lb' : ' kg'}` : '';
  const ringProgress =
    metric === 'Steps'
      ? stepsToday
        ? Math.min(1, Math.max(0.08, stepsToday.value / 10000))
        : 0
      : latest
        ? Math.min(1, Math.max(0.12, latest.weightKg / 120))
        : 0;
  const stepsLabel = stepsToday ? Math.round(stepsToday.value).toLocaleString('en-US') : '';
  const heroBody =
    profile?.goal === 'composition'
      ? 'Weigh-ins, stills, and the target you set.'
      : profile?.goal === 'strength'
        ? 'Sessions, lifts, and the scale when it matters.'
        : 'Sessions logged, body notes, and weekly reviews.';

  return (
    <TabScreen>
      <Title>Progress</Title>

      {health.needsConnect ? (
        <StaggerItem index={0}>
          <ConnectHealthBanner
            providerLabel={health.providerLabel}
            busy={health.busy}
            detail={health.detail}
            onConnect={() => void connectHealth()}
          />
        </StaggerItem>
      ) : null}

      <StaggerItem index={health.needsConnect ? 1 : 0}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Log a weigh-in"
          onPress={() => router.push('/progress/weight/new')}
          style={styles.hero}
        >
          <View style={[styles.heroCopy, { backgroundColor: theme.primary }]}>
            <Text style={[styles.heroKicker, { color: theme.onPrimary }]}>Track</Text>
            <View>
              <Text style={[styles.heroTitle, { color: theme.onPrimary }]}>Your measured progress</Text>
              <Text style={[styles.heroBody, { color: 'rgba(10,10,10,0.68)' }]}>{heroBody}</Text>
            </View>
            <View style={styles.heroCta}>
              <Text style={[styles.heroCtaText, { color: theme.primary }]}>Log weigh-in</Text>
            </View>
          </View>
          <View style={styles.heroMedia}>
            <LivingPhoto source={photos[heroKey]} style={StyleSheet.absoluteFill} intensity={0.85} />
          </View>
        </PressScale>
      </StaggerItem>

      <StaggerItem index={1}>
        <View style={[styles.activityCard, { backgroundColor: theme.card }]}>
          <View style={styles.activityStill}>
            <LivingPhoto source={photos.hiit_hd} style={StyleSheet.absoluteFill} intensity={0.7} />
            <View style={styles.activityScrim} />
            <View style={styles.activityStillCopy}>
              <Text style={styles.activityEyebrow}>This week</Text>
              <Text style={styles.activityHeroTitle}>
                {weekTotal ? `${weekTotal} session${weekTotal === 1 ? '' : 's'}` : 'No sessions yet'}
              </Text>
            </View>
          </View>

          <View style={styles.activityBody}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
              <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6 }}>Workout activity</Text>
              <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '600' }}>
                {weekTotal ? `${weekTotal} this week` : 'Empty week'}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 168, paddingTop: 4 }}>
              {activity.map((value, index) => {
                const active = index === selectedDay;
                return (
                  <PressScale
                    key={DAYS[index]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${DAYS[index]}, ${formatSessionTip(value)}`}
                    onPress={() => setSelectedDay(index)}
                    style={{ alignItems: 'center', flex: 1, maxWidth: 48 }}
                  >
                    <View style={{ height: 28, justifyContent: 'flex-end', marginBottom: 6 }}>
                      {active ? (
                        <View style={styles.tip}>
                          <Text style={styles.tipText} numberOfLines={1}>
                            {formatSessionTip(value)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={{ height: 112, justifyContent: 'flex-end', alignItems: 'center' }}>
                      <AnimatedBar
                        value={value}
                        max={maxActivity}
                        delay={index * 40}
                        active={active}
                        height={104}
                        width={18}
                        activeColor={theme.primary}
                        inactiveColor={theme.barInactive}
                      />
                    </View>
                    <Text
                      style={{
                        color: active ? theme.primary : theme.muted,
                        marginTop: 10,
                        fontSize: 11,
                        fontWeight: active ? '700' : '600',
                      }}
                    >
                      {DAYS[index]}
                    </Text>
                  </PressScale>
                );
              })}
            </View>
            <View style={{ marginTop: 14, gap: 8 }}>
              <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 14 }}>
                {DAYS[selectedDay]} · {selectedDate}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>
                {selectedCount > 0
                  ? `${formatSessionTip(selectedCount)} completed in FLEX`
                  : 'No FLEX workouts logged'}
                {selectedHealthBits.length ? ` · ${selectedHealthBits.join(' · ')}` : ''}
              </Text>
              <PressScale
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/progress/activity', params: { date: selectedDate } })}
                style={{ alignSelf: 'flex-start', marginTop: 2 }}
              >
                <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 13 }}>Open day in Health Analytics ›</Text>
              </PressScale>
            </View>
          </View>
        </View>
      </StaggerItem>

      <StaggerItem index={2}>
        <View style={[styles.splitCard, { backgroundColor: theme.card }]}>
          <View style={styles.splitCopy}>
            <Segment options={['Weight', 'Steps']} value={metric} onChange={setMetric} />
            <Text style={{ color: theme.ink, fontSize: 30, fontWeight: '900', fontStyle: 'italic', marginTop: 4, letterSpacing: -0.5 }}>
              {metric === 'Weight' ? weightLabel || '—' : stepsLabel || '—'}
            </Text>
            <Text style={{ color: theme.muted, marginTop: 6, fontSize: 13, lineHeight: 18 }}>
              {metric === 'Weight'
                ? weights.length
                  ? `${weights.length} weigh-in${weights.length === 1 ? '' : 's'} logged`
                  : 'Log a weigh-in to start the ring'
                : stepsToday
                  ? `${stepsToday.source} · updated ${new Date(stepsToday.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : healthConnected
                    ? 'Connected — no steps for today yet'
                    : 'Connect Apple Health or Health Connect'}
            </Text>
            {metric === 'Weight' ? (
              <PressScale accessibilityRole="button" onPress={() => router.push('/progress/weight/new')} style={{ marginTop: 12 }}>
                <Text style={{ color: theme.primary, fontWeight: '700' }}>Add weigh-in</Text>
              </PressScale>
            ) : health.needsConnect ? (
              <PressScale accessibilityRole="button" onPress={() => void connectHealth()} style={{ marginTop: 12 }}>
                <Text style={{ color: theme.primary, fontWeight: '700' }}>
                  {health.busy ? 'Connecting…' : `Connect ${health.providerLabel}`}
                </Text>
              </PressScale>
            ) : (
              <PressScale accessibilityRole="button" onPress={() => router.push('/progress/activity')} style={{ marginTop: 12 }}>
                <Text style={{ color: theme.primary, fontWeight: '700' }}>Activity detail</Text>
              </PressScale>
            )}
          </View>
          <View style={styles.splitMedia}>
            <LivingPhoto
              source={metric === 'Weight' ? photos.weigh_in : photos.watch}
              style={StyleSheet.absoluteFill}
              intensity={0.65}
              delay={120}
            />
            <View style={styles.splitScrim} />
            <View style={styles.ringWrap}>
              <WeightRing
                progress={ringProgress}
                label={metric === 'Weight' ? weightLabel || '—' : stepsLabel || '—'}
                empty={metric === 'Weight' ? !latest : !stepsToday}
              />
            </View>
          </View>
        </View>
      </StaggerItem>

      <StaggerItem index={3}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="See personal records"
          onPress={() => router.push('/workout/records')}
          style={[styles.splitCard, { backgroundColor: theme.card, marginBottom: 14 }]}
        >
          <View style={styles.splitCopy}>
            <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1.1 }}>PERSONAL RECORDS</Text>
            <Text style={{ color: theme.ink, fontSize: 34, fontWeight: '900', fontStyle: 'italic', marginTop: 6, letterSpacing: -0.8 }}>
              {records}
            </Text>
            <Text style={{ color: theme.muted, marginTop: 4, fontSize: 13, lineHeight: 18 }}>
              Comparable lifts saved from completed sessions.
            </Text>
            <Text style={{ color: theme.primary, fontWeight: '700', marginTop: 14 }}>See all</Text>
          </View>
          <View style={styles.splitMedia}>
            <LivingPhoto source={photos.deadlift} style={StyleSheet.absoluteFill} intensity={0.75} delay={180} />
            <View style={styles.splitScrim} />
          </View>
        </PressScale>
      </StaggerItem>

      <Text style={[styles.sectionLabel, { color: theme.muted }]}>Log & review</Text>
      <ResponsiveGrid>
        {[
          { label: 'Log weight', href: '/progress/weight/new', body: 'Add a weigh-in' },
          { label: 'Measurements', href: '/progress/measurements', body: 'Tape & notes' },
          { label: 'Photos', href: '/progress/photos', body: 'Progress stills' },
          { label: 'Activity', href: '/progress/activity', body: 'Movement log' },
          { label: 'Run', href: '/run', body: 'Outdoor GPS runs' },
          { label: 'Weekly insights', href: '/progress/weekly', body: 'Week in review' },
          { label: 'Achievements', href: '/achievements', body: 'Badges & streaks' },
          { label: 'Challenges', href: '/challenges', body: 'Opt-in goals' },
        ].map((item, index) => (
          <MediaTile
            key={item.href}
            index={4 + index}
            title={item.label}
            body={item.body}
            source={progressActionPhoto(item.label)}
            onPress={() => router.push(item.href as never)}
          />
        ))}
      </ResponsiveGrid>
    </TabScreen>
  );
}

function WeightRing({ progress, label, empty }: { progress: number; label: string; empty?: boolean }) {
  const theme = useTheme();
  const size = 104;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const animated = useProgress(progress, 80);
  const glow = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(0.97 + animated.value * 0.03, { damping: 18, stiffness: 160 }) }],
  }));
  const ringProps = useAnimatedProps(() => ({
    strokeDasharray: `${circumference * animated.value} ${circumference}`,
  }));

  return (
    <Animated.View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, glow]}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(255,255,255,0.18)" strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.primary}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          animatedProps={ringProps}
        />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center', paddingHorizontal: 8 }}>
        <Text
          style={{
            color: empty ? 'rgba(255,255,255,0.55)' : '#FFFFFF',
            fontSize: empty ? 16 : 18,
            fontWeight: '800',
            letterSpacing: -0.3,
          }}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: 196,
    borderRadius: 32,
    overflow: 'hidden',
    marginBottom: 14,
    flexDirection: 'row',
    width: '100%',
  },
  heroCopy: {
    flex: 1.25,
    minWidth: 0,
    maxWidth: '58%',
    paddingTop: 16,
    paddingBottom: 16,
    paddingLeft: 18,
    paddingRight: 12,
    justifyContent: 'space-between',
  },
  heroMedia: { flex: 1, minWidth: 0, overflow: 'hidden' },
  heroKicker: { fontSize: 12, fontWeight: '800', letterSpacing: 0.2 },
  heroTitle: { fontSize: 24, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.7, lineHeight: 28 },
  heroBody: { fontSize: 13, lineHeight: 18, marginTop: 4 },
  heroCta: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: 'rgba(0,0,0,0.88)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  heroCtaText: { fontWeight: '800', fontSize: 13 },
  activityCard: {
    borderRadius: 32,
    overflow: 'hidden',
    marginBottom: 14,
  },
  activityStill: {
    height: 132,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  activityScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  activityStillCopy: {
    paddingHorizontal: 18,
    paddingBottom: 16,
    paddingTop: 20,
  },
  activityEyebrow: {
    color: '#C7FF32',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  activityHeroTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  activityHeroBody: {
    color: 'rgba(255,255,255,0.78)',
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
  },
  activityBody: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 16,
  },
  tip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    minWidth: 44,
    alignItems: 'center',
  },
  tipText: { color: '#0A0A0A', fontWeight: '800', fontSize: 10 },
  splitCard: {
    borderRadius: 32,
    overflow: 'hidden',
    marginBottom: 12,
    flexDirection: 'row',
    minHeight: 168,
    width: '100%',
  },
  splitCopy: {
    flex: 1.2,
    minWidth: 0,
    maxWidth: '58%',
    padding: 18,
    justifyContent: 'center',
  },
  splitMedia: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  ringWrap: {
    zIndex: 1,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginTop: 4,
  },
});
