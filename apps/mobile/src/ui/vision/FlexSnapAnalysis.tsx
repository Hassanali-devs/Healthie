import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressScale } from '@/src/ui/motion';
import { FlexVisionHeader, LIME } from './FlexVisionHeader';

export type SnapPhase = 'uploading' | 'analyzing' | 'food' | 'not-food' | 'error';

type Props = {
  photoUri: string | null;
  phase: SnapPhase;
  title?: string;
  result?: ReactNode;
  onRetake: () => void;
  onConfirm: () => void;
  onRetry: () => void;
  onManual?: () => void;
  onCancel: () => void;
  /** The header arrow. Leaving must never undo a meal that is already logged. */
  onBack?: () => void;
  logged?: boolean;
  canConfirm?: boolean;
  saving?: boolean;
  confirmLabel?: string;
  secondaryLabel?: string;
  errorMessage?: string;
  /** Only pass when the backend emits real phase events — never fabricate. */
  stages?: {
    detect: 'pending' | 'active' | 'done';
    portion: 'pending' | 'active' | 'done';
    nutrition: 'pending' | 'active' | 'done';
  };
};

export function FlexSnapAnalysis({
  photoUri,
  phase,
  title,
  result,
  onRetake,
  onConfirm,
  onRetry,
  onManual,
  onCancel,
  onBack,
  logged = false,
  canConfirm = false,
  saving = false,
  confirmLabel,
  secondaryLabel,
  errorMessage,
  stages,
}: Props) {
  const insets = useSafeAreaInsets();
  const [reduce, setReduce] = useState(false);
  const [scanHeight, setScanHeight] = useState(0);
  const sweep = useSharedValue(0);
  const spin = useSharedValue(0);
  const enter = useSharedValue(1);
  const busy = phase === 'uploading' || phase === 'analyzing';

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (live) setReduce(v);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    cancelAnimation(sweep);
    cancelAnimation(spin);
    if (!busy || reduce) {
      sweep.value = 0.5;
      spin.value = 0;
      return;
    }
    sweep.value = 0;
    sweep.value = withRepeat(
      withTiming(1, { duration: 1850, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    spin.value = withRepeat(withTiming(1, { duration: 2100, easing: Easing.linear }), -1, false);
    return () => {
      cancelAnimation(sweep);
      cancelAnimation(spin);
    };
  }, [busy, reduce, photoUri, sweep, spin]);

  useEffect(() => {
    if (busy || reduce) {
      enter.value = 1;
      return;
    }
    enter.value = 0;
    enter.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) });
  }, [busy, phase, reduce, enter]);

  const beamStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sweep.value * Math.max(0, scanHeight - 54) }],
  }));
  const orbitStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));
  const panelStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * 12 }],
  }));
  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (sweep.value - 0.5) * 90 }],
  }));

  const headline = busy
    ? 'Analyzing photo…'
    : phase === 'food'
      ? logged
        ? 'Logged to your diary'
        : 'Review your meal'
      : phase === 'not-food'
        ? 'No food detected'
        : 'Couldn’t analyze photo';

  const desc = busy
    ? phase === 'uploading'
      ? 'Preparing your captured photo…'
      : 'Identifying food and estimating nutrition…'
    : phase === 'not-food'
      ? 'Nothing was added to your food diary.'
      : phase === 'error'
        ? errorMessage || 'Please retry or log your meal manually.'
        : logged
          ? 'Check the portion. You can still change or undo it.'
          : 'Check portions and estimates before logging.';

  const subtitle = busy
    ? 'Analyzing photo…'
    : phase === 'food'
      ? logged
        ? 'Saved'
        : 'Review and log your meal'
      : 'Review your snap';

  return (
    <View style={styles.root}>
      <FlexVisionHeader
        subtitle={subtitle}
        onBack={busy ? onCancel : (onBack ?? onRetake)}
        tone="solid"
        paddingTop={insets.top}
      />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <View style={[styles.photo, busy ? { aspectRatio: 0.87 } : { aspectRatio: 1.45 }]}>
          {photoUri ? (
            <Image
              source={{ uri: photoUri }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              accessibilityLabel="Captured photograph"
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: '#101010' }]} />
          )}
          {busy ? (
            <View pointerEvents="none" style={StyleSheet.absoluteFill} accessible={false}>
              <View
                style={styles.scanArea}
                onLayout={(e) => setScanHeight(e.nativeEvent.layout.height)}
              >
                <View style={[styles.scanCorner, styles.tl]} />
                <View style={[styles.scanCorner, styles.tr]} />
                <View style={[styles.scanCorner, styles.bl]} />
                <View style={[styles.scanCorner, styles.br]} />
                {scanHeight > 0 && !reduce ? (
                  <Animated.View style={[styles.beamGroup, beamStyle]}>
                    <View style={styles.beam} />
                  </Animated.View>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>

        <Animated.View style={[styles.panel, panelStyle]}>
          {busy ? (
            <View style={styles.statusRow}>
              <View style={styles.orb}>
                {!reduce ? <Animated.View style={[styles.orbit, orbitStyle]} /> : <View style={styles.orbit} />}
                <Image
                  source={require('../../../assets/flex/vision/flex-monogram-trimmed.png')}
                  style={{ width: 42, height: 34 }}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                />
              </View>
              <Text style={styles.micro}>
                {phase === 'uploading' ? 'PREPARING IMAGE' : 'AI IN PROGRESS'}
              </Text>
            </View>
          ) : null}

          <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${headline}. ${desc}`}>
            {phase === 'not-food' || phase === 'error' ? (
              <Text style={styles.eyebrow}>SNAP · REVIEW</Text>
            ) : null}
            <Text style={styles.title}>{headline}</Text>
            <Text style={styles.desc}>{desc}</Text>
          </View>

          {busy && stages ? (
            <View style={{ gap: 12, marginTop: 8 }}>
              {(
                [
                  ['Detecting food', stages.detect],
                  ['Estimating portion', stages.portion],
                  ['Calculating nutrition', stages.nutrition],
                ] as const
              ).map(([label, status]) => (
                <View key={label} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <Text style={{ color: status === 'pending' ? '#A3A3A3' : LIME, fontSize: 18 }}>
                    {status === 'done' ? '✓' : status === 'active' ? '◉' : '○'}
                  </Text>
                  <Text style={{ color: '#FFFFFF', fontSize: 15 }}>{label}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {busy ? (
            <View style={styles.track}>
              <Animated.View style={[styles.trackLight, trackStyle]} />
            </View>
          ) : null}

          {phase === 'food' ? result : null}
          {phase === 'not-food' ? (
            <Text style={styles.note}>Try a well-lit image with the entire meal in frame.</Text>
          ) : null}
        </Animated.View>

        {phase === 'not-food' ? (
          <View style={styles.card}>
            <Text style={styles.coachLabel}>COACH</Text>
            <Text style={styles.insight}>
              Try a clear photo of your meal, product or nutrition label.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {busy ? (
          <PressScale accessibilityRole="button" onPress={onCancel} style={styles.secondary}>
            <Text style={styles.secondaryText}>Cancel analysis</Text>
          </PressScale>
        ) : (
          <>
            <PressScale
              accessibilityRole="button"
              accessibilityState={{ disabled: phase === 'food' && (!canConfirm || saving) }}
              disabled={phase === 'food' && (!canConfirm || saving)}
              sense="commit"
              onPress={phase === 'food' ? onConfirm : phase === 'error' ? onRetry : onRetake}
              style={[styles.cta, phase === 'food' && (!canConfirm || saving) && { opacity: 0.45 }]}
            >
              <Text style={styles.ctaText}>
                {phase === 'food'
                  ? saving
                    ? 'Saving…'
                    : confirmLabel || 'Log meal'
                  : phase === 'error'
                    ? 'Try again'
                    : 'Snap again'}
              </Text>
            </PressScale>
            {phase !== 'not-food' ? (
              <PressScale accessibilityRole="button" onPress={onRetake} style={styles.secondary}>
                <Text style={styles.secondaryText}>{secondaryLabel || 'Retake photo'}</Text>
              </PressScale>
            ) : null}
            {onManual && phase !== 'food' ? (
              <PressScale accessibilityRole="button" onPress={onManual} style={styles.secondary}>
                <Text style={styles.secondaryText}>Log manually</Text>
              </PressScale>
            ) : null}
          </>
        )}
      </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  content: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12, gap: 16 },
  photo: {
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#101010',
  },
  scanArea: {
    position: 'absolute',
    top: 24,
    left: 20,
    right: 20,
    bottom: 24,
    overflow: 'hidden',
  },
  scanCorner: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderColor: LIME,
  },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 12 },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 12 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 12 },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 12 },
  beamGroup: { position: 'absolute', left: 0, right: 0, top: 0, height: 54 },
  beam: {
    position: 'absolute',
    top: 26,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: LIME,
  },
  panel: {
    borderRadius: 26,
    padding: 20,
    backgroundColor: '#1A1A1A',
    gap: 12,
  },
  statusRow: { flexDirection: 'column', alignItems: 'center', gap: 8 },
  orb: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  orbit: {
    ...StyleSheet.absoluteFill,
    borderRadius: 42,
    borderWidth: 3,
    borderColor: '#36451A',
    borderTopColor: LIME,
    borderRightColor: LIME,
  },
  micro: { color: LIME, fontSize: 11, letterSpacing: 1.5, fontWeight: '800' },
  eyebrow: {
    color: '#A3A3A3',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 6,
  },
  title: { color: '#fff', fontSize: 27, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.7 },
  desc: { color: '#B6B6B6', fontSize: 15, lineHeight: 22, marginTop: 5 },
  track: {
    height: 3,
    borderRadius: 2,
    backgroundColor: '#343434',
    overflow: 'hidden',
    marginTop: 5,
    alignItems: 'center',
  },
  trackLight: { width: '45%', height: 3, borderRadius: 2, backgroundColor: LIME },
  note: { color: '#A3A3A3', fontSize: 14, lineHeight: 20 },
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 24,
    padding: 18,
    gap: 8,
  },
  coachLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#A3A3A3',
  },
  insight: { fontSize: 15, lineHeight: 22, color: '#fff' },
  footer: {
    paddingHorizontal: 18,
    paddingTop: 8,
    gap: 4,
    backgroundColor: '#000',
  },
  cta: {
    backgroundColor: LIME,
    minHeight: 56,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { fontSize: 17, fontWeight: '800', color: '#000' },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: '#B6B6B6', fontSize: 15, fontWeight: '600' },
});
