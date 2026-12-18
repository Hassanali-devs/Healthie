import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hasSnapConsent, setSnapConsent } from '@/src/data/snapActions';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { Icon } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';
import { FlexSnapCaptureOverlay } from '@/src/ui/vision';

export default function SnapCamera() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { db, account } = useApp();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [barcode, setBarcode] = useState<string | null>(null);
  const lastBarcodeAt = useRef(0);

  useEffect(() => {
    if (!db || !account) return;
    hasSnapConsent(db, account.id).then((ok) => {
      setConsentChecked(true);
      if (!ok) setConsentOpen(true);
    });
  }, [db, account]);

  const goReview = useCallback((uri: string, source: 'camera' | 'library', code?: string) => {
    router.push({
      pathname: '/snap/result',
      params: { uri, source, ...(code ? { barcode: code } : {}) },
    });
  }, []);

  async function capture() {
    if (!cameraRef.current || busy || !ready) return;
    if (consentChecked && consentOpen) return;
    setBusy(true);
    try {
      void sense.play('commit');
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.75,
        skipProcessing: false,
      });
      if (!photo?.uri) return;
      goReview(photo.uri, 'camera', barcode ?? undefined);
    } finally {
      setBusy(false);
    }
  }

  async function pickLibrary() {
    if (busy) return;
    setBusy(true);
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) return;
      const shot = await ImagePicker.launchImageLibraryAsync({
        quality: 0.8,
        allowsEditing: false,
      });
      if (shot.canceled || !shot.assets[0]?.uri) return;
      goReview(shot.assets[0].uri, 'library');
    } finally {
      setBusy(false);
    }
  }

  function onBarcode(result: BarcodeScanningResult) {
    const now = Date.now();
    if (now - lastBarcodeAt.current < 1800) return;
    lastBarcodeAt.current = now;
    const raw = result.data?.trim();
    if (!raw) return;
    setBarcode(raw);
    void sense.play('select');
  }

  async function acceptConsent() {
    if (!db || !account) return;
    await setSnapConsent(db, account.id, true);
    setConsentOpen(false);
  }

  if (!permission) {
    return <View style={[styles.root, { backgroundColor: '#000' }]} />;
  }

  if (!permission.granted) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: '#000', paddingTop: insets.top }]}>
        <View style={styles.permIcon}>
          <Icon name="camera" color="#C7FF32" size={28} />
        </View>
        <Text style={styles.permTitle}>Camera access</Text>
        <Text style={styles.permBody}>FLEX Vision needs the camera to identify meals, products, and labels.</Text>
        <PressScale
          accessibilityRole="button"
          onPress={() => requestPermission()}
          style={[styles.permBtn, { backgroundColor: theme.primary }]}
        >
          <Text style={{ color: theme.onPrimary, fontWeight: '800' }}>Allow camera</Text>
        </PressScale>
        <PressScale accessibilityRole="button" onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: 'rgba(255,255,255,0.6)', fontWeight: '600' }}>Not now</Text>
        </PressScale>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <FlexSnapCaptureOverlay
        ready={ready}
        capturing={busy}
        flashOn={torch}
        barcode={barcode}
        onBack={() => router.back()}
        onFlash={() => setTorch((v) => !v)}
        onCapture={capture}
        onLibrary={pickLibrary}
        onHistory={() => router.push('/snaps')}
        onBarcodeLookup={
          barcode
            ? () => {
                router.push({ pathname: '/snap/result', params: { barcode, source: 'barcode' } });
              }
            : undefined
        }
        camera={
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{
              barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'qr', 'code128', 'code39'],
            }}
            onBarcodeScanned={onBarcode}
            onCameraReady={() => setReady(true)}
          />
        }
      />

      <Modal visible={consentOpen} animationType="slide" transparent>
        <View style={styles.consentWrap}>
          <View style={[styles.consentCard, { backgroundColor: theme.card }]}>
            <Text style={[styles.consentTitle, { color: theme.ink }]}>FLEX Vision uses AI</Text>
            <Text style={{ color: theme.muted, lineHeight: 20, marginTop: 10 }}>
              Photos you snap are sent to the FLEX API and an AI vision provider to identify food and products.
              Results stay on this device in your Snaps gallery and coach memory. You can revoke this anytime in Settings.
            </Text>
            <PressScale
              accessibilityRole="button"
              onPress={acceptConsent}
              style={[styles.consentBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={{ color: theme.onPrimary, fontWeight: '800' }}>I understand — continue</Text>
            </PressScale>
            <PressScale accessibilityRole="button" onPress={() => router.back()} style={{ marginTop: 14 }}>
              <Text style={{ color: theme.muted, textAlign: 'center', fontWeight: '600' }}>Not now</Text>
            </PressScale>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  permIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(199,255,50,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  permTitle: { color: '#fff', fontSize: 28, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6 },
  permBody: {
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 24,
    lineHeight: 20,
  },
  permBtn: {
    minHeight: 54,
    paddingHorizontal: 28,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentWrap: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  consentCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 36,
  },
  consentTitle: { fontSize: 24, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.5 },
  consentBtn: {
    marginTop: 20,
    minHeight: 54,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
