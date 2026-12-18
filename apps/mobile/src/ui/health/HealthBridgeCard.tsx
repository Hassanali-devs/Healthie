import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { FlexMark } from '@/src/brand';
import { useTheme } from '@/src/ui/theme';

const appleHealthIcon = require('../../../assets/health/apple-health-icon.png');
/** Official Health Connect logo from Android Developers asset downloads. */
const healthConnectIcon = require('../../../assets/health/health-connect-icon.png');

function SyncDots() {
  const theme = useTheme();
  return (
    <View style={styles.sync} accessibilityElementsHidden importantForAccessibility="no">
      <View style={[styles.syncLine, { backgroundColor: 'rgba(199,255,50,0.35)' }]} />
      <View style={[styles.syncOrb, { backgroundColor: theme.primary }]}>
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 12a8 8 0 0 1 13.5-5.8M20 12a8 8 0 0 1-13.5 5.8"
            stroke="#0A0A0A"
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          <Path d="M17 4v4h4M7 20v-4H3" stroke="#0A0A0A" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
      <View style={[styles.syncLine, { backgroundColor: 'rgba(199,255,50,0.35)' }]} />
    </View>
  );
}

/**
 * Illustrates Apple Health / Health Connect ↔ FLEX without using the Health icon as a button
 * (Apple HIG: icon is a compatibility marker only).
 */
export function HealthBridgeCard({
  providerLabel,
}: {
  providerLabel?: string;
}) {
  const theme = useTheme();
  // Android → Health Connect; iOS + web preview → Apple Health app icon.
  const useHealthConnect = Platform.OS === 'android';
  const label = providerLabel ?? (useHealthConnect ? 'Health Connect' : 'Apple Health');

  return (
    <View style={[styles.card, { backgroundColor: 'rgba(0,0,0,0.55)', borderColor: 'rgba(199,255,50,0.18)' }]}>
      <View style={styles.row}>
        <View style={styles.brand}>
          {useHealthConnect ? (
            // Google guidelines: colored Health Connect mark on white / very light gray.
            <View style={styles.hcWell}>
              <Image
                source={healthConnectIcon}
                style={styles.hcIcon}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
                accessible
                accessibilityRole="image"
                accessibilityLabel="Health Connect"
              />
            </View>
          ) : (
            <Image
              source={appleHealthIcon}
              style={styles.healthIcon}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
              accessible
              accessibilityRole="image"
              accessibilityLabel="Apple Health"
            />
          )}
          <Text style={[styles.brandLabel, { color: theme.ink }]} numberOfLines={2}>
            {label}
          </Text>
        </View>

        <SyncDots />

        <View style={styles.brand}>
          <View style={styles.flexWell}>
            <FlexMark size={40} surface="lime" />
          </View>
          <Text style={[styles.brandLabel, { color: theme.ink }]}>FLEX</Text>
        </View>
      </View>

      <Text style={[styles.whyBody, { color: theme.muted, marginTop: 16 }]}>
        Steps, sleep, heart, and workouts stay on this device — revoke anytime.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 16,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brand: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  healthIcon: {
    width: 56,
    height: 56,
  },
  hcWell: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  hcIcon: {
    width: 44,
    height: 44,
  },
  flexWell: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: 'rgba(199,255,50,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(199,255,50,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.1,
    textAlign: 'center',
  },
  sync: {
    width: 64,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  syncLine: {
    flex: 1,
    height: 2,
    borderRadius: 1,
  },
  syncOrb: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whyTitle: {
    marginTop: 16,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  whyBody: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  bullets: {
    marginTop: 12,
    gap: 8,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
  },
  bullet: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
});
