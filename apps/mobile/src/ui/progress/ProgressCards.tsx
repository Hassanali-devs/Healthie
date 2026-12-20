import { runCount, type TrainingStatus, type TrainingTally } from '@flex/fitness-engine';
import { useState } from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { FillSvg } from '@/src/ui/FillSvg';
import { act, MetricGlyph, MiniBars, MiniLine, metricTone, ToneIcon, type MetricTone } from '@/src/ui/activity/primitives';
import { PressScale } from '@/src/ui/motion';
import { LivingPhoto } from '@/src/ui/media';
import { stillFocus } from '@/src/ui/stillFocus';
import { useApp } from '@/src/state/app';
import { progressPhotos } from './progressPhotos';

/*
 * Progress uses the same language as Home and the weigh-in Stage:
 * the homepage hero still, photographic tiles, dark cards, tracked lime
 * eyebrows, and a lime pill CTA. Type stays white on photography.
 */

const ON_LIME = '#0A0A0A';
const SURFACE = '#0E1314';

function fmt(value: number, digits = 1): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function relativeDay(iso: string, today: string): string {
  const a = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const b = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const days = Math.round((b - a) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days}d ago`;
  if (days < 60) return `${Math.round(days / 7)}w ago`;
  return `${Math.round(days / 30)}mo ago`;
}

function shortDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Catmull-Rom → cubic Bézier so the trend reads like a real health chart, not a zig-zag. */
function smoothPath(pts: readonly (readonly [number, number])[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0]![0]} ${pts[0]![1]}`;
  let d = `M${pts[0]![0].toFixed(1)} ${pts[0]![1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Stage-style kicker: tracked caps + a short solid rule beneath. */
export function Kicker({ children, color = act.lime }: { children: string; color?: string }) {
  return (
    <View>
      <Text style={[styles.kicker, { color }]} numberOfLines={1}>
        {children}
      </Text>
      <View style={[styles.rule, { backgroundColor: color }]} />
    </View>
  );
}

/* ─── Body weight ────────────────────────────────────── */

export type WeightPoint = { date: string; value: number };

/** Horizontal scale ruler, like the weigh-in dial: needle on today's weight, flag on the goal. */
function ScaleRuler({ value, target, unit }: { value: number; target: number | null; unit: string }) {
  const [width, setWidth] = useState(0);
  const H = 64;
  const span = unit === 'lb' ? 14 : 6; // units shown either side of the needle
  const minor = unit === 'lb' ? 1 : 0.5;
  const major = unit === 'lb' ? 5 : 1;
  const ppu = width / (span * 2);
  const xOf = (v: number) => width / 2 + (v - value) * ppu;
  const ticks: number[] = [];
  if (width > 0) {
    const start = Math.ceil((value - span) / minor) * minor;
    for (let v = start; v <= value + span + 1e-6; v += minor) ticks.push(Math.round(v * 10) / 10);
  }
  const isMajor = (v: number) => Math.abs(v / major - Math.round(v / major)) < 1e-6;
  const goalX = target != null ? xOf(target) : null;
  const goalIn = goalX != null && goalX >= 10 && goalX <= width - 10;

  return (
    <View style={styles.ruler} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={H}>
          <Defs>
            {/* Ticks fade toward the edges, like the physical dial window. */}
            <LinearGradient id="rulerFade" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={ON_LIME} stopOpacity={1} />
              <Stop offset="0.18" stopColor={ON_LIME} stopOpacity={0} />
              <Stop offset="0.82" stopColor={ON_LIME} stopOpacity={0} />
              <Stop offset="1" stopColor={ON_LIME} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          {ticks.map((v) => {
            const x = xOf(v);
            const big = isMajor(v);
            return (
              <Line key={v} x1={x} x2={x} y1={H - 10} y2={H - 10 - (big ? 18 : 9)} stroke={big ? '#FFFFFF' : 'rgba(255,255,255,0.35)'} strokeWidth={big ? 1.6 : 1} />
            );
          })}
          {ticks
            .filter((v) => isMajor(v) && Math.abs(v - value) > major * 0.6)
            .map((v) => (
              <SvgText key={`l${v}`} x={xOf(v)} y={H - 34} fill="rgba(255,255,255,0.55)" fontSize={10} fontWeight="700" textAnchor="middle">
                {Math.round(v)}
              </SvgText>
            ))}
          {goalIn ? (
            <>
              <Line x1={goalX} x2={goalX} y1={14} y2={H - 10} stroke={act.lime} strokeWidth={1.4} strokeDasharray="3 3" />
              <Rect x={goalX! - 20} y={2} width={40} height={14} rx={7} fill={act.lime} />
              <SvgText x={goalX} y={12.5} fill={ON_LIME} fontSize={9} fontWeight="900" textAnchor="middle">
                GOAL
              </SvgText>
            </>
          ) : null}
          <Rect x={0} y={0} width={width} height={H} fill="url(#rulerFade)" />
          {/* Needle */}
          <Polygon points={`${width / 2 - 6},0 ${width / 2 + 6},0 ${width / 2},8`} fill={act.lime} />
          <Line x1={width / 2} x2={width / 2} y1={6} y2={H - 6} stroke={act.lime} strokeWidth={2.5} strokeLinecap="round" />
        </Svg>
      ) : null}
      {target != null && !goalIn ? (
        <Text style={[styles.goalEdge, goalX != null && goalX < 10 ? { left: 10 } : { right: 10 }]}>
          {goalX != null && goalX < 10 ? `‹ GOAL ${fmt(target)}` : `GOAL ${fmt(target)} ›`}
        </Text>
      ) : null}
    </View>
  );
}

export function WeightTrendCard({
  points,
  unit,
  target,
  today,
  rangeLabel,
  onLog,
}: {
  points: WeightPoint[];
  unit: string;
  target: number | null;
  today: string;
  rangeLabel: string;
  onLog: () => void;
}) {
  const [width, setWidth] = useState(0);
  const PAD = 8;
  const latest = points.at(-1);
  const first = points[0];
  const { profile } = useApp();
  const hasTrend = points.length >= 2;
  const H = latest || hasTrend ? 96 : 72;
  const change = latest && first ? latest.value - first.value : 0;
  const toGoal = latest && target != null ? latest.value - target : null;

  const values = points.map((p) => p.value);
  if (target != null && hasTrend) values.push(target);
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 1;
  const pad = Math.max((rawMax - rawMin) * 0.15, 0.5);
  const min = rawMin - pad;
  const max = rawMax + pad;
  const yOf = (v: number) => PAD + (1 - (v - min) / (max - min)) * (H - PAD * 2);
  const t0 = first ? Date.parse(first.date) : 0;
  const t1 = latest ? Date.parse(latest.date) : 1;
  const tspan = Math.max(t1 - t0, 1);
  const inner = Math.max(width - 12, 1);
  const pts = points.map((p, i) => {
    const x = 6 + (t1 === t0 ? (i / Math.max(points.length - 1, 1)) * inner : ((Date.parse(p.date) - t0) / tspan) * inner);
    return [x, yOf(p.value)] as const;
  });
  const line = smoothPath(pts);
  const area = pts.length ? `${line} L${pts.at(-1)![0].toFixed(1)} ${H} L${pts[0]![0].toFixed(1)} ${H} Z` : '';
  const goalY = target != null ? yOf(target) : null;

  return (
    <View style={styles.weightCard}>
      <Image source={progressPhotos(profile?.sex).body} style={styles.weightPhoto} resizeMode="cover" accessibilityIgnoresInvertColors />
      <View pointerEvents="none" style={styles.weightScrim} />
      <View style={styles.weightBody}>
      <View style={styles.rowBetween}>
        <Image source={require('../../../assets/home-hero/flex-original-logo.png')} style={styles.weightLogo} resizeMode="contain" accessibilityLabel="FLEX" />
        <View style={styles.rangeChip}>
          <Text style={styles.rangeChipText}>{rangeLabel}</Text>
        </View>
      </View>

      <View style={[styles.rowBetween, { alignItems: 'flex-end', marginTop: 12 }]}>
        <View>
          {latest ? (
            <>
              <Text style={styles.weightHuge}>
                {fmt(latest.value)}
                <Text style={styles.weightHugeUnit}> {unit}</Text>
              </Text>
              <Text style={styles.weightCaps}>{`Logged ${relativeDay(latest.date, today)}`}</Text>
            </>
          ) : null}
        </View>
        {hasTrend ? (
          <View style={styles.deltaChip}>
            <Text style={styles.deltaChipText}>
              {Math.abs(change) < 0.05 ? 'Steady' : `${change < 0 ? '▼' : '▲'} ${fmt(Math.abs(change))} ${unit}`}
            </Text>
          </View>
        ) : null}
      </View>

      {latest ? <ScaleRuler value={latest.value} target={target} unit={unit} /> : null}

      <View style={{ height: H, marginTop: 14 }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && hasTrend ? (
          <Svg width={width} height={H}>
            <Defs>
              <LinearGradient id="wtArea" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={act.lime} stopOpacity={0.28} />
                <Stop offset="1" stopColor={act.lime} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {goalY != null && goalY > 2 && goalY < H - 2 ? (
              <Line x1={0} x2={width} y1={goalY} y2={goalY} stroke={act.lime} strokeOpacity={0.45} strokeWidth={1.2} strokeDasharray="4 5" />
            ) : null}
            <Path d={area} fill="url(#wtArea)" />
            <Path d={line} stroke={act.lime} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={6} fill={act.lime} />
            <Circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={2.6} fill={ON_LIME} />
          </Svg>
        ) : (
          <View style={styles.weightEmpty}>
            <Text style={styles.weightEmptyText}>
              {latest ? 'One more weigh-in draws your trend line.' : 'Log a weigh-in to start your trend.'}
            </Text>
          </View>
        )}
      </View>
      {hasTrend ? (
        <View style={[styles.rowBetween, { marginTop: 4 }]}>
          <Text style={styles.weightAxis}>{shortDate(first!.date)}</Text>
          <Text style={styles.weightAxis}>{shortDate(latest!.date)}</Text>
        </View>
      ) : null}

      <View style={styles.weightStats}>
        <WeightStat label="Start" value={first ? fmt(first.value) : ''} />
        <View style={styles.weightDivider} />
        <WeightStat
          label={target != null ? 'Goal' : 'Lowest'}
          value={target != null ? fmt(target) : points.length ? fmt(Math.min(...points.map((p) => p.value))) : ''}
        />
        <View style={styles.weightDivider} />
        <WeightStat
          label={toGoal != null ? 'To goal' : 'Weigh-ins'}
          value={toGoal != null ? (Math.abs(toGoal) < 0.1 ? 'Hit' : fmt(Math.abs(toGoal))) : `${points.length}`}
        />
      </View>

      <PressScale accessibilityRole="button" accessibilityLabel="Log a weigh-in" onPress={onLog} style={styles.limeCtaWide}>
        <Text style={styles.limeCtaWideText}>Log weigh-in</Text>
        <Text style={styles.limeCtaWideText}>→</Text>
      </PressScale>
      </View>
    </View>
  );
}

function WeightStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={styles.weightStatValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.weightCaps}>{label}</Text>
    </View>
  );
}

/* ─── Training week (solid black) ─────────────────────────────────── */

export type TrainingDay = {
  iso: string;
  label: string;
  /** Finished workouts and runs. */
  sessions: string[];
  status: TrainingStatus;
  /** The workout on the plan for this day. */
  workout: string | null;
  isToday: boolean;
};

const OPEN_WORKOUT: Partial<Record<TrainingStatus, string>> = { planned: 'planned', live: 'in progress', missed: 'missed' };

export type DayMetric = { tone: MetricTone; value: string; unit: string };

export function TrainingWeekCard({
  days,
  selected,
  onSelect,
  tally: { planned, workouts, runs },
  metrics,
  onOpenDay,
}: {
  days: TrainingDay[];
  selected: number;
  onSelect: (index: number) => void;
  tally: TrainingTally;
  metrics: DayMetric[];
  onOpenDay: (iso: string) => void;
}) {
  const activeDays = days.filter((d) => d.sessions.length > 0).length;
  const day = days[selected];
  const pct = planned > 0 ? Math.min(1, workouts / planned) : 0;
  return (
    <View style={styles.card}>
      <View style={[styles.rowBetween, { alignItems: 'flex-end' }]}>
        <View>
          <Kicker>This week</Kicker>
          <Text style={[styles.bigValue, { marginTop: 10 }]}>
            {workouts}
            <Text style={styles.bigUnit}>
              {planned > 0 ? ` / ${planned}` : ''} workouts{runs ? ` · ${runCount(runs)}` : ''}
            </Text>
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.statValue, { color: act.lime }]}>{activeDays}/7</Text>
          <Text style={styles.subCaps}>active days</Text>
        </View>
      </View>
      {planned > 0 ? (
        <View style={styles.track}>
          <View style={[styles.trackFill, { width: `${pct * 100}%` }]} />
        </View>
      ) : null}

      <View style={styles.capsules}>
        {days.map((d, index) => {
          const trained = d.sessions.length > 0;
          const isSel = index === selected;
          return (
            <PressScale
              key={d.iso}
              accessibilityRole="button"
              accessibilityState={{ selected: isSel }}
              accessibilityLabel={`${d.label}, ${trained ? `${d.sessions.length} session${d.sessions.length === 1 ? '' : 's'}` : 'no sessions'}`}
              onPress={() => onSelect(index)}
              style={{ flex: 1, alignItems: 'center' }}
            >
              <View
                style={[
                  styles.capsule,
                  trained
                    ? { backgroundColor: act.lime }
                    : d.status === 'missed'
                      ? { backgroundColor: '#141414', borderColor: 'rgba(255,255,255,0.28)', borderWidth: 1 }
                      : d.status === 'planned' || d.status === 'live'
                        ? { backgroundColor: '#141414', borderColor: 'rgba(199,255,50,0.55)', borderWidth: 1, borderStyle: 'dashed' }
                        : { backgroundColor: '#161616' },
                  isSel && styles.capsuleSelected,
                ]}
              >
                {trained ? (
                  <Text style={styles.capsuleCount}>{d.sessions.length > 1 ? `×${d.sessions.length}` : '✓'}</Text>
                ) : d.isToday ? (
                  <View style={styles.todayDot} />
                ) : null}
              </View>
              <Text style={[styles.dayLabel, (isSel || d.isToday) && { color: isSel ? act.ink : act.lime }]}>{d.label.slice(0, 1)}</Text>
            </PressScale>
          );
        })}
      </View>
      <View style={styles.legend}>
        <LegendDot color={act.lime} label="Trained" />
        <LegendDot color="rgba(199,255,50,0.55)" label="Planned" hollow />
        <LegendDot color="rgba(255,255,255,0.4)" label="Missed" hollow />
      </View>

      {day ? (
        <View style={styles.dayPanel}>
          <View style={styles.rowBetween}>
            <Text style={styles.dayTitle}>
              {day.isToday ? 'Today' : day.label} · {shortDate(day.iso)}
            </Text>
            <PressScale accessibilityRole="button" onPress={() => onOpenDay(day.iso)} hitSlop={10}>
              <Text style={styles.link}>Analytics →</Text>
            </PressScale>
          </View>
          <Text style={styles.dayBody} numberOfLines={2}>
            {[...day.sessions, day.workout && OPEN_WORKOUT[day.status] ? `${day.workout} ${OPEN_WORKOUT[day.status]}` : null].filter(Boolean).join(' · ') ||
              (day.status === 'rest' ? 'Rest day' : 'No workout planned')}
          </Text>
          {metrics.length ? (
            <View style={styles.metricChips}>
              {metrics.map((m) => (
                <View key={m.tone} style={styles.metricChip}>
                  <ToneIcon tone={m.tone} size={12} />
                  <Text style={styles.metricChipText}>
                    {m.value}
                    <Text style={styles.metricChipUnit}> {m.unit}</Text>
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function LegendDot({ color, label, hollow }: { color: string; label: string; hollow?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={[styles.legendDot, hollow ? { borderWidth: 1.2, borderColor: color } : { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

/* ─── Health trend tiles (the one place multi-colour is allowed) ─── */

export type TrendTileData = {
  tone: MetricTone;
  title: string;
  value: string;
  unit: string;
  caption: string;
  values: number[];
  kind: 'bars' | 'line';
  highlight?: number;
};

export function TrendGrid({ tiles, onPress }: { tiles: TrendTileData[]; onPress: (tile: TrendTileData) => void }) {
  const rows: TrendTileData[][] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return (
    <View style={{ gap: 10, marginBottom: 18 }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 10 }}>
          {row.map((tile) => {
            const color = metricTone[tile.tone].color;
            const empty = tile.value === '—';
            return (
              <PressScale
                key={tile.title}
                accessibilityRole="button"
                accessibilityLabel={`${tile.title}, ${tile.value} ${tile.unit}, ${tile.caption}`}
                onPress={() => onPress(tile)}
                style={styles.tile}
              >
                <View style={styles.row}>
                  <MetricGlyph tone={tile.tone} size={26} />
                  <Text style={styles.tileTitle} numberOfLines={1}>
                    {tile.title}
                  </Text>
                </View>
                <Text style={[styles.tileValue, empty && { color: act.faint }]} numberOfLines={1} adjustsFontSizeToFit>
                  {tile.value}
                  {!empty ? <Text style={styles.tileUnit}> {tile.unit}</Text> : null}
                </Text>
                <Text style={styles.subCaps} numberOfLines={1}>
                  {tile.caption}
                </Text>
                <View style={{ marginTop: 10 }}>
                  {tile.kind === 'line' ? (
                    <MiniLine values={tile.values} color={color} height={30} />
                  ) : (
                    <MiniBars values={tile.values} color={color} height={30} highlight={tile.highlight} />
                  )}
                </View>
              </PressScale>
            );
          })}
          {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
    </View>
  );
}

/* ─── Photo tiles (log & review) — photographic still + Stage veil ── */

function Veil({ id, wide }: { id: string; wide?: boolean }) {
  const stops: [number, number][] = wide
    ? [
        [0, 1],
        [0.34, 0.97],
        [0.58, 0.35],
        [1, 0],
      ]
    : [
        [0, 0.1],
        [0.38, 0.15],
        [0.7, 0.88],
        [1, 1],
      ];
  return (
    <FillSvg>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2={wide ? '1' : '0'} y2={wide ? '0' : '1'}>
          {stops.map(([offset, opacity]) => (
            <Stop key={offset} offset={offset} stopColor="#000000" stopOpacity={opacity} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </FillSvg>
  );
}

function PhotoTile({
  photo,
  title,
  body,
  value,
  height,
  wide,
  cta,
  marks,
  onPress,
}: {
  photo: ImageSourcePropType;
  tone?: MetricTone;
  title: string;
  body?: string;
  value?: string;
  height: number;
  wide?: boolean;
  cta?: string;
  marks?: { source: ImageSourcePropType; label: string }[];
  onPress: () => void;
}) {
  // Full-figure FLEX stills: keep the head in the frame.
  const focusY = stillFocus(photo);
  const id = `veil${title.replace(/[^a-zA-Z]/g, '')}`;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${title}${body ? `. ${body}` : ''}`}
      onPress={onPress}
      style={[styles.photoTile, { height }, !wide && { flex: 1 }]}
    >
      {wide && focusY !== undefined ? (
        <LivingPhoto source={photo} style={[styles.photoImg, { left: '45%', width: '55%' }]} focusY={focusY} motion="none" />
      ) : (
        <Image
          source={photo}
          style={[styles.photoImg, wide ? { left: marks ? '22%' : '28%', width: marks ? '78%' : '72%' } : null]}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      )}
      <Veil id={id} wide={wide} />
      {marks?.length ? (
        <View pointerEvents="none" style={styles.markCluster}>
          {marks.map((mark) => (
            <View key={mark.label} style={styles.mark}>
              <Image
                source={mark.source}
                style={styles.markArt}
                resizeMode="contain"
                accessibilityLabel={mark.label}
                accessibilityIgnoresInvertColors
              />
              <Text style={styles.markLabel}>{mark.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={[styles.photoContent, wide && { width: '62%' }]}>
        <View style={styles.rowBetween}>
          <View />
          {value ? (
            <View style={styles.valueChip}>
              <Text style={styles.valueChipText} numberOfLines={1}>
                {value}
              </Text>
            </View>
          ) : null}
        </View>
        <View>
          <Text style={[styles.photoTitle, wide && styles.photoTitleWide]} numberOfLines={wide ? 2 : 1}>
            {title}
          </Text>
          {body ? (
            <Text style={[styles.photoBody, marks ? { maxWidth: '86%' } : null]} numberOfLines={wide ? 2 : 1}>
              {body}
            </Text>
          ) : null}
          {cta ? (
            <View style={styles.limeCta}>
              <Text style={styles.limeCtaText}>{cta}</Text>
              <Text style={styles.limeCtaText}>→</Text>
            </View>
          ) : null}
        </View>
      </View>
    </PressScale>
  );
}

export type QuickLogItem = { tone: MetricTone; label: string; hint: string; photo: ImageSourcePropType; onPress: () => void };

export function QuickLogRow({ items }: { items: QuickLogItem[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
      {items.map((item) => (
        <PhotoTile key={item.label} photo={item.photo} title={item.label} body={item.hint} height={212} cta="Add" onPress={item.onPress} />
      ))}
    </View>
  );
}

export type ReviewItem = {
  tone: MetricTone;
  title: string;
  body: string;
  value?: string;
  photo: ImageSourcePropType;
  marks?: { source: ImageSourcePropType; label: string }[];
  onPress: () => void;
};

/** Every review destination uses the same wide banner as Weekly insights. */
export function ReviewGrid({ items }: { items: ReviewItem[] }) {
  return (
    <View style={{ gap: 10, marginBottom: 8 }}>
      {items.map((item) => (
        <PhotoTile key={item.title} {...item} wide height={item.marks ? 216 : 168} cta="Open" />
      ))}
    </View>
  );
}

const surface = {
  borderRadius: 24,
  overflow: 'hidden' as const,
  backgroundColor: SURFACE,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: act.hairline,
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { fontSize: 11, fontWeight: '800', letterSpacing: 2.4, textTransform: 'uppercase' },
  rule: { width: 32, height: 2, borderRadius: 1, marginTop: 6 },
  subCaps: { color: act.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginTop: 3 },
  card: { ...surface, padding: 18, marginBottom: 18 },

  /* Body weight — photographic card. The still is pinned to the bottom so the scale stays in frame. */
  weightCard: { ...surface, marginBottom: 18, backgroundColor: '#050708' },
  weightPhoto: { position: 'absolute', left: 0, right: 0, top: -118, height: '168%', width: '100%' },
  weightScrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(5,7,8,0.58)' },
  weightLogo: { width: 92, height: 26 },
  weightBody: { padding: 18 },
  rangeChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(5,7,8,0.72)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(199,255,50,0.35)' },
  rangeChipText: { color: act.lime, fontSize: 11, fontWeight: '900', letterSpacing: 0.8 },
  weightHuge: { color: act.ink, fontSize: 46, lineHeight: 50, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.6, fontVariant: ['tabular-nums'] },
  weightHugeUnit: { color: act.soft, fontSize: 16, fontWeight: '800', fontStyle: 'normal', letterSpacing: 0 },
  weightCaps: { color: act.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginTop: 3 },
  deltaChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: act.lime, marginBottom: 6 },
  deltaChipText: { color: ON_LIME, fontSize: 13, fontWeight: '900', fontVariant: ['tabular-nums'] },
  ruler: { height: 64, marginTop: 16, borderRadius: 16, backgroundColor: 'rgba(5,7,8,0.72)', overflow: 'hidden' },
  goalEdge: { position: 'absolute', top: 6, color: act.lime, fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  weightEmpty: { flex: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.04)' },
  weightEmptyText: { color: act.soft, fontSize: 13, fontWeight: '700', paddingHorizontal: 24, textAlign: 'center' },
  weightAxis: { color: act.faint, fontSize: 10.5, fontWeight: '800' },
  weightStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: act.hairline,
  },
  weightDivider: { width: 1, alignSelf: 'stretch', backgroundColor: act.hairline },
  weightStatValue: { color: act.ink, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  limeCtaWide: {
    marginTop: 14,
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: act.lime,
  },
  limeCtaWideText: { color: ON_LIME, fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },

  /* Training week */
  bigValue: { color: act.ink, fontSize: 32, lineHeight: 36, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  bigUnit: { color: act.muted, fontSize: 14, fontWeight: '800', fontStyle: 'normal', letterSpacing: 0 },
  statValue: { color: act.ink, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  track: { height: 4, borderRadius: 2, backgroundColor: '#1C1C1C', marginTop: 14, overflow: 'hidden' },
  trackFill: { height: 4, borderRadius: 2, backgroundColor: act.lime },
  capsules: { flexDirection: 'row', marginTop: 18 },
  capsule: { width: 30, height: 56, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderColor: 'transparent' },
  capsuleSelected: { borderColor: '#FFFFFF', borderWidth: 2, borderStyle: 'solid' },
  capsuleCount: { color: ON_LIME, fontSize: 13, fontWeight: '900' },
  todayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: act.lime },
  dayLabel: { color: act.faint, fontSize: 11, fontWeight: '800', marginTop: 8 },
  legend: { flexDirection: 'row', gap: 14, marginTop: 14 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: act.muted, fontSize: 11, fontWeight: '700' },
  dayPanel: { marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: '#141414' },
  dayTitle: { color: act.ink, fontSize: 14, fontWeight: '800' },
  dayBody: { color: act.soft, fontSize: 13, lineHeight: 18, marginTop: 4 },
  link: { color: act.lime, fontSize: 12.5, fontWeight: '800' },
  metricChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  metricChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, backgroundColor: '#1E1E1E' },
  metricChipText: { color: act.ink, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  metricChipUnit: { color: act.muted, fontSize: 10.5, fontWeight: '700' },

  /* Health trends */
  tile: { ...surface, flex: 1, minWidth: 0, padding: 14 },
  tileTitle: { color: act.soft, fontSize: 12.5, fontWeight: '800', flexShrink: 1 },
  tileValue: {
    color: act.ink,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.8,
    marginTop: 12,
    fontVariant: ['tabular-nums'],
  },
  tileUnit: { color: act.muted, fontSize: 12, fontWeight: '700', fontStyle: 'normal', letterSpacing: 0 },

  /* Photo tiles */
  photoTile: { ...surface, backgroundColor: '#000000' },
  // Bundled stills carry their pixel size as a default width/height, which outranks absoluteFill's insets.
  photoImg: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '100%', height: '100%' },
  photoContent: { flex: 1, padding: 14, justifyContent: 'space-between' },
  photoTitle: { color: '#FFFFFF', fontSize: 20, lineHeight: 24, fontWeight: '800', letterSpacing: -0.5 },
  photoTitleWide: { fontSize: 26, lineHeight: 30, letterSpacing: -0.7 },
  photoBody: { color: 'rgba(255,255,255,0.7)', fontSize: 12.5, lineHeight: 17, fontWeight: '600', marginTop: 3 },
  valueChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: act.lime, maxWidth: 96 },
  valueChipText: { color: ON_LIME, fontSize: 11, fontWeight: '900', fontVariant: ['tabular-nums'] },
  limeCta: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
    paddingHorizontal: 14,
    height: 32,
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: act.lime,
  },
  limeCtaText: { color: ON_LIME, fontSize: 13, fontWeight: '800' },
  markCluster: {
    position: 'absolute',
    right: 10,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  mark: { alignItems: 'center', width: 58 },
  markArt: { width: 54, height: 54 },
  markLabel: { color: '#FFFFFF', fontSize: 9, fontWeight: '800', letterSpacing: 0.3, marginTop: 1 },
});
