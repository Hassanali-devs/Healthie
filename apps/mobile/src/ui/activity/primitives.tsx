import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedProps } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { SFSymbol } from 'sf-symbols-typescript';
import { useProgress } from '@/src/ui/motion';
import { homeMarks } from '@/src/ui/photos';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const act = {
  base: '#06090A',
  card: 'rgba(16,21,22,0.86)',
  raised: 'rgba(255,255,255,0.04)',
  hairline: 'rgba(255,255,255,0.08)',
  ink: '#F5F7F6',
  soft: 'rgba(245,247,246,0.72)',
  muted: 'rgba(245,247,246,0.5)',
  faint: 'rgba(245,247,246,0.3)',
  lime: '#C7FF32',
} as const;

export type MetricTone =
  | 'steps'
  | 'energy'
  | 'heart'
  | 'sleep'
  | 'exercise'
  | 'hrv'
  | 'distance'
  | 'glucose'
  | 'pulse'
  | 'fuel'
  | 'food'
  | 'water'
  | 'streak'
  | 'workouts'
  | 'trophy'
  | 'recovery'
  | 'weight'
  | 'tape'
  | 'photo'
  | 'insight'
  | 'challenge'
  | 'run';

export const metricTone: Record<MetricTone, { color: string; symbol: SFSymbol; mark: keyof typeof homeMarks }> = {
  steps: { color: '#C7FF32', symbol: 'figure.walk', mark: 'runner' },
  energy: { color: '#FF9F43', symbol: 'flame.fill', mark: 'flame' },
  heart: { color: '#FF5A6A', symbol: 'heart.fill', mark: 'heart' },
  pulse: { color: '#FF8F6B', symbol: 'waveform.path.ecg', mark: 'heart' },
  sleep: { color: '#8E7CFF', symbol: 'moon.zzz.fill', mark: 'bed' },
  exercise: { color: '#45C8EE', symbol: 'timer', mark: 'timer' },
  hrv: { color: '#5AC8FA', symbol: 'waveform.path', mark: 'heart' },
  distance: { color: '#B6F24A', symbol: 'map.fill', mark: 'runner' },
  glucose: { color: '#B79CFF', symbol: 'drop.fill', mark: 'nutrition' },
  fuel: { color: '#C7FF32', symbol: 'fork.knife', mark: 'nutrition' },
  food: { color: '#FF9F43', symbol: 'fork.knife', mark: 'nutrition' },
  water: { color: '#4DB8FF', symbol: 'drop.fill', mark: 'water' },
  streak: { color: '#FF8A3D', symbol: 'flame.fill', mark: 'flame' },
  workouts: { color: '#C7FF32', symbol: 'dumbbell.fill', mark: 'runner' },
  trophy: { color: '#FFD45C', symbol: 'trophy.fill', mark: 'target' },
  recovery: { color: '#C7FF32', symbol: 'leaf.fill', mark: 'heart' },
  weight: { color: '#C7FF32', symbol: 'scalemass.fill', mark: 'target' },
  tape: { color: '#FFC277', symbol: 'ruler.fill', mark: 'target' },
  photo: { color: '#5AC8FA', symbol: 'camera.fill', mark: 'target' },
  insight: { color: '#8E7CFF', symbol: 'chart.line.uptrend.xyaxis', mark: 'target' },
  challenge: { color: '#FF5A6A', symbol: 'flag.checkered', mark: 'target' },
  run: { color: '#45C8EE', symbol: 'figure.run', mark: 'runner' },
};

/** Bare SF Symbol in a tone colour — for inline labels where a chip is too heavy. */
export function ToneIcon({ tone, size = 14 }: { tone: MetricTone; size?: number }) {
  const meta = metricTone[tone];
  return Platform.OS === 'ios' ? (
    <SymbolView name={meta.symbol} size={size} tintColor={meta.color} weight="semibold" type="monochrome" />
  ) : (
    <Image source={homeMarks[meta.mark]} style={{ width: size, height: size }} resizeMode="contain" />
  );
}

/** Home / analytics section title — heavy italic, matches the Activity screen title. */
export function SectionHeader({
  title,
  action,
  onAction,
  style,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 10, width: '100%' }, style]}>
      <Text
        accessibilityRole="header"
        style={{ color: act.ink, fontSize: 24, lineHeight: 28, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.9 }}
        numberOfLines={1}
      >
        {title}
      </Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10}>
          <Text style={{ color: act.lime, fontSize: 13, fontWeight: '800', marginBottom: 3 }}>{action} ›</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Tinted rounded chip holding a crisp SF Symbol (falls back to the brand PNG off iOS). */
export function MetricGlyph({ tone, size = 30 }: { tone: MetricTone; size?: number }) {
  const meta = metricTone[tone];
  const icon = Math.round(size * 0.52);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.34,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: `${meta.color}1F`,
      }}
    >
      {Platform.OS === 'ios' ? (
        <SymbolView name={meta.symbol} size={icon} tintColor={meta.color} weight="semibold" type="monochrome" />
      ) : (
        <Image source={homeMarks[meta.mark]} style={{ width: icon, height: icon }} resizeMode="contain" />
      )}
    </View>
  );
}

/** Animated gradient progress ring with a soft halo behind the arc. */
export function ActivityRing({
  progress,
  size = 120,
  stroke = 11,
  color = act.lime,
  children,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const clamped = Math.max(0, Math.min(1, progress));
  const radius = (size - stroke) / 2;
  const c = 2 * Math.PI * radius;
  const animated = useProgress(clamped, 120);
  const arc = useAnimatedProps(() => ({ strokeDasharray: [c * animated.value, c] }));
  const halo = useAnimatedProps(() => ({ strokeDasharray: [c * animated.value, c] }));
  const id = `ring${Math.round(size)}${color.replace('#', '')}`;
  // Halo width scales with the ring so small rings don't look swollen; the canvas bleeds past
  // the layout box by half the extra width so the halo is never clipped.
  const haloExtra = Math.round(stroke * 0.6);
  const bleed = Math.ceil(haloExtra / 2) + 1;
  const canvas = size + bleed * 2;
  const mid = canvas / 2;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={canvas} height={canvas} style={{ position: 'absolute', left: -bleed, top: -bleed }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="1" stopColor={color} stopOpacity={0.55} />
          </LinearGradient>
        </Defs>
        <Circle cx={mid} cy={mid} r={radius} stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={mid}
          cy={mid}
          r={radius}
          stroke={color}
          strokeOpacity={0.18}
          strokeWidth={stroke + haloExtra}
          fill="none"
          strokeLinecap="round"
          transform={`rotate(-90 ${mid} ${mid})`}
          animatedProps={halo}
        />
        <AnimatedCircle
          cx={mid}
          cy={mid}
          r={radius}
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          transform={`rotate(-90 ${mid} ${mid})`}
          animatedProps={arc}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </View>
  );
}

/** Tiny bar trend for tiles — no axis, last/selected bar emphasized. */
export function MiniBars({
  values,
  color,
  height = 34,
  highlight,
}: {
  values: number[];
  color: string;
  height?: number;
  highlight?: number;
}) {
  const max = Math.max(...values, 1);
  const hi = highlight ?? values.length - 1;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 3 }}>
      {values.map((value, index) => (
        <View
          key={index}
          style={{
            flex: 1,
            height: Math.max(3, Math.round((value / max) * height)),
            borderRadius: 3,
            backgroundColor: value > 0 ? color : 'rgba(255,255,255,0.07)',
            opacity: value > 0 ? (index === hi ? 1 : 0.38) : 1,
          }}
        />
      ))}
    </View>
  );
}

/** Tiny smoothed line for rate metrics (HR / HRV); ignores missing days. */
export function MiniLine({ values, color, height = 34 }: { values: number[]; color: string; height?: number }) {
  const width = 120;
  const present = values.map((v, i) => [i, v] as const).filter(([, v]) => v > 0);
  if (present.length < 2) {
    return <View style={{ height, justifyContent: 'center' }}><View style={{ height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.07)' }} /></View>;
  }
  const max = Math.max(...present.map(([, v]) => v));
  const min = Math.min(...present.map(([, v]) => v));
  const span = Math.max(max - min, 1);
  const pts = present.map(([i, v]) => {
    const x = (i / Math.max(values.length - 1, 1)) * width;
    const y = height - 4 - ((v - min) / span) * (height - 8);
    return [x, y] as const;
  });
  const d = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${d} L${pts[pts.length - 1]![0].toFixed(1)} ${height} L${pts[0]![0].toFixed(1)} ${height} Z`;
  const gid = `ml${color.replace('#', '')}`;
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.28} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={area} fill={`url(#${gid})`} />
      <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ValueText({
  value,
  unit,
  size = 20,
  color = act.ink,
}: {
  value: string;
  unit?: string;
  size?: number;
  color?: string;
}) {
  return (
    <Text style={{ color, fontSize: size, fontWeight: '800', letterSpacing: -0.4, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
      {value}
      {unit ? <Text style={{ color: act.muted, fontSize: Math.max(10, Math.round(size * 0.55)), fontWeight: '700' }}> {unit}</Text> : null}
    </Text>
  );
}

export function Caps({ children, color = act.muted, style }: { children: string; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Text style={{ color, fontSize: 10, fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase' }} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}
