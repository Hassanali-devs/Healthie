import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Backdrop,
  FinePrint,
  MirrorCopy,
  StageCTA,
  StageLink,
  leaveStage,
  useStageMetrics,
} from '@/src/ui/cinematic';
import { Icon } from '@/src/ui/kit';
import { PressScale, settleCurve } from '@/src/ui/motion';

const COPY = {
  key: 'meal-snap',
  eyebrow: 'Meal snap',
  title: 'Photograph your *plate*',
  subtitle: 'Photograph a plate, confirm, then it lands in your diary.',
} as const;

/** Plays 0 → 1 once after `delay`; Reduce Motion lands immediately. */
function useCue(delay: number, duration = 640) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    progress.value = withDelay(delay, withTiming(1, { duration, easing: Easing.linear }));
  }, [delay, duration, reduceMotion, progress]);
  return progress;
}

/** Meal Snap — cinematic capture gate. Review runs vision (or catalog fallback) before confirm. */
export default function MealScan() {
  const insets = useSafeAreaInsets();
  const { width, dual, gutter, column } = useStageMetrics();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const chrome = useCue(60, 520);
  const rise = useCue(280, 700);
  const chromeStyle = useAnimatedStyle(() => ({ opacity: chrome.value }));
  const footerStyle = useAnimatedStyle(() => {
    const t = settleCurve(rise.value);
    return { opacity: t, transform: [{ translateY: (1 - t) * 22 }] };
  });

  const lead = dual ? width * 0.5 : 0;

  async function pick(fromCamera: boolean) {
    if (busy) return;
    setBusy(true);
    try {
      if (fromCamera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) return;
        const shot = await ImagePicker.launchCameraAsync({
          quality: 0.72,
          allowsEditing: true,
          aspect: [3, 4],
        });
        if (shot.canceled || !shot.assets[0]?.uri) return;
        setPreview(shot.assets[0].uri);
        router.push({ pathname: '/nutrition/scan/review', params: { uri: shot.assets[0].uri, source: 'camera' } });
      } else {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) return;
        const shot = await ImagePicker.launchImageLibraryAsync({
          quality: 0.72,
          allowsEditing: true,
          aspect: [3, 4],
        });
        if (shot.canceled || !shot.assets[0]?.uri) return;
        setPreview(shot.assets[0].uri);
        router.push({ pathname: '/nutrition/scan/review', params: { uri: shot.assets[0].uri, source: 'library' } });
      }
    } finally {
      setBusy(false);
    }
  }

  function useSample() {
    router.push({ pathname: '/nutrition/scan/review', params: { uri: 'sample', source: 'sample' } });
  }

  return (
    <View style={styles.root}>
      {preview ? (
        <Image source={{ uri: preview }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
      ) : (
        <Backdrop photo="meal_scan" />
      )}

      <Animated.View style={[{ paddingTop: insets.top + 6, paddingHorizontal: gutter }, chromeStyle]}>
        <View style={styles.topBar}>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={leaveStage}
            hitSlop={8}
            style={styles.back}
          >
            <Icon name="back" color="#FFFFFF" />
          </PressScale>
        </View>
      </Animated.View>

      <View style={[styles.body, { paddingLeft: gutter + lead, paddingRight: gutter }]}>
        <View style={{ width: '100%', maxWidth: column }}>
          <MirrorCopy copy={COPY} />
          <FinePrint title="On device first">
            Photos stay private until you allow analysis. Nothing enters your diary until you confirm.
          </FinePrint>
        </View>
      </View>

      <Animated.View
        style={[
          {
            paddingLeft: gutter + lead,
            paddingRight: gutter,
            paddingTop: 10,
            paddingBottom: Math.max(insets.bottom, 16),
          },
          footerStyle,
        ]}
      >
        <View style={[{ width: '100%', maxWidth: column }, styles.footer]}>
          <StageCTA id="camera" label="Open camera" onPress={() => pick(true)} disabled={busy} />
          <View style={styles.row}>
            <PressScale
              accessibilityRole="button"
              disabled={busy}
              onPress={() => pick(false)}
              style={[styles.ghost, { flex: 1, opacity: busy ? 0.5 : 1 }]}
            >
              <Text style={styles.ghostText}>Photo library</Text>
            </PressScale>
            <PressScale accessibilityRole="button" onPress={useSample} style={[styles.ghost, { flex: 1 }]}>
              <Text style={styles.ghostText}>Try a sample</Text>
            </PressScale>
          </View>
          <StageLink label="Search foods manually" onPress={() => router.push('/nutrition/search')} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  topBar: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  body: { flex: 1, justifyContent: 'flex-end', paddingTop: 18, paddingBottom: 6 },
  footer: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  ghost: {
    minHeight: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  ghostText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15, letterSpacing: -0.1 },
});
