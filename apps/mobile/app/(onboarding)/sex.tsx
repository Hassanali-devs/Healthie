import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  FadeInUp,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { ChapterCard, ChapterRail, MirrorCopy, StageCTA, intake, storyOf, useChapterCard } from '@/src/ui/cinematic';
import { LivingPhoto } from '@/src/ui/media';
import { PressScale, settleCurve } from '@/src/ui/motion';
import { photos } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

type Sex = 'male' | 'female';

const SPRING = { damping: 20, stiffness: 160, mass: 0.9 };
const CHROME_GAP = 16;
const SEAM_SHADE = [80, 56, 36, 20, 8];

/** A matched pair: both leads in black and white, seen from behind, mid-lift. */
const PANELS: { id: Sex; label: string; source: ImageSourcePropType }[] = [
  { id: 'male', label: 'Male', source: photos.strength_bar },
  { id: 'female', label: 'Female', source: photos.welcome_f },
];

/** -1 leans the split to male, 1 to female, 0 is an even split. */
function biasFor(sex: Sex | null) {
  return sex === 'male' ? -1 : sex === 'female' ? 1 : 0;
}

/** `lean` is the bias seen from one panel: 1 when it is chosen, -1 when the other side is. */
function flexFor(lean: number) {
  'worklet';
  return interpolate(lean, [-1, 0, 1], [0.72, 1, 1.55]);
}

function scrimFor(lean: number) {
  'worklet';
  return interpolate(lean, [-1, 0, 1], [0.6, 0.22, 0.06], Extrapolation.CLAMP);
}

export default function SexScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { db, account, profile, refresh } = useApp();
  const [sex, setSex] = useState<Sex | null>(profile?.sex ?? null);
  const [headerHeight, setHeaderHeight] = useState(insets.top + 116);
  const [footerHeight, setFooterHeight] = useState(Math.max(insets.bottom, 16) + 56);
  const bias = useSharedValue(biasFor(sex));
  const arrive = useSharedValue(reduceMotion ? 1 : 0);
  const story = { ...storyOf(profile, account), sex };
  const { chapter, step } = intake.position('sex');
  const card = useChapterCard(intake.chapters, chapter, !profile?.onboardingComplete);

  useEffect(() => {
    bias.value = withSpring(biasFor(sex), SPRING);
  }, [sex, bias]);

  // The two leads slide in from opposite edges and meet at the seam.
  useEffect(() => {
    if (reduceMotion) return;
    arrive.value = withDelay(80, withTiming(1, { duration: 1100, easing: Easing.linear }));
  }, [reduceMotion, arrive]);

  const maleStyle = useAnimatedStyle(() => {
    const t = settleCurve(arrive.value);
    return { flex: flexFor(-bias.value), opacity: Math.min(1, t * 1.6), transform: [{ translateX: (t - 1) * 90 }] };
  });
  const femaleStyle = useAnimatedStyle(() => {
    const t = settleCurve((arrive.value - 0.08) / 0.92);
    return { flex: flexFor(bias.value), opacity: Math.min(1, t * 1.6), transform: [{ translateX: (1 - t) * 90 }] };
  });
  const maleScrim = useAnimatedStyle(() => ({ opacity: scrimFor(-bias.value) }));
  const femaleScrim = useAnimatedStyle(() => ({ opacity: scrimFor(bias.value) }));
  const seamStyle = useAnimatedStyle(() => {
    const male = flexFor(-bias.value);
    const female = flexFor(bias.value);
    return {
      left: `${(male / (male + female)) * 100}%`,
      opacity: interpolate(Math.abs(bias.value), [0, 1], [0.35, 1], Extrapolation.CLAMP),
    };
  });

  const zone = { top: headerHeight + CHROME_GAP, bottom: footerHeight + CHROME_GAP };

  async function next() {
    if (!db || !account || !sex) return;
    await saveProfile(db, { ...(profile ?? emptyProfile(account.id)), sex });
    await refresh();
    if (profile?.onboardingComplete) {
      router.back();
      return;
    }
    router.push('/(onboarding)/conditions');
  }

  return (
    <View style={styles.fill}>
      <View style={styles.split}>
        {PANELS.map((panel) => {
          const isMale = panel.id === 'male';
          const selected = sex === panel.id;
          const dimmed = sex !== null && !selected;
          return (
            <Animated.View key={panel.id} style={[isMale ? maleStyle : femaleStyle, styles.column]}>
              <PressScale
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={panel.label}
                onPress={() => setSex(panel.id)}
                scaleTo={0.99}
                style={styles.hit}
              >
                <LivingPhoto source={panel.source} style={StyleSheet.absoluteFill} intensity={selected ? 1.1 : 0.5}>
                  <Animated.View style={[styles.scrim, isMale ? maleScrim : femaleScrim]} />
                  {SEAM_SHADE.map((width) => (
                    <View key={width} style={[styles.shade, { width }, isMale ? { right: 0 } : { left: 0 }]} />
                  ))}
                  <View style={[styles.labelZone, { paddingTop: zone.top, paddingBottom: zone.bottom }]}>
                    <View style={[styles.tag, { opacity: dimmed ? 0.4 : 1 }]}>
                      <Text
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.15}
                        style={[styles.vertLabel, { color: selected ? theme.primary : '#FFFFFF' }]}
                      >
                        {panel.label.toUpperCase()}
                      </Text>
                      <View
                        style={[
                          styles.check,
                          {
                            backgroundColor: selected ? theme.primary : 'transparent',
                            borderColor: selected ? theme.primary : 'rgba(255,255,255,0.5)',
                          },
                        ]}
                      >
                        {selected ? (
                          <View style={styles.upright}>
                            <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
                              <Path d="M5 13l4 4L19 7" stroke={theme.onPrimary} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                            </Svg>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  </View>
                </LivingPhoto>
              </PressScale>
            </Animated.View>
          );
        })}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.seam,
            { top: zone.top, bottom: zone.bottom, backgroundColor: theme.primary, boxShadow: `0 0 10px ${theme.primary}` },
            seamStyle,
          ]}
        />
      </View>

      <Svg pointerEvents="none" width="100%" height={zone.top + 60} style={styles.headScrim}>
        <Defs>
          <LinearGradient id="sexHead" x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor="#000000" stopOpacity={0.78} />
            <Stop offset={0.62} stopColor="#000000" stopOpacity={0.42} />
            <Stop offset={1} stopColor="#000000" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#sexHead)" />
      </Svg>

      <Animated.View
        entering={FadeIn.duration(500)}
        onLayout={(event) => setHeaderHeight(Math.round(event.nativeEvent.layout.height))}
        style={[styles.overlayTop, { paddingTop: insets.top + 8 }]}
        pointerEvents="box-none"
      >
        <View style={styles.topRow}>
          <View style={[styles.mark, { backgroundColor: theme.primary }]}>
            <Text style={[styles.markText, { color: theme.onPrimary }]}>+</Text>
          </View>
          <View style={styles.railSlot}>
            <ChapterRail chapters={intake.chapters} active={chapter} step={step} />
          </View>
        </View>
        <View style={styles.copy}>
          <MirrorCopy copy={intake.copy('sex', story)} />
        </View>
      </Animated.View>

      <Animated.View
        entering={FadeInUp.delay(180).springify()}
        onLayout={(event) => setFooterHeight(Math.round(event.nativeEvent.layout.height))}
        style={[styles.overlayBottom, { paddingBottom: Math.max(insets.bottom, 16) }]}
      >
        <StageCTA id="sex" {...intake.cta('sex', story)} onPress={next} disabled={!sex} />
      </Animated.View>
      {card ? <ChapterCard key={card.key} number={card.number} label={card.label} total={intake.chapters.length} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  split: { flex: 1, flexDirection: 'row' },
  column: { minWidth: 0, overflow: 'hidden' },
  hit: { flex: 1 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  shade: { position: 'absolute', top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.045)' },
  seam: { position: 'absolute', width: 2, marginLeft: -1, borderRadius: 1 },
  labelZone: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tag: {
    width: 360,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-90deg' }],
  },
  vertLabel: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: 12,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upright: { transform: [{ rotate: '90deg' }] },
  headScrim: { position: 'absolute', left: 0, right: 0, top: 0 },
  overlayTop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingHorizontal: 20,
  },
  topRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 20, lineHeight: 22, fontWeight: '800' },
  railSlot: { flex: 1, alignItems: 'center', paddingRight: 44 },
  copy: { marginTop: 14 },
  overlayBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
  },
});
