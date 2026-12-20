import { useEvent } from 'expo';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  AppState,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ImageStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  Keyframe,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { sense } from '../../sense';
import { Icon } from '../kit';
import { LivingPhoto } from '../media';
import { PressScale, settleCurve, settleIn } from '../motion';
import { stillSource, type AthleteSex, type PhotoKey } from '../photos';
import { useTheme } from '../theme';
import { ChapterRail } from './ChapterRail';
import { useStageMetrics } from './metrics';
import { MirrorCopy } from './MirrorCopy';
import type { Chapter, Copy, Cta } from './narrative';

// Web uses a preset: Reanimated web freezes custom entering keyframes at their snapshot size.
const backdropIn =
  Platform.OS === 'web'
    ? FadeIn.duration(1000)
    : new Keyframe({
        // Stay ≤ 1 — scaling a still above 1 rasterizes it blurry on iOS until it settles.
        0: { opacity: 0, transform: [{ scale: 0.985 }] },
        100: { opacity: 1, transform: [{ scale: 1 }], easing: settleIn },
      }).duration(1300);

const backdropOut = new Keyframe({
  0: { opacity: 1 },
  100: { opacity: 0, easing: Easing.in(Easing.quad) },
}).duration(760);

/** Plays 0 → 1 once on mount after `delay`; Reduce Motion lands it immediately. */
function useCue(delay: number, duration = 640): SharedValue<number> {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    progress.value = withDelay(delay, withTiming(1, { duration, easing: Easing.linear }));
  }, [delay, duration, reduceMotion, progress]);
  return progress;
}

export function useChapterCard(chapters: Chapter[], active: number, enabled: boolean) {
  const reduceMotion = useReducedMotion();
  const rail = chapters.map((chapter) => chapter.id).join('|');
  const label = chapters[active]?.label;
  const [card, setCard] = useState<{ key: string; number: number; label: string } | null>(null);
  const [seen, setSeen] = useState({ rail: '', active: -1 });

  if (enabled && !reduceMotion && label && (rail !== seen.rail || active !== seen.active)) {
    const fresh = rail !== seen.rail || active > seen.active;
    setSeen({ rail, active });
    if (fresh) setCard({ key: `${rail}#${active}`, number: active + 1, label });
  }

  return card;
}

/** How much of `below` shows at the bottom of the first viewport, so people know to scroll. */
const BELOW_PEEK = 78;

/** Leave the current route the same way the stack header does. */
export function leaveStage() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/today');
}

/** Where a custom backdrop has room to work, in stage coordinates. */
export type StageFrame = {
  /** Clear space between the top bar and the copy, or beside the copy on wide screens. */
  hero: { x: number; y: number; width: number; height: number };
  /** Top-left corner of the copy. */
  copy: { x: number; y: number };
};

type StageScene =
  /** Lifestyle PhotoKey or a FLEX exercise still id. */
  | { photo: PhotoKey | string; backdrop?: undefined }
  /** Draws its own scene in place of a photo, once the copy has been measured. */
  | { photo?: undefined; backdrop: (frame: StageFrame) => ReactNode };

type StageProps = StageScene & {
  /** Full-figure stills: start the frame under the top bar, so the rail never crosses the head. */
  poster?: boolean;
  /** Pulls a poster still up by this much, for steps whose copy starts high enough to meet the face. */
  posterLift?: number;
  /** The previous screen already shows this photo in this frame: carry on from it instead of fading up from black. */
  carryPhoto?: boolean;
  /** Picks the male or female version of a paired photo or exercise still. */
  sex?: AthleteSex | null;
  chapters: Chapter[];
  active: number;
  step?: { index: number; count: number };
  /** Leave out when the children bring their own headline. */
  copy?: Copy;
  echo?: string[];
  /** Back arrow, Android hardware back and (when not at the first beat) the swipe gesture all route here. */
  onBack: () => void;
  /** At the first beat the route's own back gesture is restored. */
  atStart?: boolean;
  /** Entering a new chapter plays its title card — for the intake story, not everyday logging stages. */
  chapterCard?: boolean;
  /**
   * Utility stages (profile, dense lists): lock the still and deepen the scrim so copy and rows stay primary.
   * Intake / logging beats keep the living photo.
   */
  quiet?: boolean;
  /**
   * Where the copy + children sit in the scroll body.
   * `bottom` (default) keeps the cinematic title-over-hero feel.
   * `top` lifts interactive content (e.g. week day strip) into the first viewport.
   */
  contentAnchor?: 'bottom' | 'top';
  /**
   * For lists taller than the screen: the copy starts this far down, as a share of the screen width.
   * The still scales with width too, so a face stays clear on every phone. It fades out once the list scrolls over it.
   */
  heroShare?: number;
  /** Small control at the trailing edge of the top bar (e.g. the coach voice toggle). */
  topAccessory?: ReactNode;
  footer: ReactNode;
  children?: ReactNode;
  /** Secondary content such as past entries. Sits under the first viewport, so the photo and control stay clear. */
  below?: ReactNode;
};

/** Full-bleed cinematic stage: a living photo that follows the story, a chapter rail, mirrored copy and one control. */
export function Stage({
  photo,
  backdrop,
  poster = false,
  posterLift = 0,
  carryPhoto = false,
  sex,
  chapters,
  active,
  step,
  copy,
  echo,
  onBack,
  atStart = true,
  chapterCard = false,
  quiet = false,
  contentAnchor = 'bottom',
  heroShare = 0,
  topAccessory,
  footer,
  children,
  below,
}: StageProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { width, height, dual, gutter, column } = useStageMetrics();
  const [copyY, setCopyY] = useState<number | null>(null);
  const [viewport, setViewport] = useState(0);
  const backRef = useRef(onBack);
  const card = useChapterCard(chapters, active, chapterCard);
  const chrome = useCue(60, 520);
  const rise = useCue(300, 700);
  const chromeStyle = useAnimatedStyle(() => ({ opacity: chrome.value }));
  const footerStyle = useAnimatedStyle(() => {
    const t = settleCurve(rise.value);
    return { opacity: t, transform: [{ translateY: (1 - t) * 22 }] };
  });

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
  const barBottom = insets.top + 54;
  const clearHero = heroShare > 0 && !dual;
  const scrolled = useSharedValue(0);
  const heroVeil = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, scrolled.value / 180)) * 0.94 }));

  function scene() {
    if (!backdrop) return <Backdrop photo={photo} sex={sex} poster={poster} posterLift={posterLift} quiet={quiet} carried={carryPhoto} />;
    if (copyY === null) return null;
    return backdrop({
      hero: dual
        ? { x: 0, y: barBottom, width: lead, height: height - barBottom - insets.bottom }
        : { x: 0, y: barBottom, width, height: copyY },
      copy: { x: lead, y: barBottom + copyY },
    });
  }

  return (
    <View style={styles.root}>
      {scene()}
      {clearHero ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dip, heroVeil]} /> : null}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <Animated.View style={[{ paddingTop: insets.top + 6, paddingHorizontal: gutter }, chromeStyle]}>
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
            {topAccessory}
          </View>
        </Animated.View>
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[
            styles.body,
            contentAnchor === 'top' ? styles.bodyTop : null,
            { paddingLeft: gutter + lead, paddingRight: gutter },
            clearHero ? { paddingTop: Math.max(18, width * heroShare - barBottom) } : null,
          ]}
          onLayout={(event) => setViewport(event.nativeEvent.layout.height)}
          onScroll={clearHero ? (event) => { scrolled.value = event.nativeEvent.contentOffset.y; } : undefined}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[{ width: '100%', maxWidth: column }, below ? { minHeight: Math.max(0, viewport - BELOW_PEEK), justifyContent: 'flex-end' } : null]}
            onLayout={backdrop ? (event) => setCopyY(event.nativeEvent.layout.y) : undefined}
          >
            {copy ? <MirrorCopy copy={copy} echo={echo} /> : null}
            {children}
          </View>
          {below ? <View style={{ width: '100%', maxWidth: column }}>{below}</View> : null}
        </ScrollView>
        <Animated.View style={[{ paddingLeft: gutter + lead, paddingRight: gutter, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16) }, footerStyle]}>
          <View style={{ width: '100%', maxWidth: column }}>{footer}</View>
        </Animated.View>
      </KeyboardAvoidingView>
      {card ? <ChapterCard key={card.key} number={card.number} label={card.label} total={chapters.length} /> : null}
    </View>
  );
}

/**
 * Chapter title plate: drops in under the top rail, then lifts away.
 * Kept clear of the mirrored copy / inputs so the beat never covers what you're answering.
 */
export function ChapterCard({ number, label, total }: { number: number; label: string; total: number }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, dual, gutter, displaySize } = useStageMetrics();
  const reveal = useCue(0, 720);
  const lift = useCue(1180, 520);
  const numeralSize = Math.round(displaySize * 0.92);
  const lead = dual ? width * 0.5 : 0;
  // Sit just under the stage chrome (safe area + top bar) so the plate never lands on the form.
  const top = insets.top + 58;

  const veil = useAnimatedStyle(() => ({ opacity: Math.min(1, reveal.value * 2.4) * 0.34 * (1 - lift.value) }));
  const frame = useAnimatedStyle(() => {
    const enter = settleCurve(reveal.value);
    return {
      opacity: Math.min(1, enter * 1.35) * (1 - lift.value),
      transform: [{ translateY: (1 - enter) * -36 - lift.value * 42 }],
    };
  });
  const numeral = useAnimatedStyle(() => {
    const t = settleCurve(reveal.value * 1.15);
    return { opacity: Math.min(1, t * 2), transform: [{ translateY: (1 - t) * -22 }] };
  });
  const rule = useAnimatedStyle(() => ({ transform: [{ scaleX: settleCurve((reveal.value - 0.12) * 1.45) }] }));
  const name = useAnimatedStyle(() => {
    const t = settleCurve((reveal.value - 0.18) * 1.4);
    return { opacity: t, transform: [{ translateY: (1 - t) * -16 }] };
  });

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.cardVeil, { height: top + 168 }, veil]} />
      <Animated.View style={[styles.cardFrame, { paddingTop: top, paddingLeft: gutter + lead, paddingRight: gutter }, frame]}>
        <Text style={[styles.cardKicker, { color: theme.primary }]}>Chapter</Text>
        <View style={styles.cardMask}>
          <Animated.Text style={[styles.cardNumeral, { color: theme.primary, fontSize: numeralSize, lineHeight: Math.round(numeralSize * 1.02), letterSpacing: -numeralSize * 0.05 }, numeral]}>
            {String(number).padStart(2, '0')}
            <Text style={styles.cardTotal}>/{String(total).padStart(2, '0')}</Text>
          </Animated.Text>
        </View>
        <Animated.View style={[styles.cardRule, { backgroundColor: theme.primary }, rule]} />
        <View style={styles.cardMask}>
          <Animated.Text style={[styles.cardName, { fontSize: Math.round(displaySize * 0.48) }, name]}>{label}</Animated.Text>
        </View>
      </Animated.View>
    </View>
  );
}

/** Low-res stills stay crisp as a "poster" over a blurred ambient copy of themselves. */
export function Backdrop({
  photo,
  sex,
  poster = false,
  posterLift = 0,
  quiet = false,
  video,
  playing = true,
  full = false,
  carried = false,
}: {
  photo: PhotoKey | string;
  sex?: AthleteSex | null;
  /** Edge-to-edge frame with a clear middle — for the in-set stage where the athlete must stay visible. */
  full?: boolean;
  /** The opening title card: a top-pinned still running most of the way down the screen. On phones it starts below the top bar, so the rail never crosses a face. */
  poster?: boolean;
  posterLift?: number;
  /** Locked still + heavier veil — for dense utility stages where the list must win. */
  quiet?: boolean;
  /** Looping muted demo clip animated from the same still; plays over it once the first frame lands. */
  video?: number | null;
  playing?: boolean;
  /** Skips this photo's own fade-in. */
  carried?: boolean;
}) {
  const source = stillSource(photo, sex);
  const insets = useSafeAreaInsets();
  const { width, height, dual } = useStageMetrics();
  const reduceMotion = useReducedMotion();
  const frameTop = poster && !dual ? insets.top + 54 - posterLift : 0;
  const frameWidth = dual ? Math.round(width * 0.52) : width;
  const frameHeight = dual || full
    ? height
    : Math.round(
        poster
          ? Math.min(height * 0.8, width * 1.7) - frameTop
          : quiet
            ? Math.min(height * 0.42, width * 0.9)
            : Math.min(height * 0.64, width * 1.2),
      );
  // Demo clips are 3:4 portrait. Covering a tall phone screen crops the athlete's limbs, so the
  // full stage fits the clip to the width and lets the blurred ambient copy fill above and below.
  const fullWidth = Math.round(width * 1.06);
  const frame: ViewStyle =
    full && !dual
      ? { position: 'absolute', top: insets.top + 8, left: Math.round((width - fullWidth) / 2), width: fullWidth, height: Math.round((fullWidth * 4) / 3) }
      : { position: 'absolute', top: frameTop, left: 0, width: frameWidth, height: frameHeight };
  const dissolve = full && !dual ? webDissolve : null;
  const dip = useSharedValue(0);
  const shown = useRef(photo);

  // A change of frame dips briefly toward black, so a swap reads as a dissolve rather than a flicker.
  useEffect(() => {
    if (shown.current === photo) return;
    shown.current = photo;
    if (reduceMotion) return;
    dip.value = withSequence(withTiming(0.34, { duration: 240, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 900, easing: settleIn }));
  }, [photo, reduceMotion, dip]);

  const dipStyle = useAnimatedStyle(() => ({ opacity: dip.value }));

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.clip]}>
      <Animated.View key={photo} entering={carried ? undefined : backdropIn} exiting={backdropOut} style={StyleSheet.absoluteFill}>
        <Image source={source} blurRadius={quiet ? 40 : 28} resizeMode="cover" style={[StyleSheet.absoluteFill, styles.ambient, Platform.OS === 'web' ? ({ filter: 'blur(28px)' } as ImageStyle) : null]} />
        {full && !dual ? <View style={[StyleSheet.absoluteFill, styles.ambientVeil]} /> : null}
        <LivingPhoto
          source={source}
          intensity={quiet ? 0 : 0.8}
          motion={quiet || full ? 'none' : 'in'}
          focus={poster ? 'top' : 'center'}
          style={[frame, dissolve]}
        />
        {video && !reduceMotion ? <BackdropVideo key={video} source={video} playing={playing} style={[frame, dissolve]} /> : null}
        {full && !dual && !dissolve ? <FrameFade style={frame} /> : null}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dip, dipStyle]} />
      <Scrim
        width={width}
        height={height}
        frameTop={frameTop}
        frameWidth={frameWidth}
        frameHeight={frameHeight}
        topBand={insets.top + 64}
        dual={dual}
        dense={quiet}
        full={full}
      />
    </View>
  );
}

export function BackdropVideo({ source, playing, style }: { source: number; playing: boolean; style: StyleProp<ViewStyle> }) {
  const player = useVideoPlayer(source, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.audioMixingMode = 'mixWithOthers';
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const shown = useSharedValue(0);
  const wanted = useRef(playing);

  useEffect(() => {
    wanted.current = playing;
    if (playing) player.play();
    else player.pause();
  }, [playing, player]);

  // Sense sounds reconfigure the iOS audio session, which can silently pause AVPlayer.
  // While the stage wants motion, any pause we didn't ask for gets resumed.
  useEffect(() => {
    if (!playing || isPlaying || status !== 'readyToPlay') return;
    const retry = setTimeout(() => {
      if (wanted.current && !player.playing) player.play();
    }, 200);
    return () => clearTimeout(retry);
  }, [playing, isPlaying, status, player]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && wanted.current) player.play();
    });
    return () => subscription.remove();
  }, [player]);

  useEffect(() => {
    if (status === 'readyToPlay') shown.value = withTiming(1, { duration: 600, easing: settleIn });
  }, [status, shown]);

  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));

  return (
    <Animated.View style={[style, fade]}>
      <VideoView style={[StyleSheet.absoluteFill, styles.video]} player={player} contentFit="cover" nativeControls={false} />
    </Animated.View>
  );
}

// A browser shows the clip's lower edge as a hard line through the fade, so there the clip itself fades out.
const webDissolve =
  Platform.OS === 'web'
    ? ({ maskImage: 'linear-gradient(to bottom, transparent, #000 64px, #000 calc(100% - 140px), transparent)' } as ViewStyle)
    : null;

/** Feathers the fitted clip's top and bottom edges into the veiled ambient copy behind it. */
function FrameFade({ style }: { style: ViewStyle }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const h = Number(style.height) || 1;
  const w = Number(style.width) || 1;
  const top = 64 / h;
  const bottom = 1 - 120 / h;
  return (
    <Svg width={w} height={h} style={style}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#000000" stopOpacity={0.7} />
          <Stop offset={top} stopColor="#000000" stopOpacity={0} />
          <Stop offset={bottom} stopColor="#000000" stopOpacity={0} />
          <Stop offset={1} stopColor="#000000" stopOpacity={0.75} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${id})`} />
    </Svg>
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
  dense = false,
  full = false,
}: {
  full?: boolean;
  width: number;
  height: number;
  frameTop: number;
  frameWidth: number;
  frameHeight: number;
  topBand: number;
  dual: boolean;
  /** Earlier, heavier black so list content doesn’t fight the still. */
  dense?: boolean;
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
    : dense
      ? [
          [0, 0.72],
          [topBand / height, 0.28],
        ]
      : [
          [0, 0.66],
          [topBand / height, 0.12],
        ];
  const vertical = ramp(
    full && !dual
      ? [
          [0, 0.62],
          [topBand / height, 0.12],
          [0.5, 0],
          [0.66, 0.42],
          [0.8, 0.84],
          [1, 0.96],
        ]
      : dual
      ? dense
        ? [
            [0, 0.72],
            [topBand / height, 0.28],
            [0.45, 0.78],
            [1, 0.94],
          ]
        : [
            [0, 0.6],
            [topBand / height, 0.1],
            [0.7, 0.24],
            [1, 0.66],
          ]
      : dense
        ? [...head, [along(0.35), 0.55], [along(0.55), 0.86], [along(0.75), 0.94], [1, 0.96]]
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
  const flare = useSharedValue(0);
  const lastTone = useRef(tone);

  useEffect(() => {
    commit.value = withTiming(tone === 'commit' ? 1 : 0, { duration: 260 });
    // Becoming ready swells the button once and nudges its arrow forward.
    if (lastTone.current !== tone && tone === 'commit') {
      flare.value = withSequence(withTiming(1, { duration: 170, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 620, easing: settleIn }));
    }
    lastTone.current = tone;
  }, [tone, commit, flare]);

  const surface = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(commit.value, [0, 1], ['rgba(255,255,255,0.08)', theme.primary]),
    borderColor: interpolateColor(commit.value, [0, 1], ['rgba(255,255,255,0.28)', theme.primary]),
  }));
  const ink = useAnimatedStyle(() => ({
    color: interpolateColor(commit.value, [0, 1], ['#FFFFFF', theme.onPrimary]),
  }));
  const arrow = useAnimatedStyle(() => ({
    color: interpolateColor(commit.value, [0, 1], ['#FFFFFF', theme.onPrimary]),
    transform: [{ translateX: flare.value * 7 }],
  }));
  const swell = useAnimatedStyle(() => ({
    // Opacity swell only — scale > 1 softens the CTA label on iOS.
    opacity: 1 - flare.value * 0.04,
    transform: [{ translateY: -flare.value * 1.5 }],
  }));

  async function press() {
    if (busy || disabled) return;
    void sense.play('commit');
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
    <Animated.View style={swell}>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled || busy, busy }}
        disabled={disabled || busy}
        sense="none"
        onPress={press}
        scaleTo={0.97}
        style={[styles.cta, tone === 'commit' && !disabled ? styles.ctaGlow : null, disabled ? styles.ctaDisabled : null]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, styles.ctaSurface, surface]} />
        <Animated.Text key={`${id ?? ''}-${tone}`} entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)} numberOfLines={1} style={[styles.ctaLabel, ink]}>
          {busy ? 'One moment…' : label}
        </Animated.Text>
        <Animated.Text style={[styles.ctaArrow, arrow]}>→</Animated.Text>
      </PressScale>
    </Animated.View>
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
  useEffect(() => {
    if (message) void sense.play('error');
  }, [message]);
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
  // A browser draws a video at its own pixel size unless told otherwise, and showed only a corner of the clip.
  video: { width: '100%', height: '100%' },
  ambientVeil: { backgroundColor: 'rgba(0,0,0,0.5)' },
  dip: { backgroundColor: '#000000' },
  // Soft wash only behind the top plate — form copy below stays readable.
  cardVeil: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#000000' },
  cardFrame: { alignItems: 'flex-start' },
  cardKicker: { fontSize: 11, fontWeight: '800', letterSpacing: 2.4, textTransform: 'uppercase', marginBottom: 0 },
  cardMask: { overflow: 'hidden', paddingVertical: 4, marginVertical: -4 },
  cardNumeral: { fontWeight: '800', fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.4)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 14 },
  cardTotal: { fontSize: 18, letterSpacing: 0.4, color: 'rgba(255,255,255,0.45)' },
  cardRule: { width: 48, height: 2, borderRadius: 1, marginTop: 6, marginBottom: 8, transformOrigin: 'left' },
  cardName: { color: '#FFFFFF', fontWeight: '800', letterSpacing: -0.6, textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 12 },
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
  bodyTop: { justifyContent: 'flex-start', paddingTop: 8, paddingBottom: 12 },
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
    shadowColor: '#C7FF32',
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
