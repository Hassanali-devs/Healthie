import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { cine } from '@/src/run/components/Cinematic';

const BEAT_MS = 1100;

/** Three dots that take turns, while the coach is writing. */
export function TypingDots() {
  const still = useReducedMotion();
  const beat = useSharedValue(0);
  useEffect(() => {
    if (!still) beat.set(withRepeat(withTiming(1, { duration: BEAT_MS, easing: Easing.linear }), -1));
  }, [beat, still]);
  return (
    <View accessible accessibilityLabel="Your coach is typing" style={styles.dots}>
      {[0, 1, 2].map((index) => (
        <Dot key={index} beat={beat} turn={index * 0.16} />
      ))}
    </View>
  );
}

function Dot({ beat, turn }: { beat: SharedValue<number>; turn: number }) {
  const style = useAnimatedStyle(() => {
    const at = (beat.get() - turn + 1) % 1;
    const lift = interpolate(at, [0, 0.2, 0.4, 1], [0, 1, 0, 0]);
    return { opacity: 0.4 + 0.6 * lift, transform: [{ translateY: -3 * lift }] };
  });
  return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 22 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: cine.ink },
});
