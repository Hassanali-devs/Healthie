import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Image, Platform, StyleSheet, Text, View, type ImageSourcePropType, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { act, MetricGlyph, MiniBars, MiniLine, metricTone, ToneIcon, type MetricTone } from '@/src/ui/activity/primitives';
import { PressScale } from '@/src/ui/motion';
import { homeMarks } from '@/src/ui/photos';

/*
 * Progress uses the cinematic "solid" language from the auth / weigh-in Stage:
 * flat black surfaces, solid lime blocks, tracked lime kickers with a short lime
 * rule, and solid pill CTAs. No glows here — the only neon on the screen lives in
 * the stat tiles at the top (Home's AchievementsRow).
 */

const ON_LIME = '#0A0A0A';
const ON_LIME_SOFT = 'rgba(10,10,10,0.62)';
const ON_LIME_FAINT = 'rgba(10,10,10,0.32)';
const SURFACE = '#0B0B0B';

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

function Glyph({ tone, size, color, bg }: { tone: MetricTone; size: number; color: string; bg: string }) {
  const icon = Math.round(size * 0.5);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.34, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
      {Platform.OS === 'ios' ? (
        <SymbolView name={metricTone[tone].symbol} size={icon} tintColor={color} weight="semibold" type="monochrome" />
      ) : (
        <Image source={homeMarks[metricTone[tone].mark]} style={{ width: icon, height: icon, tintColor: color }} resizeMode="contain" />
      )}
    </View>
  );
}

/* ─── Body weight (solid lime) ────────────────────────────────────── */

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
  const H = 96;
  const PAD = 8;
  const latest = points.at(-1);
  const first = points[0];
  const hasTrend = points.length >= 2;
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
    <View style={styles.limeCard}>
      <View style={styles.rowBetween}>
        <Kicker color={ON_LIME}>Body weight</Kicker>
        <View style={styles.blackChip}>
          <Text style={styles.blackChipText}>{rangeLabel}</Text>
        </View>
      </View>

      <View style={[styles.rowBetween, { alignItems: 'flex-end', marginTop: 12 }]}>
        <View>
          <Text style={styles.limeHuge}>
            {latest ? fmt(latest.value) : '—'}
            <Text style={styles.limeHugeUnit}> {unit}</Text>
          </Text>
          <Text style={styles.limeCaps}>{latest ? `Logged ${relativeDay(latest.date, today)}` : 'No weigh-ins yet'}</Text>
        </View>
        {hasTrend ? (
          <View style={styles.deltaBlack}>
            <Text style={styles.deltaBlackText}>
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
                <Stop offset="0" stopColor={ON_LIME} stopOpacity={0.16} />
                <Stop offset="1" stopColor={ON_LIME} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {goalY != null && goalY > 2 && goalY < H - 2 ? (
              <Line x1={0} x2={width} y1={goalY} y2={goalY} stroke={ON_LIME} strokeOpacity={0.45} strokeWidth={1.2} strokeDasharray="4 5" />
            ) : null}
            <Path d={area} fill="url(#wtArea)" />
            <Path d={line} stroke={ON_LIME} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={6} fill={ON_LIME} />
            <Circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={2.6} fill={act.lime} />
          </Svg>
        ) : (
          <View style={styles.limeEmpty}>
            <Text style={styles.limeEmptyText}>
              {latest ? 'One more weigh-in draws your trend line.' : 'Log a weigh-in to start your trend.'}
            </Text>
          </View>
        )}
      </View>
      {hasTrend ? (
        <View style={[styles.rowBetween, { marginTop: 4 }]}>
          <Text style={styles.limeAxis}>{shortDate(first!.date)}</Text>
          <Text style={styles.limeAxis}>{shortDate(latest!.date)}</Text>
        </View>
      ) : null}

      <View style={styles.limeStats}>
        <LimeStat label="Start" value={first ? fmt(first.value) : '—'} />
        <View style={styles.limeDivider} />
        <LimeStat
          label={target != null ? 'Goal' : 'Lowest'}
          value={target != null ? fmt(target) : points.length ? fmt(Math.min(...points.map((p) => p.value))) : '—'}
        />
        <View style={styles.limeDivider} />
        <LimeStat
          label={toGoal != null ? 'To goal' : 'Weigh-ins'}
          value={toGoal != null ? (Math.abs(toGoal) < 0.1 ? 'Hit' : fmt(Math.abs(toGoal))) : `${points.length}`}
        />
      </View>

      <PressScale accessibilityRole="button" accessibilityLabel="Log a weigh-in" onPress={onLog} style={styles.blackCta}>
        <Text style={styles.blackCtaText}>Log weigh-in</Text>
        <Text style={styles.blackCtaArrow}>→</Text>
      </PressScale>
    </View>
  );
}

function LimeStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={styles.limeStatValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.limeCaps}>{label}</Text>
    </View>
  );
}

/* ─── Training week (solid black) ─────────────────────────────────── */

export type TrainingDay = {
  iso: string;
  label: string;
  sessions: string[];
  isToday: boolean;
  isFuture: boolean;
  planned: boolean;
};

export type DayMetric = { tone: MetricTone; value: string; unit: string };

export function TrainingWeekCard({
  days,
  selected,
  onSelect,
  planned,
  metrics,
  onOpenDay,
}: {
  days: TrainingDay[];
  selected: number;
  onSelect: (index: number) => void;
  planned: number;
  metrics: DayMetric[];
  onOpenDay: (iso: string) => void;
}) {
  const done = days.reduce((sum, d) => sum + d.sessions.length, 0);
  const activeDays = days.filter((d) => d.sessions.length > 0).length;
  const day = days[selected];
  const pct = planned > 0 ? Math.min(1, done / planned) : 0;
  return (
    <View style={styles.card}>
      <View style={[styles.rowBetween, { alignItems: 'flex-end' }]}>
        <View>
          <Kicker>This week</Kicker>
          <Text style={[styles.bigValue, { marginTop: 10 }]}>
            {done}
            {planned > 0 ? <Text style={styles.bigUnit}> / {planned} sessions</Text> : <Text style={styles.bigUnit}> sessions</Text>}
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
                    : d.planned && !d.isFuture
                      ? { backgroundColor: '#141414', borderColor: 'rgba(255,255,255,0.28)', borderWidth: 1 }
                      : d.planned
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
            {day.sessions.length
              ? day.sessions.join(' · ')
              : day.isFuture
                ? day.planned
                  ? 'Training day planned'
                  : 'Rest day planned'
                : day.planned
                  ? 'Planned session not logged'
                  : 'Rest day'}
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

/* ─── Photo tiles (log & review) — Stage look: still + solid black veil ── */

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
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2={wide ? '1' : '0'} y2={wide ? '0' : '1'}>
          {stops.map(([offset, opacity]) => (
            <Stop key={offset} offset={offset} stopColor="#000000" stopOpacity={opacity} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

function PhotoTile({
  photo,
  tone,
  kicker,
  title,
  body,
  value,
  height,
  wide,
  cta,
  onPress,
}: {
  photo: ImageSourcePropType;
  tone: MetricTone;
  kicker: string;
  title: string;
  body?: string;
  value?: string;
  height: number;
  wide?: boolean;
  cta?: string;
  onPress: () => void;
}) {
  const id = `veil${title.replace(/[^a-zA-Z]/g, '')}`;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${title}${body ? `. ${body}` : ''}`}
      onPress={onPress}
      style={[styles.photoTile, { height }, !wide && { flex: 1 }]}
    >
      <Image
        source={photo}
        style={[styles.photoImg, wide ? { left: '30%' } : null]}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <Veil id={id} wide={wide} />
      <View style={[styles.photoContent, wide && { width: '64%' }]}>
        <View style={styles.rowBetween}>
          <Glyph tone={tone} size={wide ? 34 : 30} color={ON_LIME} bg={act.lime} />
          {value ? (
            <View style={styles.valueChip}>
              <Text style={styles.valueChipText} numberOfLines={1}>
                {value}
              </Text>
            </View>
          ) : null}
        </View>
        <View>
          <Kicker>{kicker}</Kicker>
          <Text style={[styles.photoTitle, wide && styles.photoTitleWide]} numberOfLines={wide ? 2 : 1}>
            {title}
          </Text>
          {body ? (
            <Text style={styles.photoBody} numberOfLines={wide ? 2 : 1}>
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
        <PhotoTile key={item.label} photo={item.photo} tone={item.tone} kicker="Log" title={item.label} body={item.hint} height={212} cta="Add" onPress={item.onPress} />
      ))}
    </View>
  );
}

export type ReviewItem = { tone: MetricTone; kicker: string; title: string; body: string; value?: string; photo: ImageSourcePropType; onPress: () => void };

/** First and last items are wide cinematic banners; the middle ones a 2-column grid. */
export function ReviewGrid({ items }: { items: ReviewItem[] }) {
  const [lead, ...rest] = items;
  const tail = rest.length % 2 === 1 ? rest.pop() : undefined;
  const pairs: ReviewItem[][] = [];
  for (let i = 0; i < rest.length; i += 2) pairs.push(rest.slice(i, i + 2));
  return (
    <View style={{ gap: 10, marginBottom: 8 }}>
      {lead ? <PhotoTile {...lead} wide height={184} cta="Open" /> : null}
      {pairs.map((pair, index) => (
        <View key={index} style={{ flexDirection: 'row', gap: 10 }}>
          {pair.map((item) => (
            <PhotoTile key={item.title} {...item} height={196} />
          ))}
        </View>
      ))}
      {tail ? <PhotoTile {...tail} wide height={156} cta="Open" /> : null}
    </View>
  );
}

const surface = {
  borderRadius: 24,
  overflow: 'hidden' as const,
  backgroundColor: SURFACE,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: 'rgba(255,255,255,0.1)',
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { fontSize: 11, fontWeight: '800', letterSpacing: 2.4, textTransform: 'uppercase' },
  rule: { width: 32, height: 2, borderRadius: 1, marginTop: 6 },
  subCaps: { color: act.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginTop: 3 },
  card: { ...surface, padding: 18, marginBottom: 18 },

  /* Body weight — solid lime */
  limeCard: { borderRadius: 24, overflow: 'hidden', backgroundColor: act.lime, padding: 18, marginBottom: 18 },
  blackChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: ON_LIME },
  blackChipText: { color: act.lime, fontSize: 11, fontWeight: '900', letterSpacing: 0.8 },
  limeHuge: { color: ON_LIME, fontSize: 46, lineHeight: 50, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.6, fontVariant: ['tabular-nums'] },
  limeHugeUnit: { color: ON_LIME_SOFT, fontSize: 16, fontWeight: '800', fontStyle: 'normal', letterSpacing: 0 },
  limeCaps: { color: ON_LIME_SOFT, fontSize: 10, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginTop: 3 },
  deltaBlack: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: ON_LIME, marginBottom: 6 },
  deltaBlackText: { color: act.lime, fontSize: 13, fontWeight: '900', fontVariant: ['tabular-nums'] },
  ruler: { height: 64, marginTop: 16, borderRadius: 16, backgroundColor: ON_LIME, overflow: 'hidden' },
  goalEdge: { position: 'absolute', top: 6, color: act.lime, fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  limeEmpty: { flex: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(10,10,10,0.08)' },
  limeEmptyText: { color: ON_LIME_SOFT, fontSize: 13, fontWeight: '700', paddingHorizontal: 24, textAlign: 'center' },
  limeAxis: { color: ON_LIME_FAINT, fontSize: 10.5, fontWeight: '800' },
  limeStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(10,10,10,0.14)',
  },
  limeDivider: { width: 1, alignSelf: 'stretch', backgroundColor: 'rgba(10,10,10,0.14)' },
  limeStatValue: { color: ON_LIME, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  blackCta: {
    marginTop: 14,
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ON_LIME,
  },
  blackCtaText: { color: act.lime, fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
  blackCtaArrow: { color: act.lime, fontSize: 17, fontWeight: '800' },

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
  photoImg: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, width: undefined, height: undefined },
  photoContent: { flex: 1, padding: 14, justifyContent: 'space-between' },
  photoTitle: { color: '#FFFFFF', fontSize: 18, lineHeight: 22, fontWeight: '800', letterSpacing: -0.5, marginTop: 8 },
  photoTitleWide: { fontSize: 24, lineHeight: 28, letterSpacing: -0.7 },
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
});
