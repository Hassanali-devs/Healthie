import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../ui/theme';
import { UNIT_ROWS, applyPreset, type UnitPrefs } from './prefs';
import { UnitPills } from './UnitPills';

export function UnitsPicker({ value, onChange }: { value: UnitPrefs; onChange: (next: UnitPrefs) => void }) {
  const theme = useTheme();
  return (
    <View>
      <View style={styles.presets}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Use metric units"
          onPress={() => onChange(applyPreset('metric'))}
          style={[styles.preset, { backgroundColor: theme.input }]}
        >
          <Text style={[styles.presetText, { color: theme.ink }]}>Metric</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Use imperial units"
          onPress={() => onChange(applyPreset('imperial'))}
          style={[styles.preset, { backgroundColor: theme.input }]}
        >
          <Text style={[styles.presetText, { color: theme.ink }]}>Imperial</Text>
        </Pressable>
      </View>
      {UNIT_ROWS.map((row) => (
        <UnitPills
          key={row.key}
          label={row.label}
          value={value[row.key]}
          options={row.options as { value: UnitPrefs[typeof row.key]; label: string }[]}
          onChange={(next) => onChange({ ...value, [row.key]: next })}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  presets: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  preset: { flex: 1, minHeight: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  presetText: { fontSize: 15, fontWeight: '800' },
});
