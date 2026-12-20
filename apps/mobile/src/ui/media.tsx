import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, type ReactNode } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { PressScale, StaggerItem } from './motion';
import { useTheme } from './theme';

/**
 * Cinematic still: a single slow zoom (in or out) with a gentle pan.
 * Never loops — looping zoom-in/out reads as a pulse and feels cheap on grids.
 */
export function LivingPhoto({
  source,
  style,
  intensity = 1,
  focus = 'center',
  focusY,
  delay = 0,
  drift = 1,
  /** One-shot direction. `none` keeps the frame locked (grids, thumbs, dense strips). */
  motion = 'in',
  children,
}: {
  source: ImageSourcePropType;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  /** `top` pins the still's top edge and drifts down from it, so full-length portraits keep their heads. */
  focus?: 'center' | 'top';
  /** For a 3:4 still in a shorter frame: which part stays in view, from 0 (top) to 1 (bottom). See `stillFocus`. */
  focusY?: number;
  /** Staggers starts so neighboring frames don't move in lockstep. */
  delay?: number;
  /** Which way the frame pans. */
  drift?: 1 | -1;
  motion?: 'in' | 'out' | 'none';
  children?: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const zoomIn = motion === 'in';
  const active = motion !== 'none' && intensity > 0 && !reduceMotion;
  const fromScale = zoomIn ? 1 : 1 + 0.05 * intensity;
  const toScale = zoomIn ? 1 + 0.05 * intensity : 1;
  const scale = useSharedValue(fromScale);
  const shift = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      scale.value = 1;
      shift.value = 0;
      return;
    }
    scale.value = fromScale;
    shift.value = 0;
    const duration = Math.round(14000 + 4000 * intensity);
    scale.value = withDelay(delay, withTiming(toScale, { duration, easing: Easing.out(Easing.quad) }));
    shift.value = withDelay(
      delay,
      withTiming(10 * intensity * drift, { duration: Math.round(duration * 1.05), easing: Easing.out(Easing.quad) }),
    );
  }, [active, fromScale, toScale, intensity, delay, drift, scale, shift]);

  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateX: shift.value }],
  }));

  return (
    <View style={[styles.clip, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, focus === 'top' ? styles.pinTop : null, animated]}>
        <Image source={source} style={focusY === undefined ? [styles.fillImage, focus === 'top' ? styles.fillTop : null] : [styles.fitWidth, { top: `${focusY * 100}%`, marginTop: `${-focusY * FIT_HEIGHT}%` }]} resizeMode="cover" accessibilityIgnoresInvertColors />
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
  focusY,
  overlay = 'rgba(0,0,0,0.48)',
}: {
  source: ImageSourcePropType;
  height?: number;
  eyebrow?: string;
  title: string;
  body?: string;
  /** Which part of an upright still stays in view, from 0 (top) to 1 (bottom). */
  focusY?: number;
  overlay?: string;
}) {
  const theme = useTheme();
  return (
    <LivingPhoto source={source} style={{ height, borderRadius: 28, marginBottom: 14 }} intensity={0.7} focusY={focusY}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: overlay }]} />
      <View style={{ flex: 1, justifyContent: 'flex-end', padding: 16 }}>
        {eyebrow ? (
          <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase', marginBottom: 6 }}>
            {eyebrow}
          </Text>
        ) : null}
        <Text style={{ color: '#FFFFFF', fontSize: 24, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6 }}>{title}</Text>
        {body ? <Text style={{ color: 'rgba(255,255,255,0.78)', marginTop: 4, lineHeight: 18 }}>{body}</Text> : null}
      </View>
    </LivingPhoto>
  );
}

/** Photo framed like a demo reel — honest still, play cue for realism. */
export function DemoStill({
  source,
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

/** Looping muted exercise demo from a FLEX still. Tap to pause/play. */
export function DemoVideo({
  source,
  poster,
  label = 'Exercise demo',
  height = 210,
}: {
  source: number;
  /** Still shown under the video while the first frame buffers. */
  poster: ImageSourcePropType;
  label?: string;
  height?: number;
}) {
  const reduceMotion = useReducedMotion();
  const player = useVideoPlayer(source, (instance) => {
    instance.loop = true;
    instance.muted = true;
    if (!reduceMotion) instance.play();
  });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });

  return (
    <View style={[styles.videoShell, { height }]}>
      <Image source={poster} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
      <VideoView
        // A browser draws a video at its own pixel size unless told otherwise, and showed only a corner of the clip.
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
        player={player}
        contentFit="cover"
        nativeControls={false}
        accessibilityLabel={label}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause demo' : 'Play demo'}
        onPress={() => {
          if (isPlaying) player.pause();
          else player.play();
        }}
        style={styles.playWrap}
      >
        {isPlaying ? null : (
          <View style={styles.play}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="#0A0A0A">
              <Path d="M8 5v14l11-7z" />
            </Svg>
          </View>
        )}
      </Pressable>
    </View>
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
        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontStyle: 'italic', fontSize: 17, letterSpacing: -0.3 }}>{title}</Text>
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

export type CueGlyphKind =
  | 'glucose'
  | 'steady'
  | 'steps'
  | 'gauge'
  | 'heart'
  | 'cycle'
  | 'energy'
  | 'breath'
  | 'calm'
  | 'clear'
  | 'knee'
  | 'spine'
  | 'shoulder'
  | 'wrist';

/** Line glyphs that name what a lifestyle still only hints at — a health-map angle or the joint a guardrail protects. */
export function CueGlyph({ kind, color, size = 18 }: { kind: CueGlyphKind; color: string; size?: number }) {
  const line = { stroke: color, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' as const };
  const drop = 'M24 7c6.5 8.5 11 14.5 11 20.5a11 11 0 0 1-22 0C13 21.5 17.5 15.5 24 7z';
  const heart = 'M24 38s-13-7.6-13-17.4A7.2 7.2 0 0 1 24 16.4a7.2 7.2 0 0 1 13 4.2C37 30.4 24 38 24 38z';
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      {kind === 'glucose' ? (
        <>
          <Path d={drop} {...line} />
          <Path d="M19 29a5 5 0 0 0 5 5" {...line} />
        </>
      ) : null}
      {kind === 'steady' ? (
        <>
          <Path d={drop} {...line} />
          <Path d="M17.5 29c2.2-1.8 4.3-1.8 6.5 0s4.3 1.8 6.5 0" {...line} />
        </>
      ) : null}
      {kind === 'steps' ? <Path d="M9 37h8v-7h8v-7h8v-7h6" {...line} /> : null}
      {kind === 'gauge' ? (
        <>
          <Path d="M9 32a15 15 0 0 1 30 0" {...line} />
          <Path d="M24 32l7-8" {...line} />
          <Circle cx={24} cy={32} r={2.4} fill={color} />
        </>
      ) : null}
      {kind === 'heart' ? (
        <>
          <Path d={heart} {...line} />
          <Path d="M24 22v8M20 26h8" {...line} />
        </>
      ) : null}
      {kind === 'cycle' ? (
        <>
          <Path d="M35 19a12 12 0 1 0 1.6 9" {...line} />
          <Path d="M36.5 11.5v8h-8" {...line} />
        </>
      ) : null}
      {kind === 'energy' ? (
        <>
          <Rect x={8} y={16} width={28} height={16} rx={4} {...line} />
          <Path d="M40 21.5v5" {...line} />
          <Rect x={12.5} y={20.5} width={10} height={7} rx={1.5} fill={color} />
        </>
      ) : null}
      {kind === 'breath' ? (
        <Path d="M8 19h19a4.5 4.5 0 1 0-4.5-4.5M8 25h12M8 31h23a4.5 4.5 0 1 1-4.5 4.5" {...line} />
      ) : null}
      {kind === 'calm' ? <Path d="M31 9a15 15 0 1 0 8.5 23.5A12 12 0 0 1 31 9z" {...line} /> : null}
      {kind === 'clear' ? <Path d="M11 24h25M28 16l8 8-8 8" {...line} /> : null}
      {kind === 'knee' ? (
        <>
          <Path d="M17 7l3 16 9.5 6.5L27 41" {...line} />
          <Circle cx={20.5} cy={23.5} r={3.6} fill={color} />
        </>
      ) : null}
      {kind === 'spine' ? <Path d="M24 7v34M19 13h10M17.5 19.5h13M17.5 26h13M19 32.5h10" {...line} /> : null}
      {kind === 'shoulder' ? (
        <>
          <Circle cx={24} cy={21} r={3.4} {...line} />
          <Path d="M12 8l7 15h10l7-15M19 23v17M29 23v17" {...line} />
        </>
      ) : null}
      {kind === 'wrist' ? (
        <>
          <Path d="M33 8l-9 21" {...line} />
          <Circle cx={22.5} cy={32} r={3.2} fill={color} />
          <Path d="M10 39h28M22.5 35.5L15 39" {...line} />
        </>
      ) : null}
    </Svg>
  );
}

/** Height of a `fitWidth` still, as a percentage of its frame's width. */
const FIT_HEIGHT = (112 * 4) / 3;

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', position: 'relative' },
  fillImage: { width: '120%', height: '120%', marginLeft: '-10%', marginTop: '-10%' },
  fillTop: { marginTop: 0 },
  fitWidth: { position: 'absolute', left: '-6%', width: '112%', height: 'auto', minHeight: '100%', aspectRatio: 3 / 4 },
  pinTop: { transformOrigin: 'top' },
  videoShell: {
    overflow: 'hidden',
    position: 'relative',
    borderRadius: 28,
    marginBottom: 14,
    backgroundColor: '#0A0A0A',
  },
  playWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  play: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(199,255,50,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
});
