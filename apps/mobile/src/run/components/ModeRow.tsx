import { StyleSheet, Text, View } from 'react-native';
import { PressScale } from '@/src/ui/motion';
import type { RunIconName } from '../assets';
import { cine, Glow } from './Cinematic';
import { RunMark } from './RunMark';

export function ModeRow({
  icon,
  title,
  subtitle,
  selected,
  accent,
  badge,
  onPress,
}: {
  icon: RunIconName;
  title: string;
  subtitle: string;
  selected?: boolean;
  accent?: 'primary' | 'warm' | 'none';
  badge?: string;
  onPress: () => void;
}) {
  const tint = accent === 'warm' ? cine.amber : cine.lime;
  const lit = selected || accent === 'warm';
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[
        styles.row,
        {
          borderColor: selected ? cine.hairlineLime : accent === 'warm' ? 'rgba(255,194,119,0.28)' : cine.hairline,
        },
      ]}
    >
      {lit ? <Glow id={`mode${title.replace(/\W/g, '')}`} color={tint} cx={0} cy={0.5} r={0.75} opacity={selected ? 0.2 : 0.12} /> : null}
      {selected ? <View style={[styles.edge, { backgroundColor: tint }]} /> : null}
      <View style={[styles.iconWrap, { borderColor: lit ? `${tint}40` : cine.hairline }]}>
        <RunMark name={icon} tone={selected ? 'lime' : 'white'} size={22} style={accent === 'warm' ? { tintColor: cine.amber } : undefined} />
      </View>
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{title}</Text>
          {badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <RunMark name="chevron" tone={selected ? 'lime' : 'white'} size={14} style={{ opacity: selected ? 1 : 0.45 }} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 15,
    paddingHorizontal: 15,
    marginBottom: 10,
    backgroundColor: 'rgba(14,20,21,0.72)',
    overflow: 'hidden',
  },
  edge: { position: 'absolute', left: 0, top: 18, bottom: 18, width: 3, borderRadius: 2 },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: StyleSheet.hairlineWidth,
  },
  copy: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: cine.ink, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  subtitle: { color: cine.muted, marginTop: 3, fontSize: 12.5, fontWeight: '600', letterSpacing: 0.2 },
  badge: {
    paddingHorizontal: 7,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  badgeText: { color: cine.muted, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
});
