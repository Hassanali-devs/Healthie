import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sense } from '../sense';
import { useTheme } from '../ui/theme';

/** Small two-way unit toggle. Sits in the corner of a card; the number stays the main thing. */
export function UnitSwitch<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, checked: on }}
            accessibilityLabel={option.label}
            hitSlop={{ top: 10, bottom: 10 }}
            onPress={() => {
              if (on) return;
              void sense.play('select');
              onChange(option.value);
            }}
            style={[styles.segment, on ? { backgroundColor: theme.primary } : null]}
          >
            <Text style={[styles.text, on ? { color: theme.onPrimary } : null]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 14, padding: 2, backgroundColor: 'rgba(255,255,255,0.09)' },
  segment: { minWidth: 36, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  text: { color: 'rgba(255,255,255,0.62)', fontSize: 12, fontWeight: '700' },
});
