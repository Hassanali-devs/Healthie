import { readinessFromCheckIn } from '@flex/fitness-engine';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import {
  getDailyAggregate,
  latestCheckIn,
  listDailyAggregates,
  type CheckInRow,
  type DailyMetricRow,
} from '@/src/data/db';
import { listSessionCounts } from '@/src/data/calendar';
import { currentWeek, todayISO } from '@/src/data/dates';
import { hasRequestedHealthAccess, runHealthSync } from '@/src/health/sync';
import { useConnectHealth } from '@/src/health/useConnectHealth';
import { useApp } from '@/src/state/app';
import { displayGlucose, glucoseUnitLabel, unitsOf, type DistanceUnit, type GlucoseUnit } from '@/src/units/prefs';
import { FillSvg } from '@/src/ui/FillSvg';
import { Icon, Screen } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import {
  act,
  ActivityRing,
  Caps,
  MetricGlyph,
  metricTone,
  MiniBars,
  MiniLine,
  ValueText,
  type MetricTone,
} from '@/src/ui/activity/primitives';

const appleHealthIcon = require('../../assets/health/apple-health-icon.png');

const STEP_GOAL = 10_000;
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
type Range = 'today' | 'week' | 'month';
type MetricKey = 'steps' | 'energy' | 'sleep' | 'rhr' | 'hrv' | 'heart' | 'distance' | 'exercise' | 'glucose';

const METRIC_TITLE: Record<MetricKey, string> = {
  steps: 'Steps',
  energy: 'Active Energy',
  sleep: 'Sleep',
  rhr: 'Resting Heart Rate',
  hrv: 'Heart Rate Variability',
  heart: 'Avg Heart Rate',
  distance: 'Distance',
  exercise: 'Exercise',
  glucose: 'Blood Glucose',
};

function shiftISO(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function eachDate(from: string, to: string): string[] {
  const dates: string[] = [];
  let cursor = from;
  while (cursor <= to && dates.length < 32) {
    dates.push(cursor);
    cursor = shiftISO(cursor, 1);
  }
  return dates;
}

function weekdayLabel(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  const index = date.getUTCDay();
  return DAY[index === 0 ? 6 : index - 1];
}

function series(rows: DailyMetricRow[], dates: string[]): number[] {
  const byDate = new Map(rows.map((row) => [row.localDate, row.value]));
  return dates.map((date) => byDate.get(date) ?? 0);
}

function formatSleep(hours: number): string {
  const whole = Math.floor(hours);
  const minutes = Math.round((hours - whole) * 60);
  if (minutes <= 0) return `${whole}h`;
  return `${whole}h ${minutes}m`;
}

function formatSync(iso: string | null | undefined): string {
  if (!iso) return 'Not synced';
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return 'Synced';
  const day = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
  const time = at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return day === todayISO() ? `Last sync: Today, ${time}` : `Last sync: ${day}`;
}

function formatPretty(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  return date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function sourceName(provider: string): string {
  if (provider === 'healthkit') return 'Apple Health';
  if (provider === 'health_connect') return 'Health Connect';
  return provider;
}

function rowsOn(rows: DailyMetricRow[], dates: string[]): DailyMetricRow[] {
  const allowed = new Set(dates);
  return rows.filter((row) => allowed.has(row.localDate));
}

function formatMetricValue(
  metric: MetricKey,
  value: number | null,
  units: { distanceUnit: DistanceUnit; glucoseUnit: GlucoseUnit } = { distanceUnit: 'km', glucoseUnit: 'mgdl' },
): string {
  if (value == null || Number.isNaN(value)) return 'No sample';
  if (metric === 'steps') return Math.round(value).toLocaleString('en-US');
  if (metric === 'energy') return `${Math.round(value).toLocaleString('en-US')} kcal`;
  if (metric === 'sleep') return value > 0 ? formatSleep(value) : 'No sample';
  if (metric === 'rhr' || metric === 'heart') return value > 0 ? `${Math.round(value)} bpm` : 'No sample';
  if (metric === 'hrv') return value > 0 ? `${Math.round(value)} ms` : 'No sample';
  if (metric === 'distance') {
    if (!(value > 0)) return 'No sample';
    const shown = units.distanceUnit === 'mi' ? value / 1.609344 : value;
    return `${shown.toFixed(shown >= 10 ? 1 : 2)} ${units.distanceUnit}`;
  }
  if (metric === 'exercise') return value > 0 ? `${Math.round(value)} session${Math.round(value) === 1 ? '' : 's'}` : 'No sessions';
  return value > 0 ? `${displayGlucose(value, units.glucoseUnit)} ${glucoseUnitLabel(units.glucoseUnit)}` : 'No sample';
}

const METRIC_TONE: Record<MetricKey, MetricTone> = {
  steps: 'steps',
  energy: 'energy',
  sleep: 'sleep',
  rhr: 'heart',
  hrv: 'hrv',
  heart: 'pulse',
  distance: 'distance',
  exercise: 'exercise',
  glucose: 'glucose',
};

const LINE_METRICS = new Set<MetricKey>(['rhr', 'hrv', 'heart', 'glucose']);

const EMPTY_HINT: Record<MetricKey, string> = {
  steps: 'Allow Steps for FLEX in Apple Health.',
  energy: 'Allow Active Energy for FLEX in Apple Health.',
  sleep: 'Allow Sleep for FLEX in Apple Health.',
  rhr: 'Allow Resting Heart Rate for FLEX in Apple Health.',
  hrv: 'Apple Watch HRV (SDNN) appears here when available.',
  heart: 'Wear Apple Watch to record heart rate.',
  distance: 'Walking + running distance from Apple Health.',
  exercise: 'Workouts logged in FLEX or Apple Health.',
  glucose: 'Manual logs still work from Health → Glucose.',
};

function metricParts(
  metric: MetricKey,
  value: number | null,
  units: { distanceUnit: DistanceUnit; glucoseUnit: GlucoseUnit } = { distanceUnit: 'km', glucoseUnit: 'mgdl' },
): { value: string; unit?: string } {
  if (value == null || Number.isNaN(value) || value <= 0) return { value: '—' };
  if (metric === 'steps') return { value: Math.round(value).toLocaleString('en-US'), unit: 'steps' };
  if (metric === 'energy') return { value: Math.round(value).toLocaleString('en-US'), unit: 'kcal' };
  if (metric === 'sleep') return { value: formatSleep(value) };
  if (metric === 'rhr' || metric === 'heart') return { value: String(Math.round(value)), unit: 'bpm' };
  if (metric === 'hrv') return { value: String(Math.round(value)), unit: 'ms' };
  if (metric === 'distance') {
    const shown = units.distanceUnit === 'mi' ? value / 1.609344 : value;
    return { value: shown.toFixed(shown >= 10 ? 1 : 2), unit: units.distanceUnit };
  }
  if (metric === 'exercise') return { value: String(Math.round(value)), unit: Math.round(value) === 1 ? 'session' : 'sessions' };
  return { value: String(displayGlucose(value, units.glucoseUnit)), unit: glucoseUnitLabel(units.glucoseUnit) };
}

/** Full-width day chart: bars for totals, area line for rates. Every day is tappable. */
function DayChart({
  values,
  labels,
  color,
  kind,
  selectedIndex,
  onSelect,
  goal,
  height = 110,
}: {
  values: number[];
  labels: string[];
  color: string;
  kind: 'bars' | 'line';
  selectedIndex: number;
  onSelect: (index: number) => void;
  goal?: number;
  height?: number;
}) {
  const max = Math.max(...values, goal ?? 0, 1);
  const step = Math.max(1, Math.ceil(labels.length / 7));
  const present = values.filter((value) => value > 0);
  const lineMin = present.length ? Math.min(...present) : 0;
  const lineMax = present.length ? Math.max(...present) : 1;
  const span = Math.max(lineMax - lineMin, 1);
  const width = 300;
  const n = values.length;
  const xAt = (index: number) => (n === 1 ? width / 2 : ((index + 0.5) / n) * width);
  const yAt = (value: number) => height - 10 - ((value - lineMin) / span) * (height - 26);
  const pts = values.map((value, index) => [index, value] as const).filter(([, value]) => value > 0);
  const d = pts.map(([index, value], i) => `${i === 0 ? 'M' : 'L'}${xAt(index).toFixed(1)} ${yAt(value).toFixed(1)}`).join(' ');
  const area =
    pts.length > 1
      ? `${d} L${xAt(pts[pts.length - 1]![0]).toFixed(1)} ${height} L${xAt(pts[0]![0]).toFixed(1)} ${height} Z`
      : '';
  const gid = `dc${color.replace('#', '')}`;
  return (
    <View>
      <View style={{ height }}>
        {kind === 'line' ? (
          <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.3} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {area ? <Path d={area} fill={`url(#${gid})`} /> : null}
            {pts.length > 1 ? <Path d={d} stroke={color} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
          </Svg>
        ) : null}
        {goal && kind === 'bars' ? (
          <View pointerEvents="none" style={[styles.goalLine, { bottom: Math.round((goal / max) * height) }]}>
            <Text style={styles.goalText}>{goal.toLocaleString('en-US')}</Text>
          </View>
        ) : null}
        <View style={[StyleSheet.absoluteFill, { flexDirection: 'row', alignItems: 'flex-end' }]}>
          {values.map((value, index) => {
            const selected = index === selectedIndex;
            return (
              <Pressable
                key={`${labels[index]}-${index}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${labels[index]}, ${Math.round(value)}`}
                onPress={() => onSelect(index)}
                style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' }}
              >
                {kind === 'bars' ? (
                  <View
                    style={{
                      width: n > 10 ? '62%' : '46%',
                      height: Math.max(value > 0 ? 6 : 3, Math.round((value / max) * height)),
                      borderRadius: n > 10 ? 3 : 6,
                      backgroundColor: value > 0 ? color : 'rgba(255,255,255,0.07)',
                      opacity: value > 0 ? (selected ? 1 : 0.34) : 1,
                    }}
                  />
                ) : value > 0 ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: yAt(value) - (selected ? 6 : 3),
                      width: selected ? 12 : 6,
                      height: selected ? 12 : 6,
                      borderRadius: 6,
                      backgroundColor: selected ? color : act.base,
                      borderWidth: 2,
                      borderColor: color,
                    }}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.axisRow}>
        {labels.map((label, index) => (
          <Text key={`${label}-${index}`} style={[styles.axis, index === selectedIndex ? { color, fontWeight: '800' } : null]}>
            {index % step === 0 || index === selectedIndex ? label : ''}
          </Text>
        ))}
      </View>
    </View>
  );
}

function MetricTile({
  metric,
  label,
  value,
  values,
  onPress,
  units,
}: {
  metric: MetricKey;
  label: string;
  value: number | null;
  values: number[];
  onPress: () => void;
  units: { distanceUnit: DistanceUnit; glucoseUnit: GlucoseUnit };
}) {
  const tone = METRIC_TONE[metric];
  const color = metricTone[tone].color;
  const parts = metricParts(metric, value, units);
  const hasData = values.some((v) => v > 0) || (value != null && value > 0);
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${parts.value} ${parts.unit ?? ''}. Open details`}
      onPress={onPress}
      style={styles.tile}
    >
      <View style={styles.tileHead}>
        <MetricGlyph tone={tone} size={28} />
        <Caps style={{ flex: 1 }}>{label}</Caps>
      </View>
      <ValueText value={parts.value} unit={parts.unit} size={24} color={hasData ? act.ink : act.faint} />
      <View style={{ marginTop: 12 }}>
        {LINE_METRICS.has(metric) ? <MiniLine values={values} color={color} height={30} /> : <MiniBars values={values} color={color} height={30} />}
      </View>
    </PressScale>
  );
}

export default function Activity() {
  const insets = useSafeAreaInsets();
  const { db, account, profile } = useApp();
  const units = unitsOf(profile);
  const health = useConnectHealth();
  const params = useLocalSearchParams<{ date?: string }>();
  const today = todayISO();
  const week = currentWeek();
  const initialDate = typeof params.date === 'string' && params.date.length === 10 ? params.date : today;
  const [range, setRange] = useState<Range>(initialDate === today ? 'today' : 'week');
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [detail, setDetail] = useState<{ metric: MetricKey; date: string | null } | null>(null);
  const [stepsToday, setStepsToday] = useState<DailyMetricRow | null>(null);
  const [energyToday, setEnergyToday] = useState<DailyMetricRow | null>(null);
  const [sleepToday, setSleepToday] = useState<DailyMetricRow | null>(null);
  const [rhrToday, setRhrToday] = useState<DailyMetricRow | null>(null);
  const [hrvToday, setHrvToday] = useState<DailyMetricRow | null>(null);
  const [distanceToday, setDistanceToday] = useState<DailyMetricRow | null>(null);
  const [glucoseToday, setGlucoseToday] = useState<DailyMetricRow | null>(null);
  const [heartToday, setHeartToday] = useState<DailyMetricRow | null>(null);
  const [stepsRows, setStepsRows] = useState<DailyMetricRow[]>([]);
  const [energyRows, setEnergyRows] = useState<DailyMetricRow[]>([]);
  const [sleepRows, setSleepRows] = useState<DailyMetricRow[]>([]);
  const [workoutRows, setWorkoutRows] = useState<DailyMetricRow[]>([]);
  const [rhrRows, setRhrRows] = useState<DailyMetricRow[]>([]);
  const [hrvRows, setHrvRows] = useState<DailyMetricRow[]>([]);
  const [distanceRows, setDistanceRows] = useState<DailyMetricRow[]>([]);
  const [heartRows, setHeartRows] = useState<DailyMetricRow[]>([]);
  const [glucoseRows, setGlucoseRows] = useState<DailyMetricRow[]>([]);
  const [checkIn, setCheckIn] = useState<CheckInRow | null>(null);

  const from = range === 'month' ? shiftISO(today, -29) : week.from;
  const to = range === 'month' ? today : week.to;
  const dates = eachDate(from, to);
  const labels = dates.map((date) => (range === 'month' ? date.slice(8) : weekdayLabel(date)));

  const [paramDate, setParamDate] = useState(params.date);
  if (params.date !== paramDate) {
    setParamDate(params.date);
    if (typeof params.date === 'string' && params.date.length === 10) {
      setSelectedDate(params.date);
      if (params.date !== today) setRange('week');
    }
  }

  const activeDate = dates.includes(selectedDate)
    ? selectedDate
    : dates.includes(today)
      ? today
      : (dates[dates.length - 1] ?? today);
  const selectedIndex = Math.max(0, dates.indexOf(activeDate));

  const load = useCallback(async () => {
    if (!db || !account) return;
    const monthFrom = shiftISO(today, -29);
    const [
      steps,
      energy,
      sleep,
      rhr,
      hrv,
      distance,
      glucose,
      heart,
      stepSeries,
      energySeries,
      sleepSeries,
      workouts,
      rhrSeries,
      hrvSeries,
      distanceSeries,
      heartSeries,
      glucoseSeries,
      check,
    ] = await Promise.all([
      getDailyAggregate(db, account.id, today, 'steps'),
      getDailyAggregate(db, account.id, today, 'active_energy'),
      getDailyAggregate(db, account.id, today, 'sleep'),
      getDailyAggregate(db, account.id, today, 'resting_heart_rate'),
      getDailyAggregate(db, account.id, today, 'hrv'),
      getDailyAggregate(db, account.id, today, 'distance'),
      getDailyAggregate(db, account.id, today, 'blood_glucose'),
      getDailyAggregate(db, account.id, today, 'heart_rate'),
      listDailyAggregates(db, account.id, monthFrom, today, 'steps'),
      listDailyAggregates(db, account.id, monthFrom, today, 'active_energy'),
      listDailyAggregates(db, account.id, monthFrom, today, 'sleep'),
      listSessionCounts(db, account.id, monthFrom, today),
      listDailyAggregates(db, account.id, monthFrom, today, 'resting_heart_rate'),
      listDailyAggregates(db, account.id, monthFrom, today, 'hrv'),
      listDailyAggregates(db, account.id, monthFrom, today, 'distance'),
      listDailyAggregates(db, account.id, monthFrom, today, 'heart_rate'),
      listDailyAggregates(db, account.id, monthFrom, today, 'blood_glucose'),
      latestCheckIn(db, account.id),
    ]);
    setStepsToday(steps);
    setEnergyToday(energy);
    setSleepToday(sleep);
    setRhrToday(rhr);
    setHrvToday(hrv);
    setDistanceToday(distance);
    setGlucoseToday(glucose);
    setHeartToday(heart);
    setStepsRows(stepSeries);
    setEnergyRows(energySeries);
    setSleepRows(sleepSeries);
    setWorkoutRows(workouts);
    setRhrRows(rhrSeries);
    setHrvRows(hrvSeries);
    setDistanceRows(distanceSeries);
    setHeartRows(heartSeries);
    setGlucoseRows(glucoseSeries);
    setCheckIn(check);
    await health.refresh();
  }, [db, account, today, health.refresh]);

  useFocusEffect(
    useCallback(() => {
      void load();
      if (!db || !account) return;
      void hasRequestedHealthAccess(db, account.id).then((ready) => {
        if (!ready) return;
        void runHealthSync(db, account.id).then(() => load());
      });
    }, [load, db, account]),
  );

  const stepValues = series(stepsRows, dates);
  const energyValues = series(energyRows, dates);
  const sleepValues = series(sleepRows, dates);
  const workoutValues = series(workoutRows, dates);
  const rhrValues = series(rhrRows, dates);
  const hrvValues = series(hrvRows, dates);
  const distanceValues = series(distanceRows, dates);
  const heartValues = series(heartRows, dates);
  const glucoseValues = series(glucoseRows, dates);

  const stepsValue =
    range === 'today'
      ? Math.round(stepsToday?.value ?? 0)
      : Math.round(stepValues.reduce((sum, value) => sum + value, 0));
  const energyValue =
    range === 'today'
      ? Math.round(energyToday?.value ?? 0)
      : Math.round(energyValues.reduce((sum, value) => sum + value, 0));
  const sleepHours =
    range === 'today'
      ? sleepToday && sleepToday.value > 0
        ? sleepToday.value
        : null
      : (() => {
          const present = sleepValues.filter((value) => value > 0);
          return present.length ? present.reduce((sum, value) => sum + value, 0) / present.length : null;
        })();
  const workoutTotal =
    range === 'today'
      ? Math.round(workoutRows.find((row) => row.localDate === today)?.value ?? 0)
      : Math.round(workoutValues.reduce((sum, value) => sum + value, 0));
  const distanceValue =
    range === 'today' ? distanceToday?.value ?? 0 : distanceValues.reduce((sum, value) => sum + value, 0);
  const rhrValue =
    range === 'today'
      ? rhrToday?.value ?? null
      : (() => {
          const present = rhrValues.filter((value) => value > 0);
          return present.length ? present.reduce((sum, value) => sum + value, 0) / present.length : null;
        })();
  const hrvValue =
    range === 'today'
      ? hrvToday?.value ?? null
      : (() => {
          const present = hrvValues.filter((value) => value > 0);
          return present.length ? present.reduce((sum, value) => sum + value, 0) / present.length : null;
        })();
  const heartValue =
    range === 'today'
      ? heartToday?.value ?? null
      : (() => {
          const present = heartValues.filter((value) => value > 0);
          return present.length ? present.reduce((sum, value) => sum + value, 0) / present.length : null;
        })();
  const glucoseValue =
    range === 'today'
      ? glucoseToday?.value ?? null
      : (() => {
          const present = glucoseValues.filter((value) => value > 0);
          return present.length ? present[present.length - 1]! : null;
        })();

  const readiness = readinessFromCheckIn(checkIn);
  const healthConnected = health.state === 'connected' || health.state === 'empty';
  const syncLabel = formatSync(
    stepsToday?.updatedAt ??
      energyToday?.updatedAt ??
      sleepToday?.updatedAt ??
      rhrToday?.updatedAt ??
      hrvToday?.updatedAt ??
      distanceToday?.updatedAt ??
      heartToday?.updatedAt,
  );

  const metricRows: Record<MetricKey, DailyMetricRow[]> = {
    steps: stepsRows,
    energy: energyRows,
    sleep: sleepRows,
    rhr: rhrRows,
    hrv: hrvRows,
    heart: heartRows,
    distance: distanceRows,
    exercise: workoutRows,
    glucose: glucoseRows,
  };

  const openSummary = (metric: MetricKey) => {
    setDetail({ metric, date: range === 'today' ? today : null });
  };

  const openDay = (metric: MetricKey, index: number) => {
    const date = dates[index];
    if (!date) return;
    if (range !== 'today') setSelectedDate(date);
    setDetail({ metric, date });
  };

  const detailCopy = (() => {
    if (!detail) return null;
    const scoped = rowsOn(metricRows[detail.metric], dates);
    const dayRow = detail.date ? scoped.find((row) => row.localDate === detail.date) ?? null : null;
    const recorded = scoped.filter((row) => row.value > 0);
    let value: number | null = null;
    const lines: string[] = [];
    if (detail.date) {
      value = dayRow && dayRow.value > 0 ? dayRow.value : null;
      if (!dayRow || dayRow.value <= 0) {
        lines.push('Nothing recorded for this day.');
      } else if (detail.metric === 'steps') {
        const rounded = Math.round(dayRow.value);
        const gap = STEP_GOAL - rounded;
        lines.push(
          gap > 0
            ? `${gap.toLocaleString('en-US')} steps under the 10,000 daily goal.`
            : gap < 0
              ? `${Math.abs(gap).toLocaleString('en-US')} steps past the 10,000 daily goal.`
              : 'Matches the 10,000 daily goal.',
        );
      }
      if (dayRow && dayRow.value > 0) {
        const from = sourceName(dayRow.provider);
        lines.push(from === 'FLEX' ? 'Logged in FLEX.' : from ? `From ${from}. ${formatSync(dayRow.updatedAt)}.` : formatSync(dayRow.updatedAt));
      }
    } else {
      const summed = detail.metric === 'steps' || detail.metric === 'energy' || detail.metric === 'distance' || detail.metric === 'exercise';
      if (summed) {
        value = scoped.reduce((sum, row) => sum + row.value, 0);
        if (value <= 0) value = null;
      } else if (detail.metric === 'glucose') {
        value = recorded.length ? recorded[recorded.length - 1]!.value : null;
      } else {
        value = recorded.length ? recorded.reduce((sum, row) => sum + row.value, 0) / recorded.length : null;
      }
      lines.push(
        recorded.length
          ? `Recorded on ${recorded.length} of ${dates.length} days.`
          : 'Nothing recorded in this range yet.',
      );
      if (recorded.length > 1 && detail.metric !== 'glucose') {
        const best = recorded.reduce((top, row) => (row.value > top.value ? row : top));
        lines.push(`Highest day is ${weekdayLabel(best.localDate)} · ${formatMetricValue(detail.metric, best.value, units)}.`);
      }
      if (detail.metric === 'steps' && value != null) {
        lines.push('Total across recorded days. Daily goal is 10,000.');
      }
      if (detail.metric === 'sleep' && value != null) lines.push('Average of nights with sleep recorded.');
      if ((detail.metric === 'rhr' || detail.metric === 'hrv' || detail.metric === 'heart') && value != null) {
        lines.push('Average of days with a reading.');
      }
    }
    const when = detail.date
      ? detail.date === today
        ? `Today · ${formatPretty(detail.date)}`
        : formatPretty(detail.date)
      : range === 'week'
        ? 'This week'
        : 'Last 30 days';
    return { title: METRIC_TITLE[detail.metric], when, raw: value, lines };
  })();

  const rangeLabel = range === 'today' ? formatPretty(today) : range === 'week' ? 'This week' : 'Last 30 days';
  const recordedStepDays = stepValues.filter((value) => value > 0).length;
  const dailySteps = range === 'today' ? stepsValue : recordedStepDays ? Math.round(stepsValue / recordedStepDays) : 0;
  const goalDays = stepValues.filter((value) => value >= STEP_GOAL).length;
  const detailTone = detail ? metricTone[METRIC_TONE[detail.metric]] : null;
  const detailValues = detail
    ? {
        steps: stepValues,
        energy: energyValues,
        sleep: sleepValues,
        rhr: rhrValues,
        hrv: hrvValues,
        heart: heartValues,
        distance: distanceValues,
        exercise: workoutValues,
        glucose: glucoseValues,
      }[detail.metric]
    : [];
  const detailIndex = detail?.date ? dates.indexOf(detail.date) : -1;

  const tiles: { metric: MetricKey; label: string; value: number | null; values: number[] }[] = [
    { metric: 'energy', label: 'Active energy', value: energyValue, values: energyValues },
    { metric: 'distance', label: 'Distance', value: distanceValue, values: distanceValues },
    { metric: 'sleep', label: range === 'today' ? 'Sleep' : 'Avg sleep', value: sleepHours, values: sleepValues },
    { metric: 'exercise', label: 'Exercise', value: workoutTotal, values: workoutValues },
    { metric: 'rhr', label: 'Resting HR', value: rhrValue, values: rhrValues },
    { metric: 'hrv', label: 'HRV', value: hrvValue, values: hrvValues },
    { metric: 'heart', label: 'Avg HR', value: heartValue, values: heartValues },
    { metric: 'glucose', label: 'Glucose', value: glucoseValue, values: glucoseValues },
  ];

  return (
    <Screen>
      <View pointerEvents="none" style={styles.glow}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="actHalo" cx="0.5" cy="0.25" rx="0.6" ry="0.55">
              <Stop offset="0" stopColor={act.lime} stopOpacity={0.12} />
              <Stop offset="1" stopColor={act.lime} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#actHalo)" />
        </Svg>
      </View>

      <View style={styles.topBar}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today'))}
          style={styles.circle}
        >
          <Icon name="back" color={act.ink} size={18} />
        </PressScale>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={healthConnected ? `${health.providerLabel} connected. Manage` : `Connect ${health.providerLabel}`}
          onPress={() => {
            if (health.needsConnect) void health.connect().then(() => load());
            else router.push('/settings/health');
          }}
          style={styles.source}
        >
          <Image source={appleHealthIcon} style={styles.sourceIcon} resizeMode="contain" accessibilityIgnoresInvertColors />
          <Text style={styles.sourceText}>{health.busy ? 'Connecting…' : healthConnected ? 'Synced' : 'Connect'}</Text>
          <View style={[styles.dot, { backgroundColor: healthConnected ? act.lime : '#FF9F43' }]} />
        </PressScale>
      </View>

      <Caps color={act.lime}>Health</Caps>
      <Text accessibilityRole="header" style={styles.title}>
        Activity
      </Text>
      <Text style={styles.subtitle} numberOfLines={1}>
        {rangeLabel}
        {healthConnected ? `  ·  ${syncLabel.replace('Last sync: ', 'Synced ')}` : ''}
      </Text>

      <View style={styles.segment}>
        {(['today', 'week', 'month'] as const).map((item) => {
          const selected = range === item;
          const label = item === 'today' ? 'Today' : item === 'week' ? 'Week' : 'Month';
          return (
            <PressScale
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                setRange(item);
                if (item === 'today') setSelectedDate(today);
              }}
              style={[styles.segmentItem, selected ? styles.segmentOn : null]}
            >
              <Text style={{ color: selected ? '#0A0D0E' : act.muted, fontWeight: '800', fontSize: 13 }}>{label}</Text>
            </PressScale>
          );
        })}
      </View>

      <View style={styles.hero}>
        <PressScale accessibilityRole="button" accessibilityLabel="Steps details" onPress={() => openSummary('steps')} style={styles.heroTop}>
          <ActivityRing progress={dailySteps / STEP_GOAL} size={124} stroke={11}>
            <Text style={styles.ringPct}>{Math.min(999, Math.round((dailySteps / STEP_GOAL) * 100))}%</Text>
            <Text style={styles.ringCap}>{range === 'today' ? 'of goal' : 'daily avg'}</Text>
          </ActivityRing>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Caps>{range === 'today' ? 'Steps today' : 'Total steps'}</Caps>
            <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
              {stepsValue.toLocaleString('en-US')}
            </Text>
            <Text style={styles.heroNote}>
              {range === 'today'
                ? stepsValue >= STEP_GOAL
                  ? 'Daily goal reached'
                  : `${(STEP_GOAL - stepsValue).toLocaleString('en-US')} to 10,000`
                : `${dailySteps.toLocaleString('en-US')} / day · goal hit ${goalDays}×`}
            </Text>
          </View>
        </PressScale>
        <DayChart
          values={stepValues}
          labels={labels}
          color={act.lime}
          kind="bars"
          goal={STEP_GOAL}
          height={96}
          selectedIndex={selectedIndex}
          onSelect={(index) => openDay('steps', index)}
        />
      </View>

      <View style={styles.grid}>
        {tiles.map((tile) => (
          <MetricTile key={tile.metric} {...tile} units={units} onPress={() => openSummary(tile.metric)} />
        ))}
      </View>

      <View style={styles.recovery}>
        <View style={styles.tileHead}>
          <View style={styles.recoveryChip}>
            <Icon name="bolt" color={act.lime} size={15} />
          </View>
          <Caps color={act.lime} style={{ flex: 1 }}>
            Recovery
          </Caps>
        </View>
        <Text style={styles.recoveryText}>
          {checkIn ? readiness.note : 'Do a quick check-in to unlock a recovery read. Not a medical score.'}
        </Text>
      </View>

      <View style={styles.links}>
        <PressScale accessibilityRole="button" onPress={() => router.push('/(tabs)/progress')} style={styles.linkRow}>
          <Icon name="bars" color={act.soft} size={17} />
          <Text style={styles.linkLabel}>View progress</Text>
          <Text style={styles.chev}>›</Text>
        </PressScale>
        <View style={styles.linkRule} />
        <PressScale accessibilityRole="button" onPress={() => router.push('/settings/health')} style={styles.linkRow}>
          <Icon name="bolt" color={act.soft} size={17} />
          <Text style={styles.linkLabel}>Manage connections</Text>
          <Text style={styles.chev}>›</Text>
        </PressScale>
      </View>

      <Modal visible={detail != null} transparent animationType="slide" onRequestClose={() => setDetail(null)}>
        <View style={styles.sheetBackdrop}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close details" onPress={() => setDetail(null)} style={StyleSheet.absoluteFill} />
          {detail && detailCopy && detailTone ? (
            <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
              <FillSvg>
                <Defs>
                  <RadialGradient id="sheetGlow" cx="0.15" cy="0" rx="0.8" ry="0.6">
                    <Stop offset="0" stopColor={detailTone.color} stopOpacity={0.16} />
                    <Stop offset="1" stopColor={detailTone.color} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#sheetGlow)" />
              </FillSvg>
              <View style={styles.sheetHandle} />
              <View style={styles.sheetHead}>
                <MetricGlyph tone={METRIC_TONE[detail.metric]} size={36} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.sheetTitle} numberOfLines={1}>
                    {detailCopy.title}
                  </Text>
                  <Caps color={detailTone.color}>{detailCopy.when}</Caps>
                </View>
                <PressScale accessibilityRole="button" accessibilityLabel="Close" onPress={() => setDetail(null)} style={styles.circle}>
                  <Text style={{ color: act.soft, fontSize: 16, fontWeight: '700' }}>✕</Text>
                </PressScale>
              </View>

              {(() => {
                const parts = metricParts(detail.metric, detailCopy.raw, units);
                return (
                  <Text style={styles.sheetValue} numberOfLines={1} adjustsFontSizeToFit>
                    {parts.value}
                    {parts.unit ? <Text style={styles.sheetUnit}> {parts.unit}</Text> : null}
                  </Text>
                );
              })()}

              <View style={styles.sheetChart}>
                <DayChart
                  values={detailValues}
                  labels={labels}
                  color={detailTone.color}
                  kind={LINE_METRICS.has(detail.metric) ? 'line' : 'bars'}
                  goal={detail.metric === 'steps' ? STEP_GOAL : undefined}
                  selectedIndex={detailIndex}
                  onSelect={(index) => openDay(detail.metric, index)}
                />
              </View>

              <View style={{ gap: 8 }}>
                {detailCopy.lines.map((line) => (
                  <View key={line} style={styles.fact}>
                    <View style={[styles.factDot, { backgroundColor: detailTone.color }]} />
                    <Text style={styles.factText}>{line}</Text>
                  </View>
                ))}
                {detailCopy.raw == null ? (
                  <View style={styles.fact}>
                    <View style={[styles.factDot, { backgroundColor: act.faint }]} />
                    <Text style={styles.factText}>{EMPTY_HINT[detail.metric]}</Text>
                  </View>
                ) : null}
              </View>

              {detail.date && range !== 'today' ? (
                <PressScale accessibilityRole="button" onPress={() => setDetail({ metric: detail.metric, date: null })} style={styles.sheetGhost}>
                  <Text style={{ color: act.ink, fontWeight: '800' }}>See {range === 'week' ? 'whole week' : 'last 30 days'}</Text>
                </PressScale>
              ) : null}
            </View>
          ) : null}
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: -120, left: -40, right: -40, height: 420 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  circle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    paddingLeft: 5,
    paddingRight: 12,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  sourceIcon: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#FFFFFF' },
  sourceText: { color: act.ink, fontSize: 13, fontWeight: '700' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  title: { color: act.ink, fontSize: 46, lineHeight: 52, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.8, marginTop: 4 },
  subtitle: { color: act.muted, fontSize: 13, fontWeight: '600', marginTop: 2, marginBottom: 18 },
  segment: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 22,
    marginBottom: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  segmentItem: { flex: 1, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: act.lime },
  hero: {
    borderRadius: 28,
    padding: 18,
    marginBottom: 12,
    backgroundColor: act.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
    gap: 18,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  ringPct: { color: act.ink, fontSize: 24, fontWeight: '900', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  ringCap: { color: act.muted, fontSize: 10, fontWeight: '700' },
  heroValue: {
    color: act.ink,
    fontSize: 44,
    lineHeight: 50,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1.6,
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  heroNote: { color: act.lime, fontSize: 13, fontWeight: '700' },
  goalLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.18)',
  },
  goalText: { position: 'absolute', right: 0, top: -14, color: act.faint, fontSize: 9, fontWeight: '700' },
  axisRow: { flexDirection: 'row', marginTop: 8 },
  axis: { flex: 1, textAlign: 'center', color: act.faint, fontSize: 10, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginBottom: 12 },
  tile: {
    width: '48.6%',
    borderRadius: 22,
    padding: 14,
    backgroundColor: act.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  recovery: {
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
    backgroundColor: 'rgba(199,255,50,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(199,255,50,0.3)',
  },
  recoveryChip: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(199,255,50,0.14)',
  },
  recoveryText: { color: act.soft, fontSize: 14, lineHeight: 21 },
  links: {
    borderRadius: 22,
    backgroundColor: act.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
    overflow: 'hidden',
  },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 16 },
  linkRule: { height: StyleSheet.hairlineWidth, backgroundColor: act.hairline, marginLeft: 45 },
  linkLabel: { flex: 1, color: act.ink, fontWeight: '700', fontSize: 15 },
  chev: { color: act.faint, fontSize: 20 },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.64)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 10,
    overflow: 'hidden',
    backgroundColor: '#0E1314',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginBottom: 16,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetTitle: { color: act.ink, fontSize: 19, fontWeight: '900', fontStyle: 'italic', marginBottom: 3 },
  sheetValue: {
    color: act.ink,
    fontSize: 54,
    lineHeight: 62,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -2,
    marginTop: 18,
    fontVariant: ['tabular-nums'],
  },
  sheetUnit: { color: act.muted, fontSize: 20, fontWeight: '700', fontStyle: 'normal', letterSpacing: 0 },
  sheetChart: {
    marginTop: 14,
    marginBottom: 18,
    padding: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.035)',
  },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  factDot: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  factText: { flex: 1, color: act.soft, fontSize: 14, lineHeight: 20 },
  sheetGhost: {
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
});
