import { motion } from '@flex/design-tokens';
import { type ReactNode, useEffect } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeInRight,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { sense, type SenseEvent } from '../sense';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Fast start, long settle — the house curve for anything that arrives on screen. */
export const settleIn = Easing.bezier(0.16, 1, 0.3, 1);

/** `settleIn`'s shape as a plain worklet, for progress maths inside animated styles. */
export function settleCurve(t: number) {
  'worklet';
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - clamped, 4);
}

export const enterUp = (index = 0, base = 0) =>
  FadeInDown.delay(base + Math.min(index, 8) * 55)
    .springify()
    .damping(motion.spring.damping)
    .stiffness(motion.spring.stiffness)
    .mass(motion.spring.mass);

export const enterRight = (index = 0) =>
  FadeInRight.delay(Math.min(index, 8) * 45)
    .springify()
    .damping(motion.softSpring.damping)
    .stiffness(motion.softSpring.stiffness);

export const exitFade = FadeOut.duration(motion.duration.fast);

export function StaggerItem({
  index = 0,
  delay = 0,
  children,
  style,
}: {
  index?: number;
  /** Holds the whole stagger back, e.g. until a headline has landed. */
  delay?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Animated.View entering={enterUp(index, delay)} style={[{ alignSelf: 'stretch' }, style]}>
      {children}
    </Animated.View>
  );
}

export function FadeMount({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={enterUp(0)} exiting={exitFade} style={style}>
      {children}
    </Animated.View>
  );
}

/** Reanimated shared values are mutable by design; keep writes out of the component body for the immutability rule. */
function springShared(value: SharedValue<number>, to: number, config: Parameters<typeof withSpring>[1]) {
  value.value = withSpring(to, config);
}

export function PressScale({
  children,
  style,
  scaleTo = 0.96,
  sense: senseEvent = 'tap',
  onPress,
  ...props
}: PressableProps & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /**
   * Kept for call-site compatibility. iOS pixelates text while scale ≠ 1, so press
   * feedback uses opacity + a 1px settle instead of transforming the whole tree.
   */
  scaleTo?: number;
  /** Semantic feedback; pass `none` when a parent already fires Sense. */
  sense?: SenseEvent | 'none';
}) {
  const pressed = useSharedValue(0);
  // Map historical scaleTo (e.g. 0.96) into a soft opacity dip — deeper shrink → stronger dim.
  const dim = Math.min(0.18, Math.max(0.06, (1 - scaleTo) * 2.2));
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - pressed.value * dim,
    transform: [{ translateY: pressed.value }],
  }));

  function handlePress(event: GestureResponderEvent) {
    if (senseEvent !== 'none') void sense.play(senseEvent);
    onPress?.(event);
  }

  return (
    <AnimatedPressable
      {...props}
      onPress={onPress || senseEvent !== 'none' ? handlePress : undefined}
      onPressIn={(e) => {
        springShared(pressed, 1, motion.snappy);
        props.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        springShared(pressed, 0, motion.spring);
        props.onPressOut?.(e);
      }}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

export function useProgress(value: number, delay = 0): SharedValue<number> {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(Math.max(0, Math.min(1, value)), {
        duration: motion.duration.slow,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [value, delay, progress]);
  return progress;
}

export function useBarHeight(target: number, max = 1, delay = 0): SharedValue<number> {
  const height = useSharedValue(0);
  useEffect(() => {
    const floor = target > 0 ? 0.14 : 0.05;
    const ratio = max > 0 ? Math.max(floor, Math.min(1, target / max)) : floor;
    height.value = withDelay(delay, withSpring(ratio, motion.softSpring));
  }, [target, max, delay, height]);
  return height;
}

export function AnimatedBar({
  value,
  max,
  delay = 0,
  active,
  height = 120,
  width = 28,
  activeColor,
  inactiveColor,
}: {
  value: number;
  max: number;
  delay?: number;
  active?: boolean;
  height?: number;
  width?: number;
  activeColor: string;
  inactiveColor: string;
}) {
  const ratio = useBarHeight(value, max, delay);
  const activeProgress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    activeProgress.value = withSpring(active ? 1 : 0, motion.softSpring);
  }, [active, activeProgress]);

  const style = useAnimatedStyle(() => {
    const emphasis = activeProgress.value;
    return {
      height: interpolate(ratio.value, [0, 1], [6, height]),
      opacity: interpolate(emphasis, [0, 1], [0.72, 1]),
      transform: [{ scaleX: interpolate(emphasis, [0, 1], [0.9, 1]) }],
    };
  });

  return (
    <Animated.View
      style={[
        {
          width,
          borderRadius: width / 2,
          overflow: 'hidden',
          justifyContent: 'flex-end',
          backgroundColor: active ? activeColor : inactiveColor,
        },
        style,
      ]}
    />
  );
}


/** The moving part of a progress track: it fills on arrival and glides when the value changes. */
export function ProgressFill({ ratio, color, height }: { ratio: number; color: string; height: number }) {
  const progress = useProgress(Math.max(0, Math.min(1, ratio)), 120);
  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: color }, fill]} />;
}
