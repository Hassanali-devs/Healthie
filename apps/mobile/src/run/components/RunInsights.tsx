import { maxHeartRate, type DistanceUnit, type LengthUnit } from '@flex/fitness-engine';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Db } from '@/src/data/db';
import { runHeart } from '../afterRun';
import { getRunPrefs, listRuns, type RunHeartSample } from '../db';
import { phasesOnTarget, paceSeries } from '../insights';
import { formatClockHms, formatPaceFor, paceUnit } from '../metrics';
import { easyPaceFrom, hrSummary, zoneTimes } from '../paceZones';
import type { RunSessionDetail } from '../types';
import { cine, Eyebrow, Glass } from './Cinematic';

const ZONE_COLORS = ['#6E8B8F', '#8FD3A8', cine.lime, cine.amber, '#FF606D'];
const ZONE_NAMES = ['Very easy', 'Easy', 'Steady', 'Hard', 'Max'];

function useWidth(): [number, (event: LayoutChangeEvent) => void] {
  const [width, setWidth] = useState(0);
  return [width, (event) => setWidth(Math.round(event.nativeEvent.layout.width))];
}

/** A simple line chart; `invert` puts low values (fast paces) at the top. */
function LineChart({ values, color, height = 72, invert = false }: { values: number[]; color: string; height?: number; invert?: boolean }) {
  const [width, onLayout] = useWidth();
  const path = useMemo(() => {
    if (values.length < 2 || width <= 0) return '';
    const low = Math.min(...values);
    const high = Math.max(...values);
    const span = high - low || 1;
    return values
      .map((value, index) => {
        const x = (index / (values.length - 1)) * width;
        const share = (value - low) / span;
        const y = 4 + (invert ? share : 1 - share) * (height - 8);
        return `${index ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [values, width, height, invert]);
  return (
    <View onLayout={onLayout} style={{ height }}>
      {path ? (
        <Svg width={width} height={height}>
          <Path d={path} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        </Svg>
      ) : null}
    </View>
  );
}

/** Thins a long series to about `max` points for drawing. */
function thin<T>(items: T[], max = 120): T[] {
  if (items.length <= max) return items;
  const step = items.length / max;
  return Array.from({ length: max }, (_, i) => items[Math.floor(i * step)]!);
}

/** Splits, pace, moving time, heart rate and how a guided run went. Sections without data are left out. */
export function RunInsights({
  db,
  run,
  unit,
  ageYears,
  splits = true,
}: {
  db: Db | null;
  run: RunSessionDetail;
  /** Leave the splits out where the page has its own splits tab. */
  splits?: boolean;
  unit: DistanceUnit;
  lengthUnit?: LengthUnit;
  ageYears: number | null;
}) {
  const [heart, setHeart] = useState<RunHeartSample[]>([]);
  const [easyPace, setEasyPace] = useState<number | null>(null);

  useEffect(() => {
    if (!db) return;
    let alive = true;
    void runHeart(db, run).then((result) => {
      if (alive) setHeart(result.samples);
    });
    if (run.workout && run.kind === 'outdoor') {
      void Promise.all([listRuns(db, run.userId, 30), getRunPrefs(db, run.userId)]).then(([runs, prefs]) => {
        if (alive) setEasyPace(easyPaceFrom(runs.filter((item) => item.id !== run.id), prefs.easyKmh));
      });
    }
    return () => {
      alive = false;
    };
  }, [db, run]);

  const laps = run.laps.filter((lap) => lap.durationMs > 0);
  const fastest = laps.length ? Math.min(...laps.map((lap) => lap.durationMs)) : 0;
  const slowest = laps.length ? Math.max(...laps.map((lap) => lap.durationMs)) : 0;
  const pace = useMemo(() => (run.kind === 'outdoor' ? thin(paceSeries(run.points)) : []), [run]);
  const onTarget = useMemo(() => (run.workout && run.kind === 'outdoor' ? phasesOnTarget(run.workout, run.points, easyPace) : null), [run, easyPace]);
  const summary = hrSummary(heart);
  const maxHr = maxHeartRate(ageYears, summary?.max ?? null);
  const zones = heart.length > 1 ? zoneTimes(heart, maxHr) : null;
  const zoneTotal = zones ? zones.reduce((sum, ms) => sum + ms, 0) : 0;
  const cadence = run.steps > 0 && run.durationMs > 60_000 ? Math.round(run.steps / (run.durationMs / 60_000)) : null;
  const totalMs = run.durationMs + run.pausedMs;

  return (
    <View style={styles.wrap}>
      <Glass style={styles.card}>
        <View style={styles.row}>
          <Stat label="Moving time" value={formatClockHms(run.durationMs)} />
          {run.pausedMs > 30_000 ? <Stat label="Total time" value={formatClockHms(totalMs)} /> : null}
          {cadence ? <Stat label="Avg cadence" value={`${cadence}`} unit="spm" /> : null}
        </View>
        {onTarget ? (
          <Text style={styles.note}>
            On target in <Text style={styles.strong}>{onTarget.hit} of {onTarget.total}</Text> paced parts.
          </Text>
        ) : null}
      </Glass>

      {summary ? (
        <Glass style={styles.card}>
          <Eyebrow color={cine.soft}>Heart rate</Eyebrow>
          <View style={styles.row}>
            <Stat label="Average" value={`${summary.avg}`} unit="bpm" />
            <Stat label="Max" value={`${summary.max}`} unit="bpm" />
          </View>
          <LineChart values={thin(heart).map((sample) => sample.bpm)} color="#FF606D" />
          {zones && zoneTotal > 0 ? (
            <>
              <View style={styles.zoneBar}>
                {zones.map((ms, index) =>
                  ms > 0 ? <View key={index} style={{ flex: ms, backgroundColor: ZONE_COLORS[index] }} /> : null,
                )}
              </View>
              <View style={styles.zoneLegend}>
                {zones.map((ms, index) =>
                  ms >= 30_000 ? (
                    <Text key={index} style={styles.zoneText}>
                      <Text style={{ color: ZONE_COLORS[index] }}>●</Text> {ZONE_NAMES[index]} {Math.round(ms / 60_000)} min
                    </Text>
                  ) : null,
                )}
              </View>
            </>
          ) : null}
          <Text style={styles.source}>{run.hrSource === 'watch' ? 'From your Apple Watch' : 'From Apple Health'}</Text>
        </Glass>
      ) : null}

      {pace.length > 4 ? (
        <Glass style={styles.card}>
          <Eyebrow color={cine.soft}>Pace</Eyebrow>
          <LineChart values={pace.map((item) => item.paceSecPerKm)} color={cine.lime} invert />
          <Text style={styles.source}>Higher is faster</Text>
        </Glass>
      ) : null}

      {splits && laps.length ? (
        <Glass style={styles.card}>
          <Eyebrow color={cine.soft}>Splits</Eyebrow>
          {laps.map((lap) => {
            // ms per metre is seconds per km; formatPaceFor converts to the person's unit.
            const lapPace = lap.durationMs / lap.distanceM;
            const share = slowest > fastest ? 0.35 + 0.65 * ((slowest - lap.durationMs) / (slowest - fastest)) : 1;
            const best = laps.length > 1 && lap.durationMs === fastest;
            return (
              <View key={lap.index} style={styles.split}>
                <Text style={styles.splitKm}>
                  {unit.toUpperCase()} {lap.index}
                </Text>
                <View style={styles.splitTrack}>
                  <View style={[styles.splitFill, { width: `${Math.round(share * 100)}%`, backgroundColor: best ? cine.lime : 'rgba(255,255,255,0.28)' }]} />
                </View>
                <Text style={styles.splitPace}>
                  {formatPaceFor(lapPace, unit)}
                  {best ? ' ★' : ''}
                </Text>
              </View>
            );
          })}
          <Text style={styles.source}>Pace {paceUnit(unit)}</Text>
        </Glass>
      ) : null}
    </View>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>
        {value}
        {unit ? <Text style={styles.statUnit}> {unit}</Text> : null}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, marginTop: 14 },
  card: { padding: 14, gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1 },
  statValue: { color: cine.ink, fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  statUnit: { color: cine.soft, fontSize: 13, fontWeight: '700' },
  statLabel: { color: cine.soft, fontSize: 12, fontWeight: '700', marginTop: 2 },
  note: { color: cine.soft, fontSize: 14, fontWeight: '600' },
  strong: { color: cine.lime, fontWeight: '900' },
  zoneBar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)' },
  zoneLegend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  zoneText: { color: cine.soft, fontSize: 12, fontWeight: '700' },
  source: { color: cine.muted, fontSize: 11, fontWeight: '700' },
  split: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  splitKm: { width: 48, color: cine.soft, fontSize: 12, fontWeight: '800' },
  splitTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.06)', overflow: 'hidden' },
  splitFill: { height: 8, borderRadius: 4 },
  splitPace: { width: 64, textAlign: 'right', color: cine.ink, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
