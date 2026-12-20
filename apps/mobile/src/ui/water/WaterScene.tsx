import { Image, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { StageFrame } from '@/src/ui/cinematic';
import { photos } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';
import { WaterBack, WaterFront, useBottleFloat, type WaterTank } from './WaterTank';

/** The bottle still is 368 × 972. */
const BOTTLE_RATIO = 368 / 972;
const FIZZ_COUNT = 22;

/** The whole screen as the tank: the bottle floats in the clear space and the water climbs behind the copy. */
export function WaterScene({ tank, frame }: { tank: WaterTank; frame: StageFrame }) {
  const { hero, copy } = frame;
  const float = useBottleFloat(tank);
  const height = Math.round(Math.max(120, Math.min(420, hero.height * 0.88)));
  const width = Math.round(height * BOTTLE_RATIO);
  const centerX = hero.x + hero.width / 2;
  const top = Math.round(hero.y + (hero.height - height) / 2);
  const glow = Math.round(height * 1.7);

  return (
    <Animated.View
      entering={FadeIn.duration(600)}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.scene]}
    >
      <View style={[styles.layer, { left: centerX - glow / 2, top: top + height / 2 - glow / 2 }]}>
        <Svg width={glow} height={glow}>
          <Defs>
            <RadialGradient id="bottleGlow" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
              <Stop offset="0" stopColor="#2F93DD" stopOpacity={0.42} />
              <Stop offset="0.5" stopColor="#2F93DD" stopOpacity={0.15} />
              <Stop offset="1" stopColor="#2F93DD" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width={glow} height={glow} fill="url(#bottleGlow)" />
        </Svg>
      </View>
      <WaterBack tank={tank} />
      <View onLayout={tank.onBottleLayout} style={[styles.layer, { left: Math.round(centerX - width / 2), top, width, height }]}>
        <Animated.View style={float}>
          <Image source={photos.hydration_bottle} style={{ width, height }} resizeMode="contain" accessibilityIgnoresInvertColors />
        </Animated.View>
      </View>
      <WaterFront tank={tank} dropX={centerX + Math.min(hero.width * 0.28, width * 1.1)} />
      <Fizz tank={tank} />
      <Veil tank={tank} x={copy.x} y={copy.y} />
    </Animated.View>
  );
}

/** Keeps the copy readable whatever height the water is at. */
function Veil({ tank, x, y }: { tank: WaterTank; x: number; y: number }) {
  const size = tank.size;
  if (!size) return null;
  const beside = x > 0;
  const left = beside ? x - 220 : 0;
  const top = beside ? 0 : y - 40;
  const width = size.width - left;
  const height = size.height - top;
  const ease = Math.min(1, beside ? 240 / width : 90 / height);
  return (
    <View style={[styles.layer, { left, top }]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="copyVeil" x1="0" y1="0" x2={beside ? '1' : '0'} y2={beside ? '0' : '1'}>
            <Stop offset="0" stopColor="#03101C" stopOpacity={0} />
            <Stop offset={ease} stopColor="#03101C" stopOpacity={0.3} />
            <Stop offset="1" stopColor="#03101C" stopOpacity={0.5} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill="url(#copyVeil)" />
      </Svg>
    </View>
  );
}

/** Lime fizz that races to the surface once, when the day's goal is reached. */
function Fizz({ tank }: { tank: WaterTank }) {
  if (!tank.size) return null;
  return Array.from({ length: FIZZ_COUNT }, (_, index) => <FizzBubble key={index} tank={tank} index={index} width={tank.size!.width} height={tank.size!.height} />);
}

function FizzBubble({ tank, index, width, height }: { tank: WaterTank; index: number; width: number; height: number }) {
  const theme = useTheme();
  const { fizz, surface } = tank;
  // Golden-ratio steps scatter the bubbles evenly without looking like a grid.
  const x = ((index * 0.618 + 0.1) % 1) * width;
  const size = 6 + ((index * 7) % 11);
  const delay = ((index * 5) % FIZZ_COUNT) / FIZZ_COUNT / 2;
  const style = useAnimatedStyle(() => {
    // Each bubble takes half the run; the delays stagger them across the other half.
    const t = Math.min(1, Math.max(0, (fizz.value - delay) * 2));
    return {
      opacity: t <= 0 || t >= 1 ? 0 : Math.min(1, t * 6, (1 - t) * 4) * 0.9,
      transform: [
        { translateX: x + Math.sin(t * Math.PI * 5 + index) * 6 },
        { translateY: height + t * (surface.value - height) },
        { scale: 0.6 + t * 0.5 },
      ],
    };
  }, [x, height, delay, index]);
  return <Animated.View style={[styles.layer, styles.fizz, { width: size, height: size, borderRadius: size / 2, borderColor: theme.primary }, style]} />;
}

const styles = StyleSheet.create({
  scene: { backgroundColor: '#06101A', overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, top: 0 },
  fizz: { borderWidth: 1.5, backgroundColor: 'rgba(199,255,50,0.28)' },
});
