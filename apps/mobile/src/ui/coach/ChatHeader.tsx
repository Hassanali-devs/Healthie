import { useEffect } from 'react';
import { Image, StyleSheet, Text } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cine, Fade } from '@/src/run/components/Cinematic';
import { Icon } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { photos } from '@/src/ui/photos';
import { ResponsiveShell, useResponsive } from '@/src/ui/responsive';

const BLACK = '#000000';
const TALL = 122;
const SLIM = 58;
const PHOTO = { width: 420, height: 236 };
/** The middle of the coach's face, from the left of the photo. */
const FACE_X = PHOTO.width * 0.516;

/** Who they're talking to: the coach's photo melting into the chat, a name, and what the coach is doing right now. */
export function ChatHeader({
  status,
  slim,
  onBack,
  onOpen,
}: {
  status: string;
  /** Makes room for the keyboard. */
  slim: boolean;
  onBack: (() => void) | null;
  onOpen: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, contentMax, isPhone } = useResponsive();
  const shell = isPhone ? width : Math.min(width, contentMax);
  const open = useSharedValue(slim ? 0 : 1);

  useEffect(() => {
    open.set(withTiming(slim ? 0 : 1, { duration: 220 }));
  }, [open, slim]);

  const box = useAnimatedStyle(() => ({ height: insets.top + interpolate(open.get(), [0, 1], [SLIM, TALL]) }), [insets.top]);
  const picture = useAnimatedStyle(() => ({ opacity: open.get() }));
  const name = useAnimatedStyle(() => ({ transform: [{ translateX: onBack ? interpolate(open.get(), [0, 1], [52, 0]) : 0 }] }), [onBack]);

  return (
    <Animated.View style={[styles.header, box]}>
      <ResponsiveShell style={styles.fill}>
        <Animated.View pointerEvents="none" style={[styles.photo, { left: shell - 96 - FACE_X, top: Math.max(0, insets.top - 10) }, picture]}>
          <Image source={photos.coach_hd} resizeMode="cover" accessibilityIgnoresInvertColors style={PHOTO} />
          <Fade id="coachSide" direction="horizontal" stops={[[0, BLACK, 1], [0.16, BLACK, 0.94], [0.36, BLACK, 0.4], [0.46, BLACK, 0], [0.8, BLACK, 0], [1, BLACK, isPhone ? 0 : 1]]} />
          <Fade id="coachTop" stops={[[0, BLACK, 1], [0.07, BLACK, 0.2], [0.14, BLACK, 0]]} />
        </Animated.View>
        <Fade id="coachFloor" stops={[[0, BLACK, 0], [0.62, BLACK, 0], [1, BLACK, 1]]} />
        {onBack ? (
          <PressScale accessibilityRole="button" accessibilityLabel="Go back" hitSlop={6} onPress={onBack} style={[styles.back, { top: insets.top + 7 }]}>
            <Icon name="back" color={cine.ink} />
          </PressScale>
        ) : null}
        <Animated.View style={[styles.copy, name]}>
          <PressScale accessibilityRole="button" accessibilityLabel={`Flex Coach. ${status}`} accessibilityHint="Opens what your coach remembers" onPress={onOpen}>
            <Text style={styles.name}>
              Flex Coach<Text style={styles.more}> ›</Text>
            </Text>
            <Text numberOfLines={1} style={styles.status}>{status}</Text>
          </PressScale>
        </Animated.View>
      </ResponsiveShell>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: { overflow: 'hidden', backgroundColor: BLACK },
  fill: { flex: 1 },
  photo: { position: 'absolute', ...PHOTO },
  back: {
    position: 'absolute',
    left: 16,
    zIndex: 2,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(38,38,38,0.72)',
  },
  copy: { marginTop: 'auto', alignSelf: 'flex-start', maxWidth: 240, paddingBottom: 8 },
  name: { color: cine.ink, fontSize: 25, lineHeight: 30, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.8, paddingRight: 4 },
  more: { color: cine.lime, fontWeight: '700', fontStyle: 'normal' },
  status: { color: cine.soft, fontSize: 14, lineHeight: 19, fontWeight: '600' },
});
