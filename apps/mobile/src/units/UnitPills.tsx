import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../ui/theme';
import { UnitSwitch } from './UnitSwitch';

/** One settings-style line: the name on the left, the small switch on the right. */
export function UnitPills<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      {label ? <Text style={[styles.label, { color: theme.ink }]}>{label}</Text> : <View />}
      <UnitSwitch label={label ?? 'Unit'} value={value} options={options} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 12 },
  label: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
});
