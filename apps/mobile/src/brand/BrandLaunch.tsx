import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { FlexBrandLoader } from './FlexBrandLoader';
import { FLEX_IDENTITY } from './identity';

/** One reveal attempt per JS session — Strict Mode remounts must not replay it. */
let sessionRevealHandled = false;

type BrandLaunchValue = {
  /** True while the one-shot launch reveal covers the screen. Boot should not pulse under it. */
  revealing: boolean;
};

const BrandLaunchContext = createContext<BrandLaunchValue>({ revealing: false });

export function useBrandLaunch() {
  return useContext(BrandLaunchContext);
}

/**
 * Plays `logo-reveal` once after the system splash, without holding navigation.
 * Pulse stays on BootScreen only while real work is pending.
 */
export function BrandLaunchProvider({ children }: { children: ReactNode }) {
  const [revealing, setRevealing] = useState(false);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (Platform.OS === 'web' || sessionRevealHandled) return;
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (!active || sessionRevealHandled) return;
        if (reduce) {
          sessionRevealHandled = true;
          return;
        }
        sessionRevealHandled = true;
        setRevealing(true);
      })
      .catch(() => {
        sessionRevealHandled = true;
      });
    return () => {
      active = false;
    };
  }, []);

  const dismiss = () => {
    opacity.value = withTiming(0, { duration: 220 }, (finished) => {
      if (finished) runOnJS(setRevealing)(false);
    });
  };

  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const value = useMemo(() => ({ revealing }), [revealing]);

  return (
    <BrandLaunchContext.Provider value={value}>
      {children}
      {revealing ? (
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, styles.overlay, fade]}
        >
          <View style={styles.center}>
            <FlexBrandLoader loading mode="reveal" size={128} onFinish={dismiss} />
          </View>
        </Animated.View>
      ) : null}
    </BrandLaunchContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    zIndex: 1000,
    elevation: 1000,
    backgroundColor: FLEX_IDENTITY.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { alignItems: 'center', justifyContent: 'center' },
});
