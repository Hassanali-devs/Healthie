import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/src/ui/theme';

export function BigTime({ value }: { value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.big, { backgroundColor: theme.card }]}>
      <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 }}>ELAPSED TIME</Text>
      <Text style={{ color: theme.ink, fontSize: 42, fontWeight: '800', letterSpacing: -1.2, marginTop: 4, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </View>
  );
}

export function StatTile({
  label,
  value,
  unit,
  icon,
}: {
  label: string;
  value: string;
  unit?: string;
  icon?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: theme.card }]}>
      <View style={styles.tileHead}>
        {icon}
        <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '600' }}>{label}</Text>
      </View>
      <Text style={{ color: theme.ink, fontSize: 28, fontWeight: '800', marginTop: 8, fontVariant: ['tabular-nums'] }}>
        {value}
        {unit ? <Text style={{ color: theme.muted, fontSize: 14, fontWeight: '600' }}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

export function HubStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.hub, { backgroundColor: theme.card }]}>
      {icon}
      <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '600', marginTop: 10 }}>{label}</Text>
      <Text style={{ color: theme.ink, fontSize: 24, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
}

export function DeviceStrip({
  watchLabel,
  healthLabel,
}: {
  watchLabel: string;
  healthLabel: string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.strip, { backgroundColor: theme.card }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 13 }}>Apple Watch</Text>
        <Text style={{ color: theme.muted, fontSize: 12, marginTop: 2 }}>{watchLabel}</Text>
      </View>
      <View style={[styles.stripDivider, { backgroundColor: theme.divider }]} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 13 }}>Apple Health</Text>
        <Text style={{ color: theme.muted, fontSize: 12, marginTop: 2 }}>{healthLabel}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  big: {
    borderRadius: 24,
    padding: 16,
    marginBottom: 10,
  },
  tile: {
    flex: 1,
    borderRadius: 22,
    padding: 14,
    minHeight: 96,
  },
  tileHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hub: {
    flex: 1,
    borderRadius: 22,
    padding: 14,
    minHeight: 108,
  },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  stripDivider: {
    width: 1,
    height: 28,
    marginHorizontal: 12,
  },
});
