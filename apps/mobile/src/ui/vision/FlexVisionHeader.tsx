import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';

const LIME = '#C7FF32';

type Props = {
  subtitle: string;
  onBack: () => void;
  right?: ReactNode;
  /** Capture: translucent over live camera. Analysis/review: solid charcoal. */
  tone?: 'solid' | 'overlay';
  paddingTop?: number;
};

/** Shared FLEX Vision top bar — uses the supplied lockup artwork only. */
export function FlexVisionHeader({ subtitle, onBack, right, tone = 'solid', paddingTop = 0 }: Props) {
  return (
    <View
      style={[
        styles.row,
        tone === 'overlay' ? styles.rowOverlay : styles.rowSolid,
        { paddingTop: paddingTop + 10 },
      ]}
    >
      <PressScale
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={onBack}
        style={[styles.button, tone === 'overlay' && styles.buttonOverlay]}
      >
        <Icon name="back" color="#FFFFFF" size={20} />
      </PressScale>
      <View style={styles.center}>
        <Image
          source={require('../../../assets/flex/vision/flex-vision-lockup.png')}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="FLEX Vision"
        />
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <View style={styles.right}>{right ?? <View style={styles.spacer} />}</View>
    </View>
  );
}

export { LIME };

const styles = StyleSheet.create({
  row: {
    minHeight: 70,
    paddingHorizontal: 16,
    paddingBottom: 10,
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  rowSolid: { backgroundColor: '#111111' },
  rowOverlay: { backgroundColor: 'rgba(0,0,0,0.55)' },
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#202020',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonOverlay: { backgroundColor: 'rgba(21,21,21,0.88)' },
  center: { flex: 1, alignItems: 'center', gap: 5 },
  logo: { width: '100%', maxWidth: 172, height: 28 },
  subtitle: { color: '#B5B5B5', fontSize: 12, textAlign: 'center' },
  right: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  spacer: { width: 44, height: 44 },
});
