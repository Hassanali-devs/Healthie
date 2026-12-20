import { SymbolView } from 'expo-symbols';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';
import { formatDistance, formatDuration, formatPaceFor, paceSecPerKm, paceUnit } from '../metrics';
import { useApp } from '@/src/state/app';
import { unitsOf } from '@/src/units/prefs';
import type { RunPoint, RunSession } from '../types';
import { RunMark } from './RunMark';

function MiniRoute({ points }: { points: RunPoint[] }) {
  if (points.length < 2) {
    // Logged by hand, or the route was never recorded.
    return (
      <View style={[styles.thumb, { backgroundColor: 'rgba(199,255,50,0.1)' }]}>
        <RunMark name="run" tone="lime" size={24} />
      </View>
    );
  }
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const w = Math.max(maxLng - minLng, 0.0001);
  const h = Math.max(maxLat - minLat, 0.0001);
  const d = points
    .map((p, i) => {
      const x = ((p.lng - minLng) / w) * 56 + 4;
      const y = 48 - ((p.lat - minLat) / h) * 40 - 4;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <View style={styles.thumb}>
      <Svg width={64} height={48} viewBox="0 0 64 48">
        <Path d={d} stroke="#C7FF32" strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

function IndoorThumb() {
  return (
    <View style={[styles.thumb, { backgroundColor: 'rgba(69,200,238,0.12)' }]}>
      {Platform.OS === 'ios' ? (
        <SymbolView name="figure.run.treadmill" size={24} tintColor="#45C8EE" weight="semibold" />
      ) : (
        <RunMark name="tread" size={24} style={{ tintColor: '#45C8EE' }} />
      )}
    </View>
  );
}

export function RecentRunRow({
  run,
  points = [],
  onPress,
}: {
  run: RunSession;
  points?: RunPoint[];
  onPress: () => void;
}) {
  const theme = useTheme();
  const unit = unitsOf(useApp().profile).distanceUnit;
  const pace = paceSecPerKm(run.distanceM, run.durationMs);
  const date = new Date(run.startedAt);
  const dateLabel = Number.isNaN(date.getTime())
    ? run.localDate
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <PressScale accessibilityRole="button" onPress={onPress} style={[styles.row, { backgroundColor: theme.card }]}>
      {run.kind === 'indoor' ? <IndoorThumb /> : <MiniRoute points={points} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: theme.muted, fontSize: 12 }}>
          {dateLabel}
          {run.kind === 'indoor' ? <Text style={{ color: '#45C8EE', fontWeight: '800' }}> · Indoor</Text> : null}
        </Text>
        <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '800', marginTop: 2 }}>{formatDistance(run.distanceM, unit)} {unit}</Text>
        <Text style={{ color: theme.muted, fontSize: 12, marginTop: 4 }} numberOfLines={1}>
          {formatDuration(run.durationMs)} · {formatPaceFor(pace, unit)} {paceUnit(unit)} · {Math.round(run.calories)} kcal
        </Text>
      </View>
      <Text style={{ color: theme.muted, fontSize: 22 }}>›</Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    padding: 12,
    marginBottom: 10,
  },
  thumb: {
    width: 64,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#0E0E0E',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
