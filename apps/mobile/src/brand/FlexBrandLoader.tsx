import { useEffect, useRef, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Image, Platform, View } from 'react-native';
import { brandAnimations, brandLogos } from './assets';

type Props = {
  loading?: boolean;
  /** Prefer pulse while awaiting real work; reveal is one-shot launch only. */
  mode?: 'pulse' | 'reveal' | 'static';
  size?: number;
  /** Fired when a one-shot reveal ends (or immediately when motion is unavailable). */
  onFinish?: () => void;
};

type LottieProps = {
  source: unknown;
  autoPlay?: boolean;
  loop?: boolean;
  style?: object;
  onAnimationFinish?: (isCancelled: boolean) => void;
};

/**
 * In-app brand loader. Respects Reduce Motion (static monogram).
 * Web uses the static mark — lottie-react-native's web peer is optional.
 */
export function FlexBrandLoader({ loading = true, mode = 'pulse', size = 112, onFinish }: Props) {
  const [reduce, setReduce] = useState(true);
  const [LottieView, setLottieView] = useState<ComponentType<LottieProps> | null>(null);
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onFinish?.();
  };

  useEffect(() => {
    finished.current = false;
  }, [mode, loading]);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (active) setReduce(v);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    import('lottie-react-native')
      .then((mod) => {
        if (active) setLottieView(() => mod.default as ComponentType<LottieProps>);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const useMotion = Platform.OS !== 'web' && !reduce && mode !== 'static' && LottieView;
  const needsImmediateFinish = Boolean(loading && mode === 'reveal' && onFinish && !useMotion);

  useEffect(() => {
    if (!needsImmediateFinish) return;
    const timer = setTimeout(finish, 0);
    return () => clearTimeout(timer);
    // finish is stable per render via ref; only re-run when motion availability changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsImmediateFinish]);

  if (!loading) return null;

  const mark = Math.round(size * 0.7);
  const source = mode === 'reveal' ? brandAnimations.logoReveal : brandAnimations.logoPulse;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading FLEX"
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      {useMotion && LottieView ? (
        <LottieView
          source={source}
          autoPlay
          loop={mode === 'pulse'}
          style={{ width: size, height: size }}
          onAnimationFinish={mode === 'reveal' ? () => finish() : undefined}
        />
      ) : (
        <Image source={brandLogos.monogramLime} style={{ width: mark, height: mark }} resizeMode="contain" />
      )}
    </View>
  );
}

export default FlexBrandLoader;
