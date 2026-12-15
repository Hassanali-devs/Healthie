import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { FinePrint, Stage, StageCTA, StageLink, leaveStage } from '@/src/ui/cinematic';
import { LivingPhoto } from '@/src/ui/media';
import { photos } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

export default function Barcode() {
  const theme = useTheme();
  return (
    <Stage
      photo="smoothie"
      chapters={[
        { id: 'capture', label: 'Capture' },
        { id: 'confirm', label: 'Confirm' },
      ]}
      active={0}
      copy={{
        key: 'barcode',
        eyebrow: 'Barcode',
        title: 'Scanner *coming soon*',
        subtitle: 'Pack codes need a verified product record. Open Food Facts is not configured in this build.',
      }}
      onBack={leaveStage}
      footer={
        <>
          <StageCTA id="search" label="Search or add manually" onPress={() => router.push('/nutrition/search')} />
          <StageLink label="Snap a plate instead" onPress={() => router.push('/nutrition/scan')} />
        </>
      }
    >
      <View style={styles.frame}>
        <LivingPhoto source={photos.smoothie} style={StyleSheet.absoluteFill} intensity={0.35} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
        <View style={[styles.viewfinder, { borderColor: theme.primary }]}>
          <View style={[styles.corner, styles.tl, { borderColor: theme.primary }]} />
          <View style={[styles.corner, styles.tr, { borderColor: theme.primary }]} />
          <View style={[styles.corner, styles.bl, { borderColor: theme.primary }]} />
          <View style={[styles.corner, styles.br, { borderColor: theme.primary }]} />
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Camera module not in this run</Text>
        </View>
      </View>
      <FinePrint>Use search or a custom food when the pack is not in a verified catalog.</FinePrint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  frame: {
    height: 240,
    borderRadius: 28,
    overflow: 'hidden',
    marginBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinder: {
    width: 200,
    height: 120,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  corner: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderWidth: 3,
  },
  tl: { top: -1, left: -1, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 12 },
  tr: { top: -1, right: -1, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 12 },
  bl: { bottom: -1, left: -1, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 12 },
  br: { bottom: -1, right: -1, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 12 },
  badge: {
    position: 'absolute',
    bottom: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  badgeText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
