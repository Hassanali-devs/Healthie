import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sense } from '../sense';
import { useTheme } from '../ui/theme';
import { UNIT_ROWS, applyPreset, presetOf, type UnitPrefs } from './prefs';
import { UnitPills } from './UnitPills';

const PRESETS = [
  { kind: 'metric', label: 'Metric' },
  { kind: 'imperial', label: 'Imperial' },
] as const;

export function UnitsPicker({ value, onChange }: { value: UnitPrefs; onChange: (next: UnitPrefs) => void }) {
  const theme = useTheme();
  return (
    <View>
      <View style={styles.presets}>
        {PRESETS.map((preset) => {
          const on = presetOf(value) === preset.kind;
          return (
            <Pressable
              key={preset.kind}
              accessibilityRole="button"
              accessibilityLabel={`Use ${preset.kind} units`}
              accessibilityState={{ selected: on }}
              onPress={() => {
                if (on) return;
                void sense.play('select');
                // Glucose is the same in both presets, so the person's own pick stays.
                onChange({ ...applyPreset(preset.kind), glucoseUnit: value.glucoseUnit });
              }}
              style={[styles.preset, { backgroundColor: on ? theme.primary : theme.input }]}
            >
              <Text style={[styles.presetText, { color: on ? theme.onPrimary : theme.ink }]}>{preset.label}</Text>
            </Pressable>
          );
        })}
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
