import { useCallback, useState, type ReactNode } from 'react';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeInLeft, FadeInRight, Keyframe } from 'react-native-reanimated';

export type BeatDirection = 1 | -1;

const settleIn = Easing.bezier(0.16, 1, 0.3, 1);

function enterFrom(direction: BeatDirection) {
  return new Keyframe({
    0: { opacity: 0, transform: [{ translateX: 46 * direction }, { scale: 0.97 }] },
    100: { opacity: 1, transform: [{ translateX: 0 }, { scale: 1 }], easing: settleIn },
  }).duration(560);
}

// Reanimated web pins custom entering keyframes to absolute positions when they finish, so web uses presets.
const web = Platform.OS === 'web';
const ENTER_FORWARD = web ? FadeInRight.duration(420).easing(settleIn) : enterFrom(1);
const ENTER_BACK = web ? FadeInLeft.duration(420).easing(settleIn) : enterFrom(-1);

/** Exit recedes into depth instead of sliding, so it reads right whichever way the story moves. */
const RECEDE = new Keyframe({
  0: { opacity: 1, transform: [{ scale: 1 }] },
  100: { opacity: 0, transform: [{ scale: 0.92 }], easing: Easing.in(Easing.quad) },
}).duration(200);

/** One question at a time: ordered beats inside a single route, with the travel direction for transitions. */
export function useBeats<T extends string>(beats: readonly T[]) {
  const [state, setState] = useState<{ index: number; direction: BeatDirection }>({ index: 0, direction: 1 });
  const last = Math.max(0, beats.length - 1);
  const index = Math.min(state.index, last);

  const next = useCallback(() => setState((current) => ({ index: Math.min(current.index + 1, last), direction: 1 })), [last]);
  const back = useCallback(() => setState((current) => ({ index: Math.max(current.index - 1, 0), direction: -1 })), []);
  const goTo = useCallback(
    (target: T) =>
      setState((current) => {
        const found = beats.indexOf(target);
        return found < 0 ? current : { index: found, direction: found >= current.index ? 1 : -1 };
      }),
    [beats],
  );

  return {
    beat: beats[index] as T,
    index,
    count: beats.length,
    direction: state.direction,
    atStart: index === 0,
    atEnd: index === last,
    next,
    back,
    goTo,
  };
}

export function Beat({ id, direction, children, style }: { id: string; direction: BeatDirection; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View key={id} entering={direction === 1 ? ENTER_FORWARD : ENTER_BACK} exiting={RECEDE} style={style}>
      {children}
    </Animated.View>
  );
}
