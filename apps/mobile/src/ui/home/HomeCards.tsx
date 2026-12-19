import { useEffect } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { SymbolView } from 'expo-symbols';
import { act, ActivityRing, MetricGlyph, metricTone, type MetricTone } from '@/src/ui/activity/primitives';
import { PressScale, useProgress } from '@/src/ui/motion';
import { photos } from '@/src/ui/photos';

const ON_LIME = '#0A0A0A';
const ON_LIME_SOFT = 'rgba(10,10,10,0.62)';
const ON_LIME_FAINT = 'rgba(10,10,10,0.38)';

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

function Shade({
  id,
  stops,
  horizontal,
  color = '#050708',
}: {
  id: string;
  stops: [number, number][];
  horizontal?: boolean;
  color?: string;
}) {
  return (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2={horizontal ? '1' : '0'} y2={horizontal ? '0' : '1'}>
          {stops.map(([offset, opacity]) => (
            <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/* ─── Today's workout ─────────────────────────────────────────────── */

export function WorkoutCard({
  image,
  title,
  meta,
  cta,
  status,
  onPress,
}: {
  image?: ImageSourcePropType | null;
  title: string;
  meta: string;
  cta: string;
  status?: 'live' | 'done' | 'upcoming' | null;
  onPress: () => void;
}) {
  const chip =
    status === 'live' ? { label: 'In progress', color: act.lime } : status === 'done' ? { label: 'Completed', color: '#8FE3B0' } : status === 'upcoming' ? { label: 'Upcoming', color: act.soft } : null;
  const still = image ?? photos.press;
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={`Open ${title}`} onPress={onPress} style={styles.workout}>
      {/* Full portrait still, fitted to the card height so the head and feet stay in frame.
          Bundled stills carry pixel width/height, so the image is pinned to the pane. */}
      <View style={styles.workoutPhotoPane} pointerEvents="none">
        <Image source={still} style={styles.workoutPhoto} resizeMode="contain" accessibilityIgnoresInvertColors />
        {/* Soften the still’s left edge so the portrait does not read as a boxed panel. */}
        <Shade id="wkPaneSeam" horizontal stops={[[0, 1], [0.22, 0.7], [0.42, 0]]} />
      </View>
      {/* Fade only the seam beside the copy. The athlete stays uncovered. */}
      <Shade id="wkSide" horizontal stops={[[0, 1], [0.36, 0.94], [0.46, 0.28], [0.54, 0]]} />
      <View style={styles.workoutContent}>
        {chip ? (
          <View style={[styles.chip, { borderColor: `${chip.color}66` }]}>
            {status === 'live' ? <View style={[styles.chipDot, { backgroundColor: chip.color }]} /> : null}
            <Text style={[styles.chipText, { color: chip.color }]}>{chip.label}</Text>
          </View>
        ) : (
          <View />
        )}
        <View>
          <Text style={styles.workoutTitle} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
            {title}
          </Text>
          {meta ? <Text style={styles.workoutMeta}>{meta}</Text> : null}
        </View>
        <View style={styles.ctaPill}>
          <SymbolView name="play.fill" size={12} tintColor="#0A0D0E" />
          <Text style={styles.ctaText} numberOfLines={1}>
            {cta}
          </Text>
        </View>
      </View>
    </PressScale>
  );
}

/* ─── Nutrition + hydration ───────────────────────────────────────── */

function MacroLine({
  label,
  value,
  target,
  color,
  onLime,
}: {
  label: string;
  value: number;
  target: number | null;
  color: string;
  onLime?: boolean;
}) {
  const pct = target ? Math.min(1, value / target) : 0;
  return (
    <View style={{ marginTop: 9 }}>
      <View style={styles.macroHead}>
        <Text style={[styles.macroLabel, onLime && { color: ON_LIME_SOFT }]}>{label}</Text>
        <Text style={[styles.macroValue, onLime && { color: ON_LIME }]}>
          {Math.round(value)}
          <Text style={{ color: onLime ? ON_LIME_FAINT : act.faint }}>{target ? ` / ${Math.round(target)}g` : 'g'}</Text>
        </Text>
      </View>
      <View style={[styles.macroTrack, onLime && { backgroundColor: 'rgba(10,10,10,0.16)' }]}>
        <View style={[styles.macroFill, { width: `${pct * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function LimeGlyph({ size = 28 }: { size?: number }) {
  const icon = Math.round(size * 0.52);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.34,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(10,10,10,0.12)',
      }}
    >
      {Platform.OS === 'ios' ? (
        <SymbolView name="fork.knife" size={icon} tintColor={ON_LIME} weight="semibold" type="monochrome" />
      ) : (
        <Image source={photos.meal_bowl} style={{ width: icon, height: icon }} resizeMode="contain" />
      )}
    </View>
  );
}

export function NutritionCard({
  kcal,
  kcalTarget,
  meals,
  hideCalories,
  protein,
  carbs,
  fat,
  onPress,
}: {
  kcal: number;
  kcalTarget: number | null;
  meals: number;
  hideCalories?: boolean;
  protein: { value: number; target: number | null };
  carbs: { value: number; target: number | null };
  fat: { value: number; target: number | null };
  onPress: () => void;
}) {
  return (
    <PressScale accessibilityRole="button" accessibilityLabel="Open nutrition" onPress={onPress} style={[styles.split, styles.nutrition]}>
      <View style={styles.splitHead}>
        <LimeGlyph size={28} />
        <Text style={[styles.splitTitle, { color: ON_LIME }]}>Nutrition</Text>
      </View>
      <Text style={[styles.bigValue, { color: ON_LIME }]}>
        {hideCalories ? meals : Math.round(kcal).toLocaleString('en-US')}
        <Text style={[styles.bigUnit, { color: ON_LIME_SOFT }]}>
          {hideCalories ? ' meals' : kcalTarget ? ` / ${kcalTarget.toLocaleString('en-US')}` : ' kcal'}
        </Text>
      </Text>
      {!hideCalories ? <Text style={[styles.subCaps, { color: ON_LIME_SOFT }]}>kcal today</Text> : null}
      <MacroLine label="Protein" value={protein.value} target={protein.target} color={ON_LIME} onLime />
      <MacroLine label="Carbs" value={carbs.value} target={carbs.target} color="rgba(10,10,10,0.55)" onLime />
      <MacroLine label="Fat" value={fat.value} target={fat.target} color="rgba(10,10,10,0.35)" onLime />
    </PressScale>
  );
}

function Ripple({ delay }: { delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    const id = setTimeout(() => {
      t.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }), -1, false);
    }, delay);
    return () => clearTimeout(id);
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.35 * (1 - t.value),
    transform: [{ scaleX: 0.4 + t.value * 0.9 }, { scaleY: 0.4 + t.value * 0.9 }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.ripple, style]} />;
}

export function HydrationCard({
  ml,
  goalMl,
  bottle,
  onPress,
  onQuickAdd,
}: {
  ml: number;
  goalMl: number;
  bottle: ImageSourcePropType;
  onPress: () => void;
  onQuickAdd?: () => void;
}) {
  const water = metricTone.water.color;
  const pct = goalMl > 0 ? Math.min(1, ml / goalMl) : 0;
  const level = useProgress(pct, 160);
  const fill = useAnimatedStyle(() => ({ height: `${Math.max(6, level.value * 100)}%` }));
  return (
    <PressScale accessibilityRole="button" accessibilityLabel="Open hydration" onPress={onPress} style={[styles.split, styles.hydration]}>
      <Wash id="waterWash" color={water} cx={0.5} cy={0.95} opacity={0.32} />
      <Animated.View pointerEvents="none" style={[styles.waterLevel, fill]}>
        <Svg style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="waterFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={water} stopOpacity={0.3} />
              <Stop offset="1" stopColor={water} stopOpacity={0.06} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#waterFill)" />
          <Rect x="0" y="0" width="100%" height="1.5" fill={water} fillOpacity={0.6} />
        </Svg>
      </Animated.View>

      <View style={styles.splitHead}>
        <MetricGlyph tone="water" size={28} />
        <Text style={styles.splitTitle}>Hydration</Text>
      </View>
      <Text style={styles.bigValue}>
        {(ml / 1000).toFixed(1)}
        <Text style={styles.bigUnit}> / {(goalMl / 1000).toFixed(1)} L</Text>
      </Text>
      <Text style={[styles.subCaps, { color: water }]}>{Math.round(pct * 100)}% of goal</Text>

      <View style={styles.bottleStage}>
        <Ripple delay={0} />
        <Ripple delay={1300} />
        <Image source={bottle} style={styles.bottle} resizeMode="contain" accessibilityIgnoresInvertColors />
      </View>

      {onQuickAdd ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Add 250 millilitres" onPress={onQuickAdd} style={({ pressed }) => [styles.quickAdd, pressed && { opacity: 0.7 }]}>
          <Text style={styles.quickAddText}>+ 250 ml</Text>
        </Pressable>
      ) : null}
    </PressScale>
  );
}

/* ─── Weekly activity ─────────────────────────────────────────────── */

export function WeeklyActivityCard({
  bars,
  goal,
  onOpenDay,
}: {
  bars: { label: string; value: number; iso: string; isToday: boolean }[];
  goal: number;
  onOpenDay: (iso: string) => void;
}) {
  const total = bars.reduce((sum, bar) => sum + bar.value, 0);
  const recorded = bars.filter((bar) => bar.value > 0).length;
  const avg = recorded ? Math.round(total / recorded) : 0;
  const hits = bars.filter((bar) => bar.value >= goal).length;
  const max = Math.max(...bars.map((bar) => bar.value), goal, 1);
  const H = 86;
  return (
    <View style={styles.weekCard}>
      <Wash id="weekWash" color={act.lime} cx={0.9} cy={0} opacity={0.08} />
      <View style={styles.weekStats}>
        <View>
          <Text style={styles.weekBig}>{Math.round(total).toLocaleString('en-US')}</Text>
          <Text style={styles.subCaps}>steps this week</Text>
        </View>
        <View style={styles.weekRight}>
          <Text style={styles.weekSmall}>{avg.toLocaleString('en-US')}</Text>
          <Text style={styles.subCaps}>avg / day</Text>
        </View>
        <View style={styles.weekRight}>
          <Text style={[styles.weekSmall, { color: act.lime }]}>{hits}/7</Text>
          <Text style={styles.subCaps}>goal days</Text>
        </View>
      </View>
      <View style={{ height: H, marginTop: 16 }}>
        <View pointerEvents="none" style={[styles.goalLine, { bottom: Math.round((goal / max) * H) }]} />
        <View style={[StyleSheet.absoluteFill, { flexDirection: 'row', alignItems: 'flex-end' }]}>
          {bars.map((bar) => {
            const hit = bar.value >= goal;
            return (
              <Pressable
                key={bar.iso}
                accessibilityRole="button"
                accessibilityLabel={`${bar.label}, ${Math.round(bar.value).toLocaleString('en-US')} steps. Open health analytics`}
                onPress={() => onOpenDay(bar.iso)}
                style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' }}
              >
                <View
                  style={{
                    width: 20,
                    height: Math.max(bar.value > 0 ? 6 : 4, Math.round((bar.value / max) * H)),
                    borderRadius: 7,
                    backgroundColor: bar.isToday ? act.lime : hit ? 'rgba(199,255,50,0.45)' : bar.value > 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.06)',
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 8 }}>
        {bars.map((bar) => (
          <Text key={bar.iso} style={[styles.weekLabel, bar.isToday && { color: act.lime }]}>
            {bar.label.slice(0, 1)}
          </Text>
        ))}
      </View>
    </View>
  );
}

/* ─── Recovery ────────────────────────────────────────────────────── */

export function RecoveryCard({
  pct,
  status,
  note,
  photo,
  onPress,
}: {
  pct: number | null;
  status: string;
  note: string;
  photo: ImageSourcePropType;
  onPress: () => void;
}) {
  const ready = pct != null && pct >= 70;
  const ring = pct == null ? 'rgba(255,255,255,0.45)' : ready ? act.lime : '#FFC277';
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={`Recovery, ${status}. Open check-in`} onPress={onPress} style={styles.recovery}>
      <Image source={photo} style={styles.recoveryPhoto} resizeMode="cover" accessibilityIgnoresInvertColors />
      {/* Same left→right fade as before — charcoal swapped for solid brand lime (#C7FF32). */}
      <Shade id="recSide" horizontal color={act.lime} stops={[[0, 1], [0.42, 0.92], [0.72, 0.35], [1, 0]]} />
      <Shade id="recFloor" stops={[[0, 0], [0.65, 0], [1, 0.35]]} />
      <View style={styles.recoveryContent}>
        {/* Dark well keeps the lime ring readable on the solid-green fade. */}
        <View style={styles.recoveryRingWell}>
          <ActivityRing progress={(pct ?? 0) / 100} size={76} stroke={8} color={ring}>
            <Text style={styles.recoveryPct}>{pct != null ? `${pct}` : '—'}</Text>
            {pct != null ? <Text style={styles.recoveryPctUnit}>%</Text> : null}
          </ActivityRing>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.recoveryStatus, { color: ON_LIME }]}>{status}</Text>
          <Text style={[styles.recoveryNote, { color: ON_LIME_SOFT }]} numberOfLines={2}>
            {note}
          </Text>
          <View style={styles.checkInLime}>
            <Text style={styles.checkInLimeText}>{pct == null ? 'Check in' : 'Update check-in'} ›</Text>
          </View>
        </View>
      </View>
    </PressScale>
  );
}

/* ─── Achievements ────────────────────────────────────────────────── */

export type AchievementTile = {
  tone: MetricTone;
  value: string;
  label: string;
  progress?: number;
  onPress: () => void;
};

export function AchievementsRow({ tiles }: { tiles: AchievementTile[] }) {
  return (
    <View style={styles.achieveRow}>
      {tiles.map((tile, index) => {
        const color = metricTone[tile.tone].color;
        return (
          <PressScale key={tile.label} accessibilityRole="button" accessibilityLabel={`${tile.value} ${tile.label}`} onPress={tile.onPress} style={styles.achieve}>
            <Wash id={`ach${index}`} color={color} cx={0.2} cy={0} opacity={0.2} />
            <MetricGlyph tone={tile.tone} size={32} />
            <Text style={styles.achieveValue} numberOfLines={1} adjustsFontSizeToFit>
              {tile.value}
            </Text>
            <Text style={styles.achieveLabel} numberOfLines={1}>
              {tile.label}
            </Text>
            {tile.progress != null ? (
              <View style={styles.achieveTrack}>
                <View style={{ width: `${Math.min(1, tile.progress) * 100}%`, height: 3, borderRadius: 2, backgroundColor: color }} />
              </View>
            ) : null}
          </PressScale>
        );
      })}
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
  workout: { ...card, height: 216, marginBottom: 18, backgroundColor: '#050708', borderColor: 'rgba(199,255,50,0.16)' },
  // 3:4 stills at the card height. Wider panes were cover-cropping the head and feet.
  workoutPhotoPane: { position: 'absolute', top: 0, right: 0, bottom: 0, width: 162, overflow: 'hidden', backgroundColor: 'transparent' },
  // Bundled stills carry their pixel size as a default width/height, which outranks a percentage size.
  workoutPhoto: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: undefined, height: undefined },
  workoutContent: { flex: 1, width: '52%', padding: 18, justifyContent: 'space-between' },
  chip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(5,7,8,0.55)',
  },
  chipDot: { width: 6, height: 6, borderRadius: 3 },
  chipText: { fontSize: 10, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  workoutTitle: { color: act.ink, fontSize: 26, lineHeight: 29, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.8 },
  workoutMeta: { color: act.soft, fontSize: 13, fontWeight: '700', marginTop: 4 },
  ctaPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: 8,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: act.lime,
    shadowColor: act.lime,
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  ctaText: { color: '#0A0D0E', fontSize: 14, fontWeight: '900' },

  split: { ...card, flex: 1, minWidth: 0, padding: 14 },
  splitHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  splitTitle: { color: act.ink, fontSize: 14, fontWeight: '800' },
  bigValue: {
    color: act.ink,
    fontSize: 26,
    lineHeight: 30,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.8,
    marginTop: 12,
    fontVariant: ['tabular-nums'],
  },
  bigUnit: { color: act.muted, fontSize: 13, fontWeight: '700', fontStyle: 'normal', letterSpacing: 0 },
  subCaps: { color: act.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginTop: 2 },
  macroHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  macroLabel: { color: act.soft, fontSize: 11, fontWeight: '700' },
  macroValue: { color: act.ink, fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  macroTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.07)', overflow: 'hidden' },
  macroFill: { height: 4, borderRadius: 2 },

  nutrition: { backgroundColor: act.lime, borderColor: act.lime },
  hydration: { backgroundColor: '#07131C', borderColor: 'rgba(77,184,255,0.22)' },
  waterLevel: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bottleStage: { height: 108, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  ripple: {
    position: 'absolute',
    width: 120,
    height: 40,
    bottom: 0,
    borderRadius: 60,
    borderWidth: 1.5,
    borderColor: '#4DB8FF',
  },
  bottle: { width: '100%', height: 108 },
  quickAdd: {
    marginTop: 8,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(77,184,255,0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(77,184,255,0.5)',
  },
  quickAddText: { color: '#8FD3FF', fontSize: 13, fontWeight: '900' },

  weekCard: { ...card, padding: 16, marginBottom: 18 },
  weekStats: { flexDirection: 'row', alignItems: 'flex-end', gap: 18 },
  weekBig: { color: act.ink, fontSize: 30, lineHeight: 34, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  weekRight: { marginLeft: 'auto' },
  weekSmall: { color: act.ink, fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'], textAlign: 'right' },
  goalLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.16)',
  },
  weekLabel: { flex: 1, textAlign: 'center', color: act.faint, fontSize: 11, fontWeight: '800' },

  recovery: { ...card, height: 150, marginBottom: 18, backgroundColor: '#050708' },
  recoveryPhoto: { position: 'absolute', top: 0, bottom: 0, right: -40, width: '100%', height: '100%' },
  recoveryContent: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  recoveryRingWell: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0A0D0E',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  recoveryPct: { color: act.ink, fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: -0.6 },
  recoveryPctUnit: { color: act.muted, fontSize: 10, fontWeight: '800', marginTop: -3 },
  recoveryStatus: { fontSize: 22, lineHeight: 26, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6 },
  recoveryNote: { color: act.soft, fontSize: 13, lineHeight: 18, marginTop: 3, maxWidth: 210 },
  checkIn: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  checkInText: { color: act.ink, fontSize: 12, fontWeight: '800' },
  checkInLime: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(10,10,10,0.88)',
  },
  checkInLimeText: { color: act.lime, fontSize: 12, fontWeight: '800' },

  achieveRow: { flexDirection: 'row', gap: 10, marginBottom: 18, width: '100%' },
  achieve: { ...card, flex: 1, minWidth: 0, padding: 12, gap: 2 },
  achieveValue: {
    color: act.ink,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.8,
    marginTop: 10,
    fontVariant: ['tabular-nums'],
  },
  achieveLabel: { color: act.muted, fontSize: 10, fontWeight: '800', letterSpacing: 0.9, textTransform: 'uppercase' },
  achieveTrack: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', marginTop: 8, overflow: 'hidden' },
});
