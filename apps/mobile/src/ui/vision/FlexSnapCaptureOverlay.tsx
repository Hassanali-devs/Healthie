import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { FlexVisionHeader, LIME } from './FlexVisionHeader';

type Props = {
  camera: ReactNode;
  ready: boolean;
  capturing: boolean;
  flashOn: boolean;
  flashAvailable?: boolean;
  barcode?: string | null;
  onBack: () => void;
  onFlash: () => void;
  onCapture: () => void;
  onLibrary: () => void;
  onHistory: () => void;
  onBarcodeLookup?: () => void;
};

/**
 * Live-camera chrome for FLEX Vision.
 * Camera is edge-to-edge; header/footer are translucent overlays that respect safe areas.
 */
export function FlexSnapCaptureOverlay({
  camera,
  ready,
  capturing,
  flashOn,
  flashAvailable = true,
  barcode,
  onBack,
  onFlash,
  onCapture,
  onLibrary,
  onHistory,
  onBarcodeLookup,
}: Props) {
  const insets = useSafeAreaInsets();
  const disabled = !ready || capturing;

  return (
    <View style={styles.root}>
      <View style={StyleSheet.absoluteFill}>{camera}</View>

      {/* Top overlay — extends into status bar, camera shows through */}
      <View style={styles.topOverlay} pointerEvents="box-none">
        <FlexVisionHeader
          subtitle="Point at food to log it"
          onBack={onBack}
          tone="overlay"
          paddingTop={insets.top}
          right={
            <PressScale
              accessibilityRole="button"
              accessibilityLabel={flashOn ? 'Turn flash off' : 'Turn flash on'}
              accessibilityState={{ disabled: !flashAvailable || capturing, selected: flashOn }}
              disabled={!flashAvailable || capturing}
              onPress={onFlash}
              style={[styles.circle, flashOn && styles.circleActive, !flashAvailable && { opacity: 0.4 }]}
            >
              <Icon name="flash" color={flashOn ? LIME : '#FFFFFF'} size={20} />
            </PressScale>
          }
        />
      </View>

      {/* Framing + hint float over the live preview */}
      <View style={styles.middle} pointerEvents="box-none">
        <View style={styles.frame} accessible={false} pointerEvents="none">
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
        </View>

        <View style={styles.hint}>
          <Text style={styles.hintText}>Meal · product · label · shelf</Text>
        </View>

        {barcode ? (
          <View style={styles.barcodeChip}>
            <Text style={styles.barcodeText} numberOfLines={1}>
              {barcode}
            </Text>
            {onBarcodeLookup ? (
              <PressScale accessibilityRole="button" onPress={onBarcodeLookup} style={styles.barcodeBtn}>
                <Text style={styles.barcodeBtnText}>Look up</Text>
              </PressScale>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Bottom overlay — home indicator padding inside the translucent bar */}
      <View
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}
        pointerEvents="box-none"
      >
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Photo library"
          accessibilityState={{ disabled: capturing }}
          disabled={capturing}
          onPress={onLibrary}
          style={styles.action}
        >
          <Icon name="gallery" color="#FFFFFF" size={22} />
          <Text style={styles.actionText}>Library</Text>
        </PressScale>

        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Take photo"
          accessibilityState={{ disabled, busy: capturing }}
          disabled={disabled}
          sense="commit"
          onPress={onCapture}
          style={[styles.shutter, disabled && { opacity: 0.55 }]}
        >
          <View style={styles.shutterFill}>
            {capturing ? <ActivityIndicator color="#000" /> : null}
          </View>
        </PressScale>

        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Open snaps gallery"
          accessibilityState={{ disabled: capturing }}
          disabled={capturing}
          onPress={onHistory}
          style={styles.action}
        >
          <Icon name="snaps" color="#FFFFFF" size={22} />
          <Text style={styles.actionText}>Snaps</Text>
        </PressScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 5,
  },
  circle: {
    height: 44,
    width: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(21,21,21,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleActive: { borderWidth: 1, borderColor: LIME },
  middle: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 24,
    zIndex: 2,
  },
  frame: {
    width: '100%',
    maxWidth: 340,
    aspectRatio: 1,
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: LIME,
  },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 13 },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 13 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 13 },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 13 },
  hint: {
    backgroundColor: 'rgba(21,21,21,0.88)',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  hintText: { fontSize: 13, fontWeight: '600', color: '#fff', textAlign: 'center' },
  barcodeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(199,255,50,0.45)',
  },
  barcodeText: { color: '#fff', fontWeight: '600', fontSize: 12, maxWidth: 160 },
  barcodeBtn: {
    backgroundColor: LIME,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  barcodeBtnText: { color: '#000', fontWeight: '800', fontSize: 12 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
    paddingHorizontal: 22,
    paddingTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  action: {
    minHeight: 64,
    minWidth: 70,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionText: { fontSize: 13, color: '#B6B6B6', fontWeight: '600' },
  shutter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterFill: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
