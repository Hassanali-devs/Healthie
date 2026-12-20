import { useEffect, type ReactNode } from 'react';
import {
  Image,
  type ImageSourcePropType,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

export const cine = {
  ink: '#F5F7F6',
  soft: 'rgba(245,247,246,0.72)',
  muted: 'rgba(245,247,246,0.48)',
  faint: 'rgba(245,247,246,0.28)',
  lime: '#C7FF32',
  limeSoft: 'rgba(199,255,50,0.14)',
  amber: '#FFC277',
  cyan: '#45C8EE',
  base: '#06090A',
  glass: 'rgba(14,20,21,0.62)',
  glassStrong: 'rgba(12,17,18,0.82)',
  hairline: 'rgba(255,255,255,0.09)',
  hairlineLime: 'rgba(199,255,50,0.38)',
} as const;

/**
 * Portrait photo cropped like `cover`, but with explicit pixel sizing so the image never
 * renders at its intrinsic size. `focusY` picks which vertical band stays in frame.
 */
export function CinematicPhoto({
  source,
  width,
  height,
  aspect = 9 / 16,
  focusY = 0.35,
  opacity = 1,
}: {
  source: ImageSourcePropType;
  width: number;
  height: number;
  /** Image width / height. */
  aspect?: number;
  focusY?: number;
  opacity?: number;
}) {
  let imgW = width;
  let imgH = width / aspect;
  if (imgH < height) {
    imgH = height;
    imgW = height * aspect;
  }
  const left = (width - imgW) / 2;
  const top = Math.min(0, Math.max(height - imgH, -(imgH * focusY - height / 2)));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Image
        source={source}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
        style={{ position: 'absolute', width: imgW, height: imgH, left, top, opacity }}
      />
    </View>
  );
}

type Stops = readonly (readonly [offset: number, color: string, opacity: number])[];

/** Linear fade overlay. `direction` is the axis the stops run along. */
export function Fade({
  id,
  stops,
  direction = 'vertical',
  style,
}: {
  id: string;
  stops: Stops;
  direction?: 'vertical' | 'horizontal' | 'diagonal';
  style?: StyleProp<ViewStyle>;
}) {
  const end = direction === 'vertical' ? { x2: '0', y2: '1' } : direction === 'horizontal' ? { x2: '1', y2: '0' } : { x2: '1', y2: '1' };
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" {...end}>
            {stops.map(([offset, color, opacity]) => (
              <Stop key={`${offset}-${color}`} offset={offset} stopColor={color} stopOpacity={opacity} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Soft radial light leak. Coordinates are fractions of the parent box. */
export function Glow({
  id,
  color = cine.lime,
  cx = 0.2,
  cy = 0.1,
  r = 0.7,
  opacity = 0.22,
  style,
}: {
  id: string;
  color?: string;
  cx?: number;
  cy?: number;
  r?: number;
  opacity?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx={cx} cy={cy} rx={r} ry={r} fx={cx} fy={cy} gradientUnits="objectBoundingBox">
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.25} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Edge vignette that pulls focus to the center. */
export function Vignette({ id, strength = 0.7 }: { id: string; strength?: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="0.5" cy="0.42" rx="0.85" ry="0.75" gradientUnits="objectBoundingBox">
            <Stop offset="0.55" stopColor="#000" stopOpacity={0} />
            <Stop offset="1" stopColor="#000" stopOpacity={strength} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Translucent panel with a hairline edge and a faint top highlight. */
export function Glass({
  children,
  style,
  tone = 'default',
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'default' | 'strong' | 'lime';
}) {
  return (
    <View
      style={[
        styles.glass,
        {
          backgroundColor: tone === 'strong' ? cine.glassStrong : cine.glass,
          borderColor: tone === 'lime' ? cine.hairlineLime : cine.hairline,
        },
        style,
      ]}
    >
      <View pointerEvents="none" style={styles.glassSheen} />
      {children}
    </View>
  );
}

export function Eyebrow({ children, color = cine.muted }: { children: string; color?: string }) {
  return <Text style={[styles.eyebrow, { color }]}>{children}</Text>;
}

/** Breathing status dot for live sessions. */
export function LivePulse({ color = cine.lime, size = 7 }: { color?: string; size?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false);
  }, [t]);
  const ring = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - t.value),
    transform: [{ scale: 1 + t.value * 1.6 }],
  }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color }, ring]}
      />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </View>
  );
}

export function StatusPill({ label, color = cine.lime, live = true }: { label: string; color?: string; live?: boolean }) {
  return (
    <View style={[styles.pill, { borderColor: `${color}55`, backgroundColor: `${color}1A` }]}>
      {live ? <LivePulse color={color} size={6} /> : <View style={[styles.pillDot, { backgroundColor: color }]} />}
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

/**
 * Full-screen run surface: a faded photo band bleeding into the near-black base, with a
 * light leak, and scrolling content laid over it.
 */
export function RunScene({
  id,
  photo,
  band = 360,
  focusY = 0.35,
  photoOpacity = 0.6,
  glow = cine.lime,
  children,
}: {
  id: string;
  photo?: ImageSourcePropType;
  band?: number;
  focusY?: number;
  photoOpacity?: number;
  glow?: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View style={{ flex: 1, backgroundColor: cine.base }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: band }}>
        {photo ? <CinematicPhoto source={photo} width={width} height={band} focusY={focusY} opacity={photoOpacity} /> : null}
        <Fade
          id={`${id}Band`}
          stops={[
            [0, cine.base, 0.35],
            [0.45, cine.base, 0.45],
            [1, cine.base, 1],
          ]}
        />
      </View>
      <Glow id={`${id}Glow`} color={glow} cx={0.15} cy={0.02} r={0.85} opacity={0.12} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 28, paddingHorizontal: 16 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  glass: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  glassSheen: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 24,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 10, fontWeight: '900', letterSpacing: 1.6 },
});
