import { Image, StyleSheet, Text, View } from 'react-native';
import { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { FillSvg } from '@/src/ui/FillSvg';
import type { HealthStatus } from '@/src/ui/FlexHomeHero';
import { PressScale } from '@/src/ui/motion';
import { act, ActivityRing, type MetricTone, ToneIcon, ValueText } from './primitives';

const appleHealthIcon = require('../../../assets/health/apple-health-icon.png');

export type ActivitySource = {
  provider: string;
  status: HealthStatus;
  onPress: () => void;
};

const sourceLabel: Record<HealthStatus, string> = {
  connected: 'Synced',
  syncing: 'Syncing…',
  disconnected: 'Connect',
  unavailable: 'Unavailable',
  error: 'Fix sync',
};

export type ActivityTile = {
  tone: MetricTone;
  label: string;
  value: string;
  unit?: string;
};

/** Home summary: big step count + four vitals in one compact tile. Tap opens Health Analytics. */
export function TodayActivityCard({
  steps,
  goal,
  tiles,
  onPress,
  source,
  title,
}: {
  title?: string;
  steps: number;
  goal: number;
  tiles: ActivityTile[];
  onPress: () => void;
  /** Health provider chip in the top-right corner; replaces the "Details" hint. */
  source?: ActivitySource;
}) {
  const progress = goal > 0 ? steps / goal : 0;
  const pct = Math.min(999, Math.round(progress * 100));
  return (
    <View>
      <PressScale accessibilityRole="button" accessibilityLabel="Open activity details" onPress={onPress} style={styles.card}>
      <FillSvg>
        <Defs>
          <RadialGradient id="actGlow" cx="0.1" cy="0.15" rx="0.6" ry="0.9">
            <Stop offset="0" stopColor={act.lime} stopOpacity={0.11} />
            <Stop offset="1" stopColor={act.lime} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#actGlow)" />
      </FillSvg>

      <View style={styles.head}>
        {title ? (
          <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {source ? (
          <View style={styles.sourceSpace} />
        ) : (
          <Text style={styles.details}>Details ›</Text>
        )}
      </View>

      <View style={styles.hero}>
        <ActivityRing progress={progress} size={74} stroke={7}>
          <Text style={styles.pct}>{pct}%</Text>
        </ActivityRing>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.steps} numberOfLines={1} adjustsFontSizeToFit>
            {steps.toLocaleString('en-US')}
          </Text>
          <Text style={styles.goal}>of {goal.toLocaleString('en-US')} steps</Text>
        </View>
      </View>

      <View style={styles.grid}>
        {tiles.map((tile) => (
          <View key={tile.label} style={styles.tile}>
            <View style={styles.tileHead}>
              <ToneIcon tone={tile.tone} size={12} />
              <Text style={styles.tileLabel} numberOfLines={1}>
                {tile.label}
              </Text>
            </View>
            <ValueText value={tile.value} unit={tile.unit} size={16} />
          </View>
        ))}
      </View>
      </PressScale>
      {/* A button of its own, so it sits beside the card's button and not inside it. */}
      {source ? (
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={`${source.provider}, ${sourceLabel[source.status]}. Manage connection`}
          onPress={source.onPress}
          hitSlop={8}
          style={[styles.source, styles.sourceCorner]}
        >
          <Image source={appleHealthIcon} style={styles.sourceIcon} resizeMode="contain" accessibilityIgnoresInvertColors />
          <Text style={styles.sourceText} numberOfLines={1}>
            {sourceLabel[source.status]}
          </Text>
          <View style={[styles.sourceDot, { backgroundColor: source.status === 'connected' ? act.lime : source.status === 'syncing' ? act.muted : '#FF9F43' }]} />
        </PressScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#0E1314',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  title: { flex: 1, color: act.ink, fontSize: 20, lineHeight: 24, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.7 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  pct: { color: act.ink, fontSize: 16, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
  steps: {
    color: act.ink,
    fontSize: 40,
    lineHeight: 44,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
  },
  goal: { color: act.muted, fontSize: 12, fontWeight: '600' },
  details: { color: act.muted, fontSize: 12, fontWeight: '700', alignSelf: 'flex-start', marginTop: 2 },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 30,
    paddingLeft: 4,
    paddingRight: 10,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: act.hairline,
  },
  sourceCorner: { position: 'absolute', top: 14, right: 16 },
  sourceSpace: { height: 30 },
  sourceIcon: { width: 22, height: 22, borderRadius: 6, backgroundColor: '#FFFFFF' },
  sourceText: { color: act.ink, fontSize: 12, fontWeight: '700' },
  sourceDot: { width: 6, height: 6, borderRadius: 3 },
  grid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: act.hairline,
  },
  tile: { flex: 1, minWidth: 0, gap: 4 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tileLabel: { color: act.muted, fontSize: 9.5, fontWeight: '800', letterSpacing: 0.3, textTransform: 'uppercase', flexShrink: 1 },
});
