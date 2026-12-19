import { StyleSheet, Text, View } from 'react-native';
import { PressScale } from '../motion';
import { useTheme } from '../theme';

export type Reading<T extends string> = {
  key: T;
  label: string;
  /** `null` means not set: the tile shows a dash until the dial moves. */
  value: string | null;
  unit: string;
  /** Last entry, or the change since it. */
  hint?: string;
};

/** Side-by-side readings that share one dial: tap a tile and the dial edits it. */
export function ReadingTiles<T extends string>({ label, readings, active, onSelect }: { label: string; readings: Reading<T>[]; active: T; onSelect: (key: T) => void }) {
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
      {readings.map((reading) => {
        const on = reading.key === active;
        const spoken = reading.value === null ? 'not set' : `${reading.value} ${reading.unit}`;
        return (
          <PressScale
            key={reading.key}
            accessibilityRole="radio"
            accessibilityLabel={`${reading.label}, ${spoken}${reading.hint ? `, ${reading.hint}` : ''}`}
            accessibilityState={{ selected: on, checked: on }}
            sense="select"
            onPress={() => onSelect(reading.key)}
            style={[styles.tile, on ? { borderColor: theme.primary, backgroundColor: 'rgba(27,36,12,0.92)' } : null]}
          >
            <Text numberOfLines={1} style={[styles.label, on ? { color: theme.primary } : null]}>
              {reading.label}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.value, reading.value === null ? styles.unset : null]}>
              {reading.value ?? '–'}
              {reading.value === null ? null : <Text style={styles.unit}> {reading.unit}</Text>}
            </Text>
            <Text numberOfLines={1} style={styles.hint}>
              {reading.hint ?? ' '}
            </Text>
          </PressScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  tile: {
    flex: 1,
    minWidth: 0,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(16,21,22,0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  label: { color: 'rgba(255,255,255,0.6)', fontSize: 12.5, fontWeight: '700' },
  value: { color: '#FFFFFF', fontSize: 20, lineHeight: 26, height: 26, fontWeight: '800', letterSpacing: -0.6, fontVariant: ['tabular-nums'], marginTop: 2 },
  unset: { color: 'rgba(255,255,255,0.3)' },
  unit: { color: 'rgba(255,255,255,0.5)', fontSize: 12.5, letterSpacing: 0 },
  hint: { color: 'rgba(255,255,255,0.55)', fontSize: 11.5, fontWeight: '600', fontVariant: ['tabular-nums'], marginTop: 1 },
});
