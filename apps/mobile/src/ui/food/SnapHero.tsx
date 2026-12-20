import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { LivingPhoto } from '@/src/ui/media';
import { PressScale, settleIn } from '@/src/ui/motion';
import { SnapGlyph, ViewfinderCorners } from '@/src/ui/SnapMark';
import { LIME } from '@/src/ui/vision/FlexVisionHeader';

const HEIGHT = 236;
const INSET = 20;
const PHOTO_WIDTH = 400;
const PHOTO_HEIGHT = Math.round((PHOTO_WIDTH * 2) / 3);
const BEAM = 54;
const SWEEP_MS = 1900;
const REST_MS = 3400;
const NIGHT = '#040707';

/** `x` and `y`: the point of each photo, from 0 to 1, that sits at the centre of the viewfinder. */
const DISHES = {
  chicken: { source: require('../../../assets/photos/meals/chicken-bowl.jpg'), x: 0.585, y: 0.52 },
  chickpea: { source: require('../../../assets/photos/meals/chickpea-salad.jpg'), x: 0.5, y: 0.52 },
};

/**
 * The way into Snap, built as the Snap mark come to life: the same viewfinder corners close in on a
 * dish where the mark holds the F, then a lime beam reads the plate.
 */
export function SnapHero({ meatFree, onPress }: { meatFree: boolean; onPress: () => void }) {
  const focused = useIsFocused();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const dish = meatFree ? DISHES.chickpea : DISHES.chicken;

  const frame = Math.round(Math.min(156, width * 0.4));
  // The corners are drawn slightly inside their box, so the beam is held to the line they draw.
  const lens = Math.round(frame * 0.89);
  const centreX = width - INSET - frame / 2;
  const centreY = HEIGHT / 2 - 6;
  const photoLeft = centreX - PHOTO_WIDTH * dish.x;
  const titleSize = Math.min(34, width * 0.097);

  const lock = useSharedValue(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion || !focused) {
      lock.value = reduceMotion ? 1 : 0;
      sweep.value = 0;
      return;
    }
    lock.value = withDelay(260, withTiming(1, { duration: 900, easing: settleIn }));
    sweep.value = withDelay(
      1100,
      withRepeat(
        withSequence(
          withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.quad) }),
          withDelay(REST_MS, withTiming(0, { duration: 0 })),
        ),
        -1,
      ),
    );
    return () => {
      cancelAnimation(lock);
      cancelAnimation(sweep);
    };
  }, [focused, reduceMotion, lock, sweep]);

  const corners = useAnimatedStyle(() => ({
    opacity: interpolate(lock.value, [0, 0.4, 1], [0, 1, 1]),
    transform: [{ scale: interpolate(lock.value, [0, 1], [1.26, 1]) }],
  }));
  const beam = useAnimatedStyle(() => ({
    opacity: interpolate(sweep.value, [0, 0.12, 0.85, 1], [0, 1, 1, 0]),
    transform: [{ translateY: interpolate(sweep.value, [0, 1], [-BEAM, lens - BEAM]) }],
  }));

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel="Open Snap. Log a plate, product, or label with the camera"
      sense="commit"
      onPress={onPress}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={styles.card}
    >
      {width > 0 ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <LivingPhoto
            source={dish.source}
            intensity={0.8}
            style={{
              position: 'absolute',
              width: PHOTO_WIDTH,
              height: PHOTO_HEIGHT,
              left: photoLeft,
              top: centreY - PHOTO_HEIGHT * dish.y,
            }}
          />
          <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
            <Defs>
              {/* Starts just inside the photo's left edge, so that edge never shows on a wide card. */}
              <LinearGradient id="snapCopyShade" gradientUnits="userSpaceOnUse" x1={Math.max(0, photoLeft + 14)} y1={0} x2={centreX - frame * 0.2} y2={0}>
                <Stop offset={0} stopColor={NIGHT} stopOpacity={1} />
                <Stop offset={0.45} stopColor={NIGHT} stopOpacity={0.86} />
                <Stop offset={1} stopColor={NIGHT} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width={width} height={HEIGHT} fill="url(#snapCopyShade)" />
          </Svg>

          <View style={{ position: 'absolute', left: centreX - frame / 2, top: centreY - frame / 2, width: frame, height: frame }}>
            <View style={{ position: 'absolute', left: (frame - lens) / 2, top: (frame - lens) / 2, width: lens, height: lens, overflow: 'hidden', borderRadius: frame * 0.16 }}>
              <Animated.View style={[styles.beam, beam]}>
                <Svg width={lens} height={BEAM}>
                  <Defs>
                    <LinearGradient id="snapBeam" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset={0} stopColor={LIME} stopOpacity={0} />
                      <Stop offset={1} stopColor={LIME} stopOpacity={0.3} />
                    </LinearGradient>
                  </Defs>
                  <Rect width={lens} height={BEAM} fill="url(#snapBeam)" />
                  <Rect y={BEAM - 2} width={lens} height={2} fill={LIME} />
                </Svg>
              </Animated.View>
            </View>
            <Animated.View style={[StyleSheet.absoluteFill, corners]}>
              <ViewfinderCorners color={LIME} size={frame} weight={3.5} />
            </Animated.View>
          </View>
        </View>
      ) : null}

      <View style={[styles.copy, { width: Math.max(0, width - frame - INSET * 2 - 10) }]}>
        <View>
          <Text maxFontSizeMultiplier={1.15} style={[styles.title, { fontSize: titleSize, lineHeight: titleSize * 1.06 }]}>
            {'Log\nanything'}
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={styles.body}>
            Plate, product, or label.
          </Text>
        </View>
        <View style={styles.cta}>
          <SnapGlyph color="#0A0A0A" size={26} />
          <Text maxFontSizeMultiplier={1.15} numberOfLines={1} style={styles.ctaText}>
            Open Snap
          </Text>
        </View>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {
    height: HEIGHT,
    width: '100%',
    borderRadius: 32,
    overflow: 'hidden',
    marginBottom: 14,
    backgroundColor: NIGHT,
  },
  copy: { flex: 1, marginLeft: INSET, paddingVertical: INSET, justifyContent: 'space-between' },
  title: { color: '#FFFFFF', fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.2 },
  body: { color: 'rgba(255,255,255,0.74)', fontSize: 13.5, lineHeight: 19, marginTop: 8 },
  cta: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingLeft: 12,
    paddingRight: 18,
    borderRadius: 999,
    backgroundColor: LIME,
  },
  ctaText: { color: '#0A0A0A', fontWeight: '800', fontSize: 14.5 },
  beam: { position: 'absolute', top: 0, left: 0, right: 0, height: BEAM },
});
