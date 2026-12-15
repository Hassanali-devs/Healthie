import { useEffect, type ReactNode } from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { PressScale, StaggerItem } from './motion';
import { useTheme } from './theme';

/** Subtle Ken Burns drift so still photography feels alive without claiming licensed video. */
export function LivingPhoto({
  source,
  style,
  intensity = 1,
  focus = 'center',
  children,
}: {
  source: ImageSourcePropType;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  /** `top` pins the still's top edge and drifts down from it, so full-length portraits keep their heads. */
  focus?: 'center' | 'top';
  children?: ReactNode;
}) {
  const scale = useSharedValue(1);
  const shift = useSharedValue(0);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1 + 0.06 * intensity, { duration: 5200, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    shift.value = withRepeat(
      withSequence(
        withTiming(8 * intensity, { duration: 6400, easing: Easing.inOut(Easing.sin) }),
        withTiming(-6 * intensity, { duration: 6400, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [intensity, scale, shift]);

  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateX: shift.value }],
  }));

  return (
    <View style={[styles.clip, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, focus === 'top' ? styles.pinTop : null, animated]}>
        <Image source={source} style={[styles.fillImage, focus === 'top' ? styles.fillTop : null]} resizeMode="cover" accessibilityIgnoresInvertColors />
      </Animated.View>
      {children}
    </View>
  );
}

export function PhotoThumb({
  source,
  size = 56,
  selected,
  radius = 16,
}: {
  source: ImageSourcePropType;
  size?: number;
  selected?: boolean;
  radius?: number;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        overflow: 'hidden',
        borderWidth: selected ? 2 : 0,
        borderColor: theme.primary,
        backgroundColor: theme.cardMuted,
      }}
    >
      <Image source={source} style={{ width: size, height: size }} resizeMode="cover" accessibilityIgnoresInvertColors />
    </View>
  );
}

export function SceneBanner({
  source,
  height = 148,
  eyebrow,
  title,
  body,
  overlay = 'rgba(0,0,0,0.48)',
}: {
  source: ImageSourcePropType;
  height?: number;
  eyebrow?: string;
  title: string;
  body?: string;
  overlay?: string;
}) {
  const theme = useTheme();
  return (
    <LivingPhoto source={source} style={{ height, borderRadius: 28, marginBottom: 14 }} intensity={0.7}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: overlay }]} />
      <View style={{ flex: 1, justifyContent: 'flex-end', padding: 16 }}>
        {eyebrow ? (
          <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase', marginBottom: 6 }}>
            {eyebrow}
          </Text>
        ) : null}
        <Text style={{ color: '#FFFFFF', fontSize: 24, fontWeight: '800', letterSpacing: -0.6 }}>{title}</Text>
        {body ? <Text style={{ color: 'rgba(255,255,255,0.78)', marginTop: 4, lineHeight: 18 }}>{body}</Text> : null}
      </View>
    </LivingPhoto>
  );
}

/** Photo framed like a demo reel — honest still, play cue for realism. */
export function DemoStill({
  source,
  label = 'Preview still',
  height = 210,
  onPressAffordance,
}: {
  source: ImageSourcePropType;
  label?: string;
  height?: number;
  onPressAffordance?: boolean;
}) {
  return (
    <LivingPhoto source={source} style={{ height, borderRadius: 28, marginBottom: 14 }} intensity={0.85}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)' }]} />
      <View style={styles.demoBadge}>
        <Text style={styles.demoBadgeText}>{label}</Text>
      </View>
      {onPressAffordance !== false ? (
        <View style={styles.playWrap}>
          <View style={styles.play}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="#0A0A0A">
              <Path d="M8 5v14l11-7z" />
            </Svg>
          </View>
        </View>
      ) : null}
    </LivingPhoto>
  );
}

export function MediaTile({
  source,
  title,
  body,
  onPress,
  index = 0,
}: {
  source: ImageSourcePropType;
  title: string;
  body?: string;
  onPress?: () => void;
  index?: number;
}) {
  const content = (
    <LivingPhoto source={source} style={{ minHeight: 112, borderRadius: 24, marginBottom: 10 }} intensity={0.55}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.42)' }]} />
      <View style={{ flex: 1, padding: 14, justifyContent: 'flex-end' }}>
        <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 16 }}>{title}</Text>
        {body ? <Text style={{ color: 'rgba(255,255,255,0.72)', marginTop: 2, fontSize: 12 }}>{body}</Text> : null}
      </View>
    </LivingPhoto>
  );
  if (!onPress) return content;
  return (
    <StaggerItem index={index}>
      <PressScale accessibilityRole="button" onPress={onPress}>
        {content}
      </PressScale>
    </StaggerItem>
  );
}

export function GoalGlyph({
  kind,
  color,
  size = 28,
}: {
  kind: 'strength' | 'fitness' | 'composition' | 'consistency' | 'shield' | 'gym' | 'dumbbells' | 'bodyweight' | 'bands';
  color: string;
  size?: number;
}) {
  const common = { width: size, height: size, viewBox: '0 0 48 48', fill: 'none' as const };
  if (kind === 'strength') {
    return (
      <Svg {...common}>
        <Path d="M10 24h28M14 18v12M34 18v12M8 21v6M40 21v6" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
    );
  }
  if (kind === 'fitness') {
    return (
      <Svg {...common}>
        <Path d="M8 32c6-10 10-14 16-14s10 4 16 14" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
        <Circle cx={18} cy={18} r={3} fill={color} />
        <Path d="M22 22l4 4 8-10" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  if (kind === 'composition') {
    return (
      <Svg {...common}>
        <Path d="M24 10v28M14 18h20M16 28h16" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
        <Circle cx={24} cy={14} r={3.5} stroke={color} strokeWidth={2} />
      </Svg>
    );
  }
  if (kind === 'consistency') {
    return (
      <Svg {...common}>
        <Path d="M14 30c4-10 8-14 10-14s6 4 10 14" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
        <Path d="M18 22h12M20 26c2 4 6 6 8 6" stroke={color} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    );
  }
  if (kind === 'shield') {
    return (
      <Svg {...common}>
        <Path d="M24 8 38 14v10c0 10-6 16-14 18-8-2-14-8-14-18V14z" stroke={color} strokeWidth={2.4} strokeLinejoin="round" />
        <Path d="m18 24 4 4 8-9" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  if (kind === 'gym') {
    return (
      <Svg {...common}>
        <Rect x={10} y={14} width={28} height={20} rx={3} stroke={color} strokeWidth={2.2} />
        <Path d="M16 24h16M24 18v12" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
      </Svg>
    );
  }
  if (kind === 'dumbbells') {
    return (
      <Svg {...common}>
        <Path d="M12 24h24M15 19v10M33 19v10M10 21v6M38 21v6" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
    );
  }
  if (kind === 'bodyweight') {
    return (
      <Svg {...common}>
        <Circle cx={24} cy={14} r={4} stroke={color} strokeWidth={2.2} />
        <Path d="M24 18v10M18 22l6 2 6-2M18 36l6-8 6 8" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg {...common}>
      <Path d="M12 28c4-8 8-12 12-12s8 4 12 12" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M16 28h16" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', position: 'relative' },
  fillImage: { width: '120%', height: '120%', marginLeft: '-10%', marginTop: '-10%' },
  fillTop: { marginTop: 0 },
  pinTop: { transformOrigin: 'top' },
  demoBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  demoBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  playWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  play: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(200,255,50,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
});
