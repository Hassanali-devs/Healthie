import { router } from 'expo-router';
import { useEffect } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { AchievementBadge } from '../brand';
import type { UnlockResult } from './types';
import { Button } from '../ui/kit';
import { PressScale } from '../ui/motion';
import { useTheme } from '../ui/theme';
import { playSense } from '../sense/play';

type Props = {
  unlocks: UnlockResult[];
  visible: boolean;
  onDismiss: () => void;
};

const RING = 132;

export function UnlockCelebration({ unlocks, visible, onDismiss }: Props) {
  const theme = useTheme();
  const reduce = useReducedMotion();
  const first = unlocks[0];

  useEffect(() => {
    if (visible && first) void playSense('success');
  }, [visible, first]);

  if (!first) return null;

  return (
    <Modal visible={visible} transparent animationType={reduce ? 'none' : 'fade'} onRequestClose={onDismiss}>
      <View style={styles.scrim}>
        <View
          style={[styles.card, { backgroundColor: theme.card }]}
          accessibilityViewIsModal
          accessibilityLabel={`Achievement unlocked: ${first.title}`}
        >
          <Text style={[styles.kicker, { color: theme.primary }]}>UNLOCKED</Text>
          <Medal key={first.id} unlock={first} still={reduce} color={theme.primary} />
          <Text style={[styles.title, { color: theme.ink }]}>{first.title}</Text>
          {unlocks.length > 1 ? (
            <Text style={{ color: theme.muted, textAlign: 'center' }}>
              +{unlocks.length - 1} more {unlocks.length === 2 ? 'badge' : 'badges'}
            </Text>
          ) : null}
          <View style={{ width: '100%', marginTop: 8 }}>
            <Button label="Nice" onPress={onDismiss} />
            <PressScale
              accessibilityRole="button"
              onPress={() => {
                onDismiss();
                router.push(unlocks.length > 1 ? '/achievements' : `/achievements/${first.id}`);
              }}
              style={styles.link}
            >
              <Text style={{ color: theme.primary, fontWeight: '700' }}>{unlocks.length > 1 ? 'See all badges' : 'See badge'}</Text>
            </PressScale>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** The badge drops in and settles, and two rings of light leave it. */
function Medal({ unlock, still, color }: { unlock: UnlockResult; still: boolean; color: string }) {
  const drop = useSharedValue(still ? 1 : 0);
  const near = useSharedValue(0);
  const far = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    const burst = { duration: 1100, easing: Easing.out(Easing.cubic) };
    drop.value = withDelay(140, withSpring(1, { damping: 9, stiffness: 130, mass: 0.9 }));
    near.value = withDelay(320, withSequence(withTiming(1, burst), withDelay(120, withTiming(0, { duration: 0 })), withTiming(1, burst)));
    far.value = withDelay(520, withTiming(1, { ...burst, duration: 1400 }));
  }, [still, drop, near, far]);

  const badge = useAnimatedStyle(() => ({
    opacity: Math.min(1, drop.value * 2),
    transform: [{ scale: 0.4 + drop.value * 0.6 }, { rotate: `${(1 - drop.value) * -24}deg` }],
  }));
  const nearRing = useAnimatedStyle(() => ({ opacity: near.value === 0 ? 0 : (1 - near.value) * 0.7, transform: [{ scale: 0.7 + near.value * 0.8 }] }));
  const farRing = useAnimatedStyle(() => ({ opacity: far.value === 0 ? 0 : (1 - far.value) * 0.4, transform: [{ scale: 0.7 + far.value * 1.3 }] }));

  return (
    <View style={styles.medal}>
      <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: color }, farRing]} />
      <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: color }, nearRing]} />
      <Animated.View style={badge}>
        <AchievementBadge id={unlock.id} unlocked size="unlock" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, borderRadius: 28, padding: 24, alignItems: 'center', gap: 12, overflow: 'hidden' },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 1.2 },
  title: { fontSize: 24, fontWeight: '900', fontStyle: 'italic', textAlign: 'center' },
  medal: { alignItems: 'center', justifyContent: 'center', marginVertical: 8 },
  ring: { position: 'absolute', width: RING, height: RING, borderRadius: RING / 2, borderWidth: 2 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
