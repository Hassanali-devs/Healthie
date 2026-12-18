import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { act, MetricGlyph, MiniBars, MiniLine, metricTone, ToneIcon, type MetricTone } from '@/src/ui/activity/primitives';
import { PressScale } from '@/src/ui/motion';

const ON_LIME = '#0A0D0E';
const UP_BAD = '#FF9F43';

function Wash({ id, color, cx = 0.15, cy = 0.1, opacity = 0.16 }: { id: string; color: string; cx?: number; cy?: number; opacity?: number }) {
  return (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={id} cx={cx} cy={cy} rx="0.85" ry="0.85">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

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

/* ─── Weight trend ────────────────────────────────────────────────── */

export type WeightPoint = { date: string; value: number };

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
  const H = 132;
  const PAD_T = 14;
  const PAD_B = 10;
  const PAD_R = 34; // room for the y-axis labels
  const latest = points.at(-1);
  const first = points[0];
  const hasTrend = points.length >= 2;

  const change = latest && first ? latest.value - first.value : 0;
  const toGoal = latest && target != null ? latest.value - target : null;
  const towardGoal = target != null && first && latest ? Math.abs(latest.value - target) < Math.abs(first.value - target) : null;
  const deltaColor = !hasTrend || Math.abs(change) < 0.05 ? act.soft : towardGoal === null ? act.ink : towardGoal ? act.lime : UP_BAD;

  // Domain spans the data and the goal line, padded so the curve never kisses the edges.
  const values = points.map((p) => p.value);
  if (target != null && hasTrend) values.push(target);
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 1;
  const pad = Math.max((rawMax - rawMin) * 0.18, 0.6);
  const min = rawMin - pad;
  const max = rawMax + pad;
  const plotW = Math.max(width - PAD_R, 1);
  const yOf = (v: number) => PAD_T + (1 - (v - min) / (max - min)) * (H - PAD_T - PAD_B);
  const t0 = first ? Date.parse(first.date) : 0;
  const t1 = latest ? Date.parse(latest.date) : 1;
  const span = Math.max(t1 - t0, 1);
  const xs = points.map((p, i) => (t1 === t0 ? (i / Math.max(points.length - 1, 1)) * plotW : ((Date.parse(p.date) - t0) / span) * plotW));
  const pts = points.map((p, i) => [xs[i]!, yOf(p.value)] as const);
  const line = smoothPath(pts);
  const area = pts.length ? `${line} L${pts.at(-1)![0].toFixed(1)} ${H} L${pts[0]![0].toFixed(1)} ${H} Z` : '';
  const grid = [0.2, 0.5, 0.8].map((f) => max - (max - min) * f);
  const goalY = target != null ? yOf(target) : null;
  const goalVisible = goalY != null && goalY > 2 && goalY < H - 2;

  return (
    <View style={styles.card}>
      <Wash id="wtWash" color={act.lime} cx={0.95} cy={0} opacity={0.1} />
      <View style={styles.rowBetween}>
        <View style={styles.row}>
          <MetricGlyph tone="weight" size={28} />
          <Text style={styles.cardTitle}>Body weight</Text>
        </View>
        <View style={styles.rangeChip}>
          <Text style={styles.rangeText}>{rangeLabel}</Text>
        </View>
      </View>

      <View style={[styles.rowBetween, { alignItems: 'flex-end', marginTop: 14 }]}>
        <View>
          <Text style={styles.hugeValue}>
            {latest ? fmt(latest.value) : '—'}
            <Text style={styles.hugeUnit}> {unit}</Text>
          </Text>
          <Text style={styles.subCaps}>{latest ? `Logged ${relativeDay(latest.date, today)}` : 'No weigh-ins yet'}</Text>
        </View>
        {hasTrend ? (
          <View style={[styles.deltaPill, { borderColor: `${deltaColor === act.ink ? '#FFFFFF' : deltaColor}40` }]}>
            <Text style={[styles.deltaText, { color: deltaColor }]}>
              {Math.abs(change) < 0.05 ? '◆ steady' : `${change < 0 ? '▼' : '▲'} ${fmt(Math.abs(change))} ${unit}`}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={{ height: H, marginTop: 14 }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && hasTrend ? (
          <Svg width={width} height={H}>
            <Defs>
              <LinearGradient id="wtArea" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={act.lime} stopOpacity={0.26} />
                <Stop offset="1" stopColor={act.lime} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {grid.map((g) => (
              <Line key={g} x1={0} x2={plotW} y1={yOf(g)} y2={yOf(g)} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
            ))}
            {grid.map((g) => (
              <SvgText key={`l${g}`} x={width - 2} y={yOf(g) + 3.5} fill={act.faint} fontSize={10} fontWeight="700" textAnchor="end">
                {Math.round(g)}
              </SvgText>
            ))}
            {goalVisible ? (
              <>
                <Line x1={0} x2={plotW} y1={goalY} y2={goalY} stroke={act.lime} strokeOpacity={0.55} strokeWidth={1.2} strokeDasharray="4 5" />
                <SvgText x={4} y={goalY! - 5} fill={act.lime} fontSize={10} fontWeight="800">
                  {`GOAL ${fmt(target!)}`}
                </SvgText>
              </>
            ) : null}
            <Path d={area} fill="url(#wtArea)" />
            <Path d={line} stroke={act.lime} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            {pts.length <= 14
              ? pts.slice(0, -1).map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={2.6} fill="#0E1314" stroke={act.lime} strokeOpacity={0.7} strokeWidth={1.4} />)
              : null}
            <Circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={10} fill={act.lime} fillOpacity={0.18} />
            <Circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={5} fill={act.lime} stroke="#0E1314" strokeWidth={2} />
          </Svg>
        ) : (
          <View style={styles.emptyChart}>
            <Svg width="100%" height={H} viewBox={`0 0 300 ${H}`} preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
              <Path
                d={`M0 ${H * 0.55} C60 ${H * 0.35} 110 ${H * 0.7} 170 ${H * 0.5} S260 ${H * 0.35} 300 ${H * 0.45}`}
                stroke="rgba(255,255,255,0.1)"
                strokeWidth={2}
                strokeDasharray="5 6"
                fill="none"
              />
            </Svg>
            <Text style={styles.emptyChartText}>
              {latest ? 'One more weigh-in draws your trend line.' : 'Log a weigh-in to start your trend.'}
            </Text>
          </View>
        )}
      </View>
      {hasTrend ? (
        <View style={[styles.rowBetween, { marginTop: 6, paddingRight: PAD_R }]}>
          <Text style={styles.axisLabel}>{shortDate(first!.date)}</Text>
          <Text style={styles.axisLabel}>{shortDate(latest!.date)}</Text>
        </View>
      ) : null}

      <View style={styles.statStrip}>
        <Stat label="Start" value={first ? fmt(first.value) : '—'} />
        <View style={styles.statDivider} />
        <Stat label={target != null ? 'Goal' : 'Lowest'} value={target != null ? fmt(target) : points.length ? fmt(Math.min(...points.map((p) => p.value))) : '—'} />
        <View style={styles.statDivider} />
        <Stat
          label={toGoal != null ? 'To goal' : 'Weigh-ins'}
          value={toGoal != null ? (Math.abs(toGoal) < 0.1 ? 'Hit' : fmt(Math.abs(toGoal))) : `${points.length}`}
          color={toGoal != null && Math.abs(toGoal) < 0.1 ? act.lime : undefined}
        />
      </View>

      <PressScale accessibilityRole="button" accessibilityLabel="Log a weigh-in" onPress={onLog} style={styles.limeCta}>
        <Text style={styles.limeCtaText}>＋ Log weigh-in</Text>
      </PressScale>
    </View>
  );
}

function Stat({ label, value, color = act.ink }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={[styles.statValue, { color }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.subCaps}>{label}</Text>
    </View>
  );
}

/* ─── Training week ───────────────────────────────────────────────── */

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
      <Wash id="twWash" color={act.lime} cx={0.05} cy={1} opacity={0.08} />
      <View style={[styles.rowBetween, { alignItems: 'flex-end' }]}>
        <View>
          <Text style={styles.bigValue}>
            {done}
            {planned > 0 ? <Text style={styles.hugeUnit}> / {planned}</Text> : null}
          </Text>
          <Text style={styles.subCaps}>sessions this week</Text>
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
                      ? { backgroundColor: 'rgba(255,159,67,0.12)', borderColor: 'rgba(255,159,67,0.45)', borderWidth: 1 }
                      : d.planned
                        ? { borderColor: 'rgba(199,255,50,0.4)', borderWidth: 1, borderStyle: 'dashed' }
                        : { backgroundColor: 'rgba(255,255,255,0.05)' },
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
        <LegendDot color="rgba(199,255,50,0.4)" label="Planned" hollow />
        <LegendDot color={UP_BAD} label="Missed" hollow />
      </View>

      {day ? (
        <View style={styles.dayPanel}>
          <View style={styles.rowBetween}>
            <Text style={styles.dayTitle}>
              {day.isToday ? 'Today' : day.label} · {shortDate(day.iso)}
            </Text>
            <PressScale accessibilityRole="button" onPress={() => onOpenDay(day.iso)} hitSlop={10}>
              <Text style={styles.link}>Analytics ›</Text>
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
                <View key={m.tone} style={[styles.metricChip, { backgroundColor: `${metricTone[m.tone].color}14` }]}>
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

/* ─── Health trend tiles ──────────────────────────────────────────── */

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
                <Wash id={`tt${tile.tone}`} color={color} cx={0.1} cy={0} opacity={0.14} />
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

/* ─── Log & review ────────────────────────────────────────────────── */

export type QuickLogItem = { tone: MetricTone; label: string; hint: string; onPress: () => void };

export function QuickLogRow({ items }: { items: QuickLogItem[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
      {items.map((item) => (
        <PressScale key={item.label} accessibilityRole="button" accessibilityLabel={`${item.label}. ${item.hint}`} onPress={item.onPress} style={styles.quick}>
          <View style={styles.rowBetween}>
            <MetricGlyph tone={item.tone} size={34} />
            <View style={styles.plus}>
              <Text style={styles.plusText}>＋</Text>
            </View>
          </View>
          <Text style={styles.quickLabel} numberOfLines={1}>
            {item.label}
          </Text>
          <Text style={styles.quickHint} numberOfLines={1}>
            {item.hint}
          </Text>
        </PressScale>
      ))}
    </View>
  );
}

export type ReviewItem = { tone: MetricTone; title: string; body: string; value?: string; onPress: () => void };

export function ReviewList({ items }: { items: ReviewItem[] }) {
  return (
    <View style={[styles.card, { padding: 0, marginBottom: 8 }]}>
      {items.map((item, index) => (
        <PressScale
          key={item.title}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}. ${item.body}`}
          onPress={item.onPress}
          scaleTo={0.985}
          style={[styles.reviewRow, index < items.length - 1 && styles.reviewDivider]}
        >
          <MetricGlyph tone={item.tone} size={38} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.reviewTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.reviewBody} numberOfLines={1}>
              {item.body}
            </Text>
          </View>
          {item.value ? (
            <Text style={[styles.reviewValue, { color: metricTone[item.tone].color }]} numberOfLines={1}>
              {item.value}
            </Text>
          ) : null}
          <Text style={styles.chevron}>›</Text>
        </PressScale>
      ))}
    </View>
  );
}

const card = {
  borderRadius: 24,
  overflow: 'hidden' as const,
  backgroundColor: '#0E1314',
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: act.hairline,
};

const styles = StyleSheet.create({
  card: { ...card, padding: 16, marginBottom: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: act.ink, fontSize: 15, fontWeight: '800' },
  rangeChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  rangeText: { color: act.soft, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  hugeValue: { color: act.ink, fontSize: 40, lineHeight: 44, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.4, fontVariant: ['tabular-nums'] },
  hugeUnit: { color: act.muted, fontSize: 15, fontWeight: '800', fontStyle: 'normal', letterSpacing: 0 },
  bigValue: { color: act.ink, fontSize: 30, lineHeight: 34, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  subCaps: { color: act.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginTop: 3 },
  deltaPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
    marginBottom: 4,
  },
  deltaText: { fontSize: 12.5, fontWeight: '900', fontVariant: ['tabular-nums'] },
  axisLabel: { color: act.faint, fontSize: 10.5, fontWeight: '700' },
  emptyChart: {
    flex: 1,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.025)',
  },
  emptyChartText: { color: act.muted, fontSize: 13, fontWeight: '700', paddingHorizontal: 24, textAlign: 'center' },
  statStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: act.raised,
  },
  statDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: act.hairline },
  statValue: { color: act.ink, fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'] },
  limeCta: {
    marginTop: 14,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: act.lime,
    shadowColor: act.lime,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  limeCtaText: { color: ON_LIME, fontSize: 15, fontWeight: '900' },

  track: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.07)', marginTop: 12, overflow: 'hidden' },
  trackFill: { height: 5, borderRadius: 3, backgroundColor: act.lime },
  capsules: { flexDirection: 'row', marginTop: 18 },
  capsule: {
    width: 30,
    height: 56,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: 'transparent',
  },
  capsuleSelected: { borderColor: act.ink, borderWidth: 2, borderStyle: 'solid' },
  capsuleCount: { color: ON_LIME, fontSize: 13, fontWeight: '900' },
  todayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: act.lime },
  dayLabel: { color: act.faint, fontSize: 11, fontWeight: '800', marginTop: 8 },
  legend: { flexDirection: 'row', gap: 14, marginTop: 14 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: act.muted, fontSize: 11, fontWeight: '700' },
  dayPanel: { marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: act.raised },
  dayTitle: { color: act.ink, fontSize: 14, fontWeight: '800' },
  dayBody: { color: act.soft, fontSize: 13, lineHeight: 18, marginTop: 4 },
  link: { color: act.lime, fontSize: 12.5, fontWeight: '800' },
  metricChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  metricChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999 },
  metricChipText: { color: act.ink, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  metricChipUnit: { color: act.muted, fontSize: 10.5, fontWeight: '700' },

  tile: { ...card, flex: 1, minWidth: 0, padding: 14 },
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

  quick: { ...card, flex: 1, minWidth: 0, padding: 12 },
  plus: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  plusText: { color: act.ink, fontSize: 12, fontWeight: '900' },
  quickLabel: { color: act.ink, fontSize: 14, fontWeight: '800', marginTop: 12 },
  quickHint: { color: act.muted, fontSize: 11.5, fontWeight: '600', marginTop: 2 },

  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 64 },
  reviewDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: act.hairline },
  reviewTitle: { color: act.ink, fontSize: 15, fontWeight: '800' },
  reviewBody: { color: act.muted, fontSize: 12.5, marginTop: 2 },
  reviewValue: { fontSize: 13, fontWeight: '900', fontVariant: ['tabular-nums'], maxWidth: 90 },
  chevron: { color: act.faint, fontSize: 22, fontWeight: '600', marginLeft: 2, marginTop: -2 },
});
