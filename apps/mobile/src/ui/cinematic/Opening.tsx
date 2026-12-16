import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brandSplash, FlexWelcomeLogo } from '../../brand';
import { settleIn } from '../motion';
import type { PhotoKey } from '../photos';
import { useTheme } from '../theme';
import { ChapterRail } from './ChapterRail';
import { useStageMetrics } from './metrics';
import { sceneHeading, type Chapter } from './narrative';
import { Backdrop } from './Stage';

/** The opening sequence, in ms after mount: curtain, slug line, brand, title lines, logline, call to action, then the chapters ahead. */
const CUE = { curtain: 120, slug: 620, brand: 760, title: 900, line: 150, logline: 1340, action: 1500, chapters: 1680 } as const;
/** How long each lead holds the frame before the reel dissolves to the next. */
const SCENE_HOLD = 7000;
/** Room inside each title line's mask so the text shadow isn't clipped. */
const MASK_PAD = 12;

// Shared values rather than entering keyframes: Reanimated web freezes custom keyframes at their snapshot size.
function useCue(delay: number, duration = 760) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(delay, withTiming(1, { duration, easing: settleIn }));
  }, [delay, duration, progress]);
  return progress;
}

function Cue({ delay, rise = 16, children }: { delay: number; rise?: number; children: ReactNode }) {
  const progress = useCue(delay);
  const style = useAnimatedStyle(() => ({ opacity: progress.value, transform: [{ translateY: (1 - progress.value) * rise }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** Steps through the leads while the screen has focus; Reduce Motion holds the first frame. */
function useReel(scenes: readonly [PhotoKey, ...PhotoKey[]]) {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const count = scenes.length;

  useFocusEffect(
    useCallback(() => {
      if (reduceMotion || count < 2) return undefined;
      const timer = setInterval(() => setIndex((current) => (current + 1) % count), SCENE_HOLD);
      return () => clearInterval(timer);
    }, [reduceMotion, count]),
  );

  return scenes[index % count] ?? scenes[0];
}

function Brand() {
  const progress = useCue(CUE.brand, 900);
  // Fade + scale only — never rotate or stretch official FLEX artwork.
  const lockup = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.92 + progress.value * 0.08 }],
  }));

  return (
    <Animated.View style={[styles.brand, lockup]}>
      <FlexWelcomeLogo height={104} flush />
    </Animated.View>
  );
}

/** Kit in-app welcome frames: phone vs tablet canvas with the stacked mark centered on black. */
function WelcomeBrandFrame() {
  const { dual, isDesktop } = useStageMetrics();
  const source = dual || isDesktop ? brandSplash.welcomeTablet : brandSplash.welcomePortrait;
  return (
    <Image
      source={source}
      style={StyleSheet.absoluteFill}
      resizeMode="cover"
      accessibilityIgnoresInvertColors
      importantForAccessibility="no"
    />
  );
}

/** One line of the title rising out of its own mask; *asterisks* mark the lime word, as in MirrorCopy. */
function TitleLine({ line, delay }: { line: string; delay: number }) {
  const theme = useTheme();
  const { displaySize } = useStageMetrics();
  const lineHeight = Math.round(displaySize * 1.04);
  const travel = lineHeight + MASK_PAD;
  const progress = useCue(delay, 980);
  const rise = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.4], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: (1 - progress.value) * travel }],
  }));

  return (
    <View style={styles.mask}>
      <Animated.Text style={[styles.title, { fontSize: displaySize, lineHeight, letterSpacing: -displaySize * 0.035 }, rise]}>
        {line.split('*').map((part, index) =>
          index % 2 ? (
            <Text key={index} style={{ color: theme.primary }}>
              {part}
            </Text>
          ) : (
            part
          ),
        )}
      </Animated.Text>
    </View>
  );
}

/** Two letterbox bars meet over a black frame, then part — the reel is uncovered like a film starting. */
function Curtain({ progress }: { progress: SharedValue<number> }) {
  const reduceMotion = useReducedMotion();
  const { height } = useStageMetrics();
  const half = Math.ceil(height / 2) + 2;
  const top = useAnimatedStyle(() => ({ transform: [{ translateY: -progress.value * half }] }));
  const bottom = useAnimatedStyle(() => ({ transform: [{ translateY: progress.value * half }] }));
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.bar, { top: 0, height: half }, top]} />
      <Animated.View style={[styles.bar, { bottom: 0, height: half }, bottom]} />
    </View>
  );
}

/** A screenplay-style slug line in lime: where and when this story opens. */
function Slug() {
  const theme = useTheme();
  const [heading] = useState(() => sceneHeading(new Date()));
  return (
    <Cue delay={CUE.slug} rise={8}>
      <View style={styles.slug}>
        <View style={[styles.slugRule, { backgroundColor: theme.primary }]} />
        <Text style={[styles.slugText, { color: theme.primary }]}>{heading}</Text>
      </View>
    </Cue>
  );
}

function TitleCard({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.card}>
      <Slug />
      <Brand />
      <View accessible accessibilityRole="header" accessibilityLabel={title.replace(/\*/g, '').replace(/\n/g, ' ')}>
        {title.split('\n').map((line, index) => (
          <TitleLine key={index} line={line} delay={CUE.title + index * CUE.line} />
        ))}
      </View>
      {subtitle ? (
        <Cue delay={CUE.logline} rise={10}>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </Cue>
      ) : null}
    </View>
  );
}

type OpeningStageProps = {
  scenes: readonly [PhotoKey, ...PhotoKey[]];
  /** Drawn unlit, with the first one live, as a hint of the story ahead. */
  chapters: Chapter[];
  /** Each `\n` starts a new line of the title reveal. */
  title: string;
  subtitle?: string;
  footer: ReactNode;
};

/** The story's title card: a breathing reel of the leads, the chapters still to come and one call to action. */
export function OpeningStage({ scenes, chapters, title, subtitle, footer }: OpeningStageProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { width, dual, isDesktop, gutter, column } = useStageMetrics();
  const scene = useReel(scenes);
  const lead = dual ? width * 0.5 : 0;
  const curtain = useCue(CUE.curtain, 1250);
  // Kit welcome frames hold the first beat, then yield to the photo reel as the curtain parts.
  const brandFrame = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 0 : interpolate(curtain.value, [0, 0.55, 1], [1, 0.35, 0], Extrapolation.CLAMP),
  }));
  const reel = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 1 : interpolate(curtain.value, [0, 0.35, 1], [0, 0.55, 1], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.root}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, brandFrame]}>
        <WelcomeBrandFrame />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, reel]}>
        <Backdrop photo={scene} poster />
      </Animated.View>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[
          styles.frame,
          { paddingTop: insets.top + 6, paddingBottom: Math.max(insets.bottom, 16), paddingLeft: gutter + lead, paddingRight: gutter },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View aria-hidden style={[styles.topBar, { maxWidth: column }]}>
          <ChapterRail chapters={chapters} active={0} revealAt={CUE.chapters} />
        </View>
        <View style={[styles.body, { justifyContent: isDesktop ? 'center' : 'flex-end' }]}>
          <View style={{ width: '100%', maxWidth: column }}>
            <TitleCard title={title} subtitle={subtitle} />
            <Cue delay={CUE.action}>{footer}</Cue>
          </View>
        </View>
      </ScrollView>
      <Curtain progress={curtain} />
    </View>
  );
}

const shade = {
  textShadowColor: 'rgba(0,0,0,0.35)',
  textShadowOffset: { width: 0, height: 2 },
  textShadowRadius: 14,
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  fill: { flex: 1 },
  frame: { flexGrow: 1 },
  topBar: { width: '100%', minHeight: 48, justifyContent: 'center' },
  body: { flexGrow: 1, paddingTop: 24 },
  card: { marginBottom: 26 },
  bar: { position: 'absolute', left: 0, right: 0, backgroundColor: '#000000' },
  slug: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  slugRule: { width: 22, height: 2, borderRadius: 1 },
  slugText: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1.8, textTransform: 'uppercase' },
  brand: { alignSelf: 'flex-start', marginBottom: 14, transformOrigin: 'left center' },
  mask: { overflow: 'hidden', paddingVertical: MASK_PAD, marginVertical: -MASK_PAD },
  title: { color: '#FFFFFF', fontWeight: '800', ...shade },
  subtitle: { color: 'rgba(255,255,255,0.74)', fontSize: 16, lineHeight: 22, marginTop: 14, maxWidth: 420 },
});
