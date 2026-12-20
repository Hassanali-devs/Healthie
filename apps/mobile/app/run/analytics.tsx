import { readinessFromCheckIn } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  getDailyAggregate,
  latestCheckIn,
  type CheckInRow,
  type DailyMetricRow,
} from '@/src/data/db';
import { currentWeek, todayISO } from '@/src/data/dates';
import { useConnectHealth } from '@/src/health/useConnectHealth';
import { RunChrome } from '@/src/run/components/RunChrome';
import { RecentRunRow } from '@/src/run/components/RecentRunRow';
import { DeviceStrip, HubStat } from '@/src/run/components/RunStats';
import { listRunPoints, listRuns, listRunsBetween } from '@/src/run/db';
import { formatDistance, formatPaceFor, paceSecPerKm, paceUnit } from '@/src/run/metrics';
import { unitsOf } from '@/src/units/prefs';
import type { RunPoint, RunSession } from '@/src/run/types';
import { useApp } from '@/src/state/app';
import { Screen } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

type Range = 'week' | 'month' | '3m' | 'year';
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function shiftISO(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export default function RunAnalytics() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const unit = unitsOf(profile).distanceUnit;
  const health = useConnectHealth();
  const today = todayISO();
  const week = currentWeek();
  const [range, setRange] = useState<Range>('week');
  const [runs, setRuns] = useState<RunSession[]>([]);
  const [recent, setRecent] = useState<RunSession[]>([]);
  const [pointMap, setPointMap] = useState<Record<string, RunPoint[]>>({});
  const [checkIn, setCheckIn] = useState<CheckInRow | null>(null);
  const [rhr, setRhr] = useState<DailyMetricRow | null>(null);
  const [hrv, setHrv] = useState<DailyMetricRow | null>(null);
  const [sleep, setSleep] = useState<DailyMetricRow | null>(null);

  const from = useMemo(() => {
    if (range === 'week') return week.from;
    if (range === 'month') return shiftISO(today, -29);
    if (range === '3m') return shiftISO(today, -89);
    return shiftISO(today, -364);
  }, [range, today, week.from]);

  const load = useCallback(async () => {
    if (!db || !account) return;
    const [scoped, all, check, resting, variability, asleep] = await Promise.all([
      listRunsBetween(db, account.id, from, today),
      listRuns(db, account.id, 12),
      latestCheckIn(db, account.id),
      getDailyAggregate(db, account.id, today, 'resting_heart_rate'),
      getDailyAggregate(db, account.id, today, 'hrv'),
      getDailyAggregate(db, account.id, today, 'sleep'),
    ]);
    setRuns(scoped);
    setRecent(all);
    setCheckIn(check);
    setRhr(resting);
    setHrv(variability);
    setSleep(asleep);
    const entries = await Promise.all(all.slice(0, 5).map(async (run) => [run.id, await listRunPoints(db, run.id)] as const));
    setPointMap(Object.fromEntries(entries));
    await health.refresh();
  }, [db, account, from, today, health.refresh]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const totalDistance = runs.reduce((sum, run) => sum + run.distanceM, 0);
  const paced = runs
    .map((run) => paceSecPerKm(run.distanceM, run.durationMs))
    .filter((value): value is number => value != null);
  const avgPace = paced.length ? paced.reduce((a, b) => a + b, 0) / paced.length : null;
  const readiness = readinessFromCheckIn(checkIn);
  const healthConnected = health.state === 'connected' || health.state === 'empty';

  const weekBars = DAY.map((label, index) => {
    const iso = shiftISO(week.from, index);
    const dayRuns = runs.filter((run) => run.localDate === iso);
    const value = dayRuns.reduce((sum, run) => sum + run.distanceM, 0);
    return { label, value, iso };
  });
  const maxBar = Math.max(...weekBars.map((bar) => bar.value), 1);

  return (
    <Screen>
      <RunChrome title="Running" onBack={() => (router.canGoBack() ? router.back() : router.replace('/run'))} />
      <Text accessibilityRole="header" style={{ color: theme.ink, fontSize: 30, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.8 }}>
        Run History & Analytics
      </Text>

      <View style={[styles.segment, { backgroundColor: theme.card }]}>
        {([
          ['week', 'Week'],
          ['month', 'Month'],
          ['3m', '3M'],
          ['year', 'Year'],
        ] as const).map(([id, label]) => {
          const selected = range === id;
          return (
            <PressScale
              key={id}
              accessibilityRole="button"
              onPress={() => setRange(id)}
              style={[styles.segmentItem, selected ? { backgroundColor: theme.primary } : null]}
            >
              <Text style={{ color: selected ? theme.onPrimary : theme.muted, fontWeight: '800', fontSize: 13 }}>{label}</Text>
            </PressScale>
          );
        })}
      </View>

      <View style={[styles.card, { backgroundColor: theme.card }]}>
        <Text style={{ color: theme.muted, fontWeight: '700' }}>{range === 'week' ? 'Weekly Distance' : 'Distance'}</Text>
        <Text style={{ color: theme.ink, fontSize: 36, fontWeight: '900', fontStyle: 'italic', marginTop: 4 }}>{formatDistance(totalDistance, unit, 1)} {unit}</Text>
        <Text style={{ color: theme.primary, marginTop: 4, fontWeight: '700' }}>{runs.length} runs</Text>
        {range === 'week' ? (
          <View style={styles.bars}>
            {weekBars.map((bar) => (
              <View key={bar.iso} style={styles.barCol}>
                <Text style={{ color: theme.muted, fontSize: 10, marginBottom: 4 }}>
                  {bar.value > 0 ? formatDistance(bar.value, unit, 1) : ''}
                </Text>
                <View
                  style={{
                    height: Math.max(6, Math.round((bar.value / maxBar) * 100)),
                    width: '70%',
                    borderRadius: 6,
                    backgroundColor: bar.value > 0 ? theme.primary : 'rgba(255,255,255,0.08)',
                  }}
                />
                <Text style={{ color: theme.muted, fontSize: 11, marginTop: 6, fontWeight: '700' }}>{bar.label}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.grid}>
        <HubStat label="Total Runs" value={`${runs.length} runs`} />
        <HubStat label="Average Pace" value={`${formatPaceFor(avgPace, unit)} ${paceUnit(unit)}`} />
      </View>

      <View style={[styles.card, { backgroundColor: theme.card }]}>
        <Text style={{ color: theme.ink, fontWeight: '800', fontSize: 16 }}>Recovery & Readiness</Text>
        <Text style={{ color: theme.muted, marginTop: 8, lineHeight: 20 }}>
          {checkIn ? readiness.note : 'No check-in yet, so no recovery read is shown. This is not a medical score.'}
        </Text>
        <View style={styles.metrics}>
          <Text style={{ color: theme.muted }}>Resting HR · {rhr?.value ? `${Math.round(rhr.value)} bpm` : '—'}</Text>
          <Text style={{ color: theme.muted }}>
            Sleep · {sleep?.value ? `${Math.floor(sleep.value)}h ${Math.round((sleep.value % 1) * 60)}m` : '—'}
          </Text>
          <Text style={{ color: theme.muted }}>HRV · {hrv?.value ? `${Math.round(hrv.value)} ms` : '—'}</Text>
        </View>
      </View>

      <DeviceStrip
        watchLabel="Not linked in FLEX yet"
        healthLabel={healthConnected ? 'Syncing running data' : 'Not connected'}
      />

      <View style={styles.sectionRow}>
        <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic' }}>Recent Runs</Text>
      </View>
      {recent.length ? (
        recent.map((run) => (
          <RecentRunRow
            key={run.id}
            run={run}
            points={pointMap[run.id] ?? []}
            onPress={() => router.push({ pathname: '/run/detail', params: { id: run.id } })}
          />
        ))
      ) : (
        <Text style={{ color: theme.muted }}>No finished runs yet.</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', borderRadius: 22, padding: 4, marginVertical: 14 },
  segmentItem: { flex: 1, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 24, padding: 16, marginBottom: 12 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 140, marginTop: 16 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  grid: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  metrics: { gap: 6, marginTop: 12 },
  sectionRow: { marginBottom: 10, marginTop: 4 },
});
