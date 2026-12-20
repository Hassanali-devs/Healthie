import { type ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useResponsive } from '@/src/ui/responsive';
import { CinematicPhoto, cine, Fade, Glow } from './Cinematic';

const BASE = '#06090A';

/** The one run FLEX suggests today: lit in lime like the Outdoor and Indoor cards, so it never reads as one more row. */
export function PickCard({
  title,
  reason,
  minutes,
  image,
  onPress,
}: {
  title: string;
  reason: string;
  minutes: number;
  /** 3:4 studio still. */
  image: ImageSourcePropType;
  onPress: () => void;
}) {
  const { isPhone } = useResponsive();
  const height = isPhone ? 248 : 280;
  const photoW = Math.round(height * 0.86);

  return (
    <PressScale accessibilityRole="button" sense="commit" onPress={onPress} style={[styles.card, { height }]}>
      <View style={[styles.photo, { width: photoW }]}>
        <CinematicPhoto source={image} width={photoW} height={height} aspect={3 / 4} focusY={0.1} />
        <Fade id="pickSide" direction="horizontal" stops={[[0, BASE, 1], [0.3, BASE, 0]]} />
      </View>
      <Glow id="pickGlow" color={cine.lime} cx={0} cy={1} r={0.95} opacity={0.34} />
      <View style={styles.copy}>
        <View style={styles.badge}>
          <Icon name="bolt" color={cine.lime} size={16} />
          <Text style={styles.badgeText}>Picked for you</Text>
        </View>
        <View>
          <Text style={styles.title} numberOfLines={2}>{title}</Text>
          <Text style={styles.reason} numberOfLines={2}>{reason}</Text>
        </View>
        <View style={styles.actions}>
          <View style={styles.cta}>
            <Text style={styles.ctaText}>Choose</Text>
          </View>
          <Text style={styles.minutes}>{minutes} min</Text>
        </View>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    marginBottom: 22,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: BASE,
    borderWidth: 2,
    borderColor: cine.lime,
    boxShadow: `0 0 26px ${cine.lime}55`,
  },
  photo: { position: 'absolute', top: 0, bottom: 0, right: -14 },
  copy: { flex: 1, width: '60%', padding: 18, justifyContent: 'space-between', alignItems: 'flex-start' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badgeText: { color: cine.lime, fontWeight: '900', fontSize: 15 },
  title: { color: cine.ink, fontSize: 34, lineHeight: 37, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.2, paddingRight: 4 },
  reason: { color: cine.soft, fontSize: 15, lineHeight: 20, fontWeight: '600', marginTop: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cta: { height: 40, paddingHorizontal: 16, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: cine.lime },
  ctaText: { color: '#050708', fontWeight: '900', fontSize: 14, letterSpacing: 0.4 },
  minutes: { color: cine.ink, fontWeight: '800', fontSize: 15 },
});
