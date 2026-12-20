import { type ReactNode, useEffect } from 'react';
import { type ImageSourcePropType, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressScale } from '@/src/ui/motion';
import { breakpoints, ResponsiveShell } from '@/src/ui/responsive';
import { CinematicPhoto, cine, Fade } from './Cinematic';
import { RunMark } from './RunMark';

const BLACK = '#000000';

/** A run or food screen: edge-to-edge photo with the title on it, the details below, and an optional fixed action. */
export function RunHeroPage({
  id,
  photo,
  aspect,
  focusY,
  tall = false,
  eyebrow,
  title,
  subtitle,
  titleLines = 1,
  right,
  onBack,
  footer,
  children,
}: {
  id: string;
  photo: ImageSourcePropType;
  /** Photo width / height. */
  aspect: number;
  focusY: number;
  tall?: boolean;
  eyebrow?: string;
  title: string;
  subtitle: string;
  titleLines?: 1 | 2;
  /** Sits across from the back button. */
  right?: ReactNode;
  onBack: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const heroH = Math.round(tall ? Math.min(Math.max(height * 0.54, 380), 500) : Math.min(Math.max(height * 0.38, 280), 360));
  // A portrait photo stretched across a wide window would lose the runner, so there it keeps to the right.
  const photoW = width < breakpoints.tablet ? width : Math.min(width, Math.round(heroH * (tall ? 1.25 : 2)));
  const inset = photoW < width;
  // Browsers ignore adjustsFontSizeToFit and cut long names off, so a one-line title is sized from its length.
  const fitted = Math.max(31, Math.min(52, Math.floor((width - 46) / (title.length * 0.48))));

  // A slow camera push-in that settles; it never loops, so the page is still while it is read.
  const reduceMotion = useReducedMotion();
  const push = useSharedValue(1);
  useEffect(() => {
    if (!reduceMotion) push.set(withTiming(1.08, { duration: 9000, easing: Easing.out(Easing.quad) }));
  }, [push, reduceMotion]);
  const pushStyle = useAnimatedStyle(() => ({ transform: [{ scale: push.get() }] }));

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={{ paddingBottom: footer ? 24 : insets.bottom + 28 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ height: heroH }}>
          <View style={[styles.photo, { width: photoW }]}>
            <Animated.View style={[styles.camera, pushStyle]}>
              <CinematicPhoto source={photo} width={photoW} height={heroH} aspect={aspect} focusY={focusY} />
            </Animated.View>
            {inset ? <Fade id={`${id}Side`} direction="horizontal" stops={[[0, BLACK, 1], [0.1, BLACK, 0.86], [0.24, BLACK, 0.48], [0.38, BLACK, 0.16], [0.52, BLACK, 0]]} /> : null}
          </View>
          <Fade
            id={`${id}Floor`}
            stops={[
              [0, BLACK, 0.45],
              [0.2, BLACK, 0],
              [0.5, BLACK, 0.08],
              [0.82, BLACK, 0.8],
              [1, BLACK, 1],
            ]}
          />
          <ResponsiveShell style={[styles.heroTop, { paddingTop: insets.top + 8 }]}>
            <PressScale accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={styles.back}>
              <RunMark name="back" tone="white" size={18} />
            </PressScale>
            {right}
          </ResponsiveShell>
          <ResponsiveShell style={styles.heroCopy}>
            {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
            <Text accessibilityRole="header" style={[styles.title, titleLines === 2 ? styles.titleLong : { fontSize: fitted, lineHeight: fitted + 6 }]} numberOfLines={titleLines} adjustsFontSizeToFit minimumFontScale={0.6}>
              {title}
            </Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </ResponsiveShell>
        </View>
        <ResponsiveShell style={styles.body}>{children}</ResponsiveShell>
      </ScrollView>
      {footer ? (
        <View>
          <View pointerEvents="none" style={styles.footerFade}>
            <Fade id={`${id}Foot`} stops={[[0, BLACK, 0], [1, BLACK, 1]]} />
          </View>
          <ResponsiveShell style={{ paddingBottom: Math.max(insets.bottom, 16) }}>{footer}</ResponsiveShell>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BLACK },
  fill: { flex: 1 },
  photo: { position: 'absolute', top: 0, bottom: 0, right: 0, overflow: 'hidden' },
  // Grows from the top, so heads never leave the frame.
  camera: { ...StyleSheet.absoluteFill, transformOrigin: 'top' },
  heroTop: { zIndex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(38,38,38,0.72)',
  },
  heroCopy: { marginTop: 'auto', paddingBottom: 18 },
  eyebrow: { color: cine.lime, fontSize: 15, fontWeight: '800', marginBottom: 2 },
  title: {
    color: cine.ink,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1.8,
    paddingRight: 6,
  },
  titleLong: { fontSize: 42, lineHeight: 50, letterSpacing: -1.4 },
  subtitle: { color: cine.soft, fontSize: 16, lineHeight: 22, fontWeight: '600', marginTop: 4 },
  body: { paddingTop: 4 },
  footerFade: { position: 'absolute', left: 0, right: 0, top: -28, height: 28 },
});
