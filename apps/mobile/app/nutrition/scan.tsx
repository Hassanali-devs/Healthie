import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LivingPhoto } from '@/src/ui/media';
import { PressScale } from '@/src/ui/motion';
import { photos } from '@/src/ui/photos';
import { useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';

/** Meal Snap — cinematic capture gate. Review runs vision (or catalog fallback) before confirm. */
export default function MealScan() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { gutter } = useResponsive();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  async function pick(fromCamera: boolean) {
    if (busy) return;
    setBusy(true);
    try {
      if (fromCamera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setBusy(false);
          return;
        }
        const shot = await ImagePicker.launchCameraAsync({
          quality: 0.72,
          allowsEditing: true,
          aspect: [3, 4],
        });
        if (shot.canceled || !shot.assets[0]?.uri) {
          setBusy(false);
          return;
        }
        setPreview(shot.assets[0].uri);
        router.push({ pathname: '/nutrition/scan/review', params: { uri: shot.assets[0].uri, source: 'camera' } });
      } else {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setBusy(false);
          return;
        }
        const shot = await ImagePicker.launchImageLibraryAsync({
          quality: 0.72,
          allowsEditing: true,
          aspect: [3, 4],
        });
        if (shot.canceled || !shot.assets[0]?.uri) {
          setBusy(false);
          return;
        }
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
    <View style={styles.fill}>
      {preview ? (
        <Image source={{ uri: preview }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
      ) : (
        <LivingPhoto source={photos.meal_scan} style={StyleSheet.absoluteFill} intensity={0.85} />
      )}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.42)' }]} />
      <View style={[styles.topScrim, { height: insets.top + 120 }]} pointerEvents="none">
        <View style={{ flex: 1.2, backgroundColor: 'rgba(0,0,0,0.7)' }} />
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} />
        <View style={{ flex: 0.8, backgroundColor: 'rgba(0,0,0,0.12)' }} />
      </View>
      <View style={[styles.bottomScrim, { height: insets.bottom + 210 }]} pointerEvents="none">
        <View style={{ flex: 0.8, backgroundColor: 'rgba(0,0,0,0.12)' }} />
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
        <View style={{ flex: 1.6, backgroundColor: 'rgba(0,0,0,0.78)' }} />
      </View>

      <Animated.View entering={FadeIn.duration(420)} style={[styles.top, { paddingTop: insets.top + 12, paddingHorizontal: gutter }]}>
        <PressScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 18 }}>‹</Text>
        </PressScale>
        <View style={styles.badge}>
          <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 }}>MEAL SNAP</Text>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(80).springify()} style={[styles.copy, { paddingHorizontal: gutter }]}>
        <Text accessibilityRole="header" style={styles.title}>
          Photograph{'\n'}your plate
        </Text>
        <Text style={styles.sub}>
          Photos stay on device until you allow analysis. Nothing enters your diary until you confirm.
        </Text>
      </Animated.View>

      <Animated.View
        entering={FadeInUp.delay(160).springify()}
        style={[styles.actions, { paddingHorizontal: gutter, paddingBottom: Math.max(insets.bottom, 18) }]}
      >
        <PressScale
          accessibilityRole="button"
          disabled={busy}
          onPress={() => pick(true)}
          style={[styles.primary, { backgroundColor: theme.primary, opacity: busy ? 0.5 : 1 }]}
        >
          <Text style={{ color: theme.onPrimary, fontWeight: '800', fontSize: 16 }}>Open camera</Text>
        </PressScale>
        <View style={styles.row}>
          <PressScale accessibilityRole="button" disabled={busy} onPress={() => pick(false)} style={[styles.ghost, { flex: 1 }]}>
            <Text style={styles.ghostText}>Photo library</Text>
          </PressScale>
          <PressScale accessibilityRole="button" onPress={useSample} style={[styles.ghost, { flex: 1 }]}>
            <Text style={styles.ghostText}>Try a sample</Text>
          </PressScale>
        </View>
        <PressScale accessibilityRole="button" onPress={() => router.push('/nutrition/search')}>
          <Text style={styles.link}>Search foods manually</Text>
        </PressScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  topScrim: { position: 'absolute', top: 0, left: 0, right: 0 },
  bottomScrim: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { position: 'absolute', left: 0, right: 0, bottom: 250 },
  title: { color: '#FFFFFF', fontSize: 34, fontWeight: '800', letterSpacing: -1.2, lineHeight: 38 },
  sub: { color: 'rgba(255,255,255,0.72)', fontSize: 14, lineHeight: 20, marginTop: 10, maxWidth: 340 },
  actions: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 10 },
  primary: { minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  ghost: {
    minHeight: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  ghostText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  link: { color: 'rgba(255,255,255,0.65)', textAlign: 'center', marginTop: 4, fontWeight: '600', fontSize: 14 },
});
