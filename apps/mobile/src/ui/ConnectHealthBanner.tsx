import { StyleSheet, Text, View } from 'react-native';
import { LivingPhoto } from '@/src/ui/media';
import { PressScale } from '@/src/ui/motion';
import { useApp } from '@/src/state/app';
import { athleteSex, pairedPhotos } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

type Props = {
  providerLabel: string;
  busy?: boolean;
  detail?: string | null;
  onConnect: () => void;
};

/** Full-bleed one-tap connect — Progress / Health hub, not buried in Activity. */
export function ConnectHealthBanner({ providerLabel, busy, detail, onConnect }: Props) {
  const theme = useTheme();
  const { profile } = useApp();
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`Connect ${providerLabel}`}
      disabled={busy}
      onPress={onConnect}
      style={styles.wrap}
    >
      <View style={[styles.copy, { backgroundColor: theme.primary }]}>
        <Text style={[styles.kicker, { color: theme.onPrimary }]}>{providerLabel}</Text>
        <Text style={[styles.title, { color: theme.onPrimary }]}>
          {busy ? 'Connecting…' : 'Pull in Watch & phone stats'}
        </Text>
        <Text style={styles.body}>
          {detail ?? 'Steps, energy, sleep and workouts, kept on this device.'}
        </Text>
        <View style={styles.cta}>
          <Text style={[styles.ctaText, { color: theme.primary }]}>
            {busy ? 'Allow access…' : `Connect ${providerLabel}`}
          </Text>
        </View>
      </View>
      <View style={styles.media}>
        <LivingPhoto source={pairedPhotos.stage_connect[athleteSex(profile?.sex)]} style={StyleSheet.absoluteFill} intensity={0.8} />
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  wrap: {
    minHeight: 208,
    borderRadius: 32,
    overflow: 'hidden',
    marginBottom: 14,
    flexDirection: 'row',
    width: '100%',
    opacity: 1,
  },
  copy: {
    flex: 1.3,
    minWidth: 0,
    maxWidth: '60%',
    paddingTop: 16,
    paddingBottom: 16,
    paddingLeft: 18,
    paddingRight: 12,
    justifyContent: 'space-between',
  },
  media: { flex: 1, minWidth: 0, overflow: 'hidden' },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 0.2 },
  title: { fontSize: 22, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, lineHeight: 26 },
  body: { fontSize: 13, lineHeight: 18, color: 'rgba(10,10,10,0.68)', marginTop: 4 },
  cta: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: 'rgba(0,0,0,0.88)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  ctaText: { fontWeight: '800', fontSize: 13 },
});
