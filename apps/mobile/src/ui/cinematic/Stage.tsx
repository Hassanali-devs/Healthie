import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  Keyframe,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon } from '../kit';
import { LivingPhoto } from '../media';
import { PressScale } from '../motion';
import { photos, type PhotoKey } from '../photos';
import { useTheme } from '../theme';
import { ChapterRail } from './ChapterRail';
import { useStageMetrics } from './metrics';
import { MirrorCopy } from './MirrorCopy';
import type { Chapter, Copy, Cta } from './narrative';

// Web uses a preset: Reanimated web freezes custom entering keyframes at their snapshot size.
const backdropIn =
  Platform.OS === 'web'
    ? FadeIn.duration(900)
    : new Keyframe({
        0: { opacity: 0, transform: [{ scale: 1.08 }] },
        100: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.bezier(0.16, 1, 0.3, 1) },
      }).duration(1100);

const backdropOut = new Keyframe({
  0: { opacity: 1 },
  100: { opacity: 0, easing: Easing.in(Easing.quad) },
}).duration(650);

/** Leave the current route the same way the stack header does. */
export function leaveStage() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/today');
}

type StageProps = {
  photo: PhotoKey;
  chapters: Chapter[];
  active: number;
  step?: { index: number; count: number };
  copy: Copy;
  echo?: string[];
  /** Back arrow, Android hardware back and (when not at the first beat) the swipe gesture all route here. */
  onBack: () => void;
  /** At the first beat the route's own back gesture is restored. */
  atStart?: boolean;
  footer: ReactNode;
  children?: ReactNode;
};

/** Full-bleed cinematic stage: a living photo that follows the story, a chapter rail, mirrored copy and one control. */
export function Stage({ photo, chapters, active, step, copy, echo, onBack, atStart = true, footer, children }: StageProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { width, dual, gutter, column } = useStageMetrics();
  const backRef = useRef(onBack);

  useEffect(() => {
    backRef.current = onBack;
  });

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: atStart });
  }, [navigation, atStart]);

  useFocusEffect(
    useCallback(() => {
      if (atStart) return undefined;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        backRef.current();
        return true;
      });
      return () => subscription.remove();
    }, [atStart]),
  );

  const lead = dual ? width * 0.5 : 0;

  return (
    <View style={styles.root}>
      <Backdrop photo={photo} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <View style={{ paddingTop: insets.top + 6, paddingHorizontal: gutter }}>
          <View style={styles.topBar}>
            <PressScale
              accessibilityRole="button"
              accessibilityLabel={atStart ? 'Back' : 'Previous question'}
              onPress={onBack}
              hitSlop={8}
              style={styles.back}
            >
              <Icon name="back" color="#FFFFFF" />
            </PressScale>
            <View style={styles.railSlot}>
              <ChapterRail chapters={chapters} active={active} step={step} />
            </View>
            <Text accessibilityElementsHidden importantForAccessibility="no" numberOfLines={1} style={styles.counter}>
              {chapters.length > 1 ? String(active + 1).padStart(2, '0') : null}
              {chapters.length > 1 ? <Text style={styles.counterDim}>/{String(chapters.length).padStart(2, '0')}</Text> : null}
            </Text>
          </View>
        </View>
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[styles.body, { paddingLeft: gutter + lead, paddingRight: gutter }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ width: '100%', maxWidth: column }}>
            <MirrorCopy copy={copy} echo={echo} />
            {children}
          </View>
        </ScrollView>
        <View style={{ paddingLeft: gutter + lead, paddingRight: gutter, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16) }}>
          <View style={{ width: '100%', maxWidth: column }}>{footer}</View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Low-res stills stay crisp as a "poster" over a blurred ambient copy of themselves. */
export function Backdrop({
  photo,
  poster = false,
}: {
  photo: PhotoKey;
  /** The opening title card: a top-pinned still running most of the way down the screen. On phones it starts below the top bar, so the rail never crosses a face. */
  poster?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { width, height, dual } = useStageMetrics();
  const frameTop = poster && !dual ? insets.top + 54 : 0;
  const frameWidth = dual ? Math.round(width * 0.52) : width;
  const frameHeight = dual ? height : Math.round(poster ? Math.min(height * 0.8, width * 1.7) - frameTop : Math.min(height * 0.64, width * 1.2));

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.clip]}>
      <Animated.View key={photo} entering={backdropIn} exiting={backdropOut} style={StyleSheet.absoluteFill}>
        <Image source={photos[photo]} blurRadius={28} resizeMode="cover" style={[StyleSheet.absoluteFill, styles.ambient]} />
        <LivingPhoto
          source={photos[photo]}
          intensity={0.8}
          focus={poster ? 'top' : 'center'}
          style={{ position: 'absolute', top: frameTop, left: 0, width: frameWidth, height: frameHeight }}
        />
      </Animated.View>
      <Scrim width={width} height={height} frameTop={frameTop} frameWidth={frameWidth} frameHeight={frameHeight} topBand={insets.top + 64} dual={dual} />
    </View>
  );
}

function ramp(points: [number, number][]) {
  let floor = -1;
  return points.map(([offset, opacity]) => {
    floor = Math.min(1, Math.max(floor + 0.001, offset));
    return [floor, opacity] as [number, number];
  });
}

function Scrim({
  width,
  height,
  frameTop,
  frameWidth,
  frameHeight,
  topBand,
  dual,
}: {
  width: number;
  height: number;
  frameTop: number;
  frameWidth: number;
  frameHeight: number;
  topBand: number;
  dual: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const along = (share: number) => (frameTop + frameHeight * share) / height;
  // A frame that starts lower sits under a near-black strip that hides its top edge, then eases out of the dark.
  const head: [number, number][] = frameTop
    ? [
        [0, 0.92],
        [frameTop / height, 0.9],
        [(frameTop + 22) / height, 0.66],
        [(frameTop + 52) / height, 0.32],
        [(frameTop + 96) / height, 0.12],
      ]
    : [
        [0, 0.66],
        [topBand / height, 0.12],
      ];
  const vertical = ramp(
    dual
      ? [
          [0, 0.6],
          [topBand / height, 0.1],
          [0.7, 0.24],
          [1, 0.66],
        ]
      : [...head, [along(0.45), 0.24], [along(0.72), 0.64], [along(0.92), 0.94], [along(1), 0.97], [1, 0.9]],
  );
  const horizontal = ramp([
    [0, 0.05],
    [(frameWidth * 0.5) / width, 0.14],
    [frameWidth / width, 0.86],
    [1, 0.92],
  ]);

  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={`${id}v`} x1="0" y1="0" x2="0" y2="1">
          {vertical.map(([offset, opacity], index) => (
            <Stop key={index} offset={offset} stopColor="#000000" stopOpacity={opacity} />
          ))}
        </LinearGradient>
        {dual ? (
          <LinearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2="0">
            {horizontal.map(([offset, opacity], index) => (
              <Stop key={index} offset={offset} stopColor="#000000" stopOpacity={opacity} />
            ))}
          </LinearGradient>
        ) : null}
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill={`url(#${id}v)`} />
      {dual ? <Rect x={0} y={0} width={width} height={height} fill={`url(#${id}h)`} /> : null}
    </Svg>
  );
}

/** Footer action whose wording follows the beat; morphs between a lime commit and a glass skip. */
export function StageCTA({
  id,
  label,
  tone = 'commit',
  onPress,
  disabled,
}: {
  /** Re-keys the label crossfade; live value changes inside one beat update in place. */
  id?: string;
  label: string;
  tone?: Cta['tone'];
  onPress: () => void | Promise<unknown>;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const commit = useSharedValue(tone === 'commit' ? 1 : 0);

  useEffect(() => {
    commit.value = withTiming(tone === 'commit' ? 1 : 0, { duration: 260 });
  }, [tone, commit]);

  const surface = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(commit.value, [0, 1], ['rgba(255,255,255,0.08)', theme.primary]),
    borderColor: interpolateColor(commit.value, [0, 1], ['rgba(255,255,255,0.28)', theme.primary]),
  }));
  const ink = useAnimatedStyle(() => ({
    color: interpolateColor(commit.value, [0, 1], ['#FFFFFF', theme.onPrimary]),
  }));

  async function press() {
    if (busy || disabled) return;
    const result = onPress();
    if (!(result instanceof Promise)) return;
    setBusy(true);
    try {
      await result;
    } finally {
      setBusy(false);
    }
  }

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={press}
      scaleTo={0.97}
      style={[styles.cta, tone === 'commit' && !disabled ? styles.ctaGlow : null, disabled ? styles.ctaDisabled : null]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.ctaSurface, surface]} />
      <Animated.Text key={`${id ?? ''}-${tone}`} entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)} numberOfLines={1} style={[styles.ctaLabel, ink]}>
        {busy ? 'One moment…' : label}
      </Animated.Text>
      <Animated.Text style={[styles.ctaArrow, ink]}>→</Animated.Text>
    </PressScale>
  );
}

export function StageLink({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={styles.link}>
      <Text style={[styles.linkText, { color: theme.primary }]}>{label}</Text>
    </PressScale>
  );
}

export function StageError({ message }: { message?: string }) {
  const theme = useTheme();
  if (!message) return null;
  return (
    <Animated.Text
      key={message}
      entering={FadeIn.duration(200)}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.error, { color: theme.warning }]}
    >
      {message}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  fill: { flex: 1 },
  clip: { overflow: 'hidden' },
  // Bundled stills carry their pixel size as a default width/height, which outranks absoluteFill's insets.
  ambient: { width: '100%', height: '100%', opacity: 0.85, transform: [{ scale: 1.15 }] },
  topBar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 8 },
  back: {
    width: 40,
    height: 40,
    marginRight: 12,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  railSlot: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  counter: { width: 52, textAlign: 'right', color: '#FFFFFF', fontSize: 12, fontWeight: '800', letterSpacing: 0.4, fontVariant: ['tabular-nums'] },
  counterDim: { color: 'rgba(255,255,255,0.45)' },
  body: { flexGrow: 1, justifyContent: 'flex-end', paddingTop: 18, paddingBottom: 6 },
  cta: {
    minHeight: 58,
    borderRadius: 29,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
    gap: 10,
  },
  ctaSurface: { borderRadius: 29, borderWidth: 1 },
  ctaGlow: {
    shadowColor: '#C8FF32',
    shadowOpacity: 0.32,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  ctaDisabled: { opacity: 0.45 },
  ctaLabel: { fontSize: 17, fontWeight: '800', letterSpacing: -0.2, flexShrink: 1 },
  ctaArrow: { fontSize: 18, fontWeight: '800' },
  link: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 12, marginTop: 2 },
  linkText: { fontSize: 14, fontWeight: '700', letterSpacing: 0.2 },
  error: { fontSize: 14, lineHeight: 19, fontWeight: '600', marginBottom: 10 },
});
