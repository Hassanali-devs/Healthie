import { StyleSheet, Text, View } from 'react-native';
import { formatShortDate } from '@/src/data/dates';
import { MetricGlyph, SectionHeader, act, type MetricTone } from '../activity/primitives';

export type RecentEntry = { id: string; title: string; detail?: string; localDate: string };

/** Past entries under a logging stage, in the same card the Progress tab uses. */
export function RecentLog({ tone, entries, limit = 5 }: { tone: MetricTone; entries: RecentEntry[]; limit?: number }) {
  if (!entries.length) return null;
  return (
    <View style={styles.wrap}>
      <SectionHeader title="Recent" />
      <View style={styles.card}>
        {entries.slice(0, limit).map((entry, index) => (
          <View key={entry.id} style={[styles.row, index ? styles.divider : null]}>
            <MetricGlyph tone={tone} size={34} />
            <View style={styles.copy}>
              <Text style={styles.title}>{entry.title}</Text>
              {entry.detail ? <Text style={styles.detail}>{entry.detail}</Text> : null}
            </View>
            <Text style={styles.date}>{formatShortDate(entry.localDate)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 24 },
  card: { borderRadius: 24, paddingHorizontal: 16, backgroundColor: act.card, borderWidth: StyleSheet.hairlineWidth, borderColor: act.hairline },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: act.hairline },
  copy: { flex: 1, minWidth: 0 },
  title: { color: act.ink, fontSize: 15.5, fontWeight: '800', letterSpacing: -0.2, fontVariant: ['tabular-nums'] },
  detail: { color: act.muted, fontSize: 12.5, fontWeight: '600', marginTop: 2 },
  date: { color: act.muted, fontSize: 12.5, fontWeight: '700' },
});
