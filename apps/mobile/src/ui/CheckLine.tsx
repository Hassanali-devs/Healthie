import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from './theme';

/** A drawn checkbox with its label. The row around it handles the press. */
export function CheckLine({ checked, label, detail, strike }: { checked: boolean; label: string; detail?: string; strike?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <View style={[styles.box, checked ? { backgroundColor: theme.primary, borderColor: theme.primary } : null]}>
        {checked ? (
          <Svg width={14} height={14} viewBox="0 0 24 24">
            <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={theme.onPrimary} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        ) : null}
      </View>
      <Text style={[styles.label, { color: checked && strike ? theme.muted : theme.ink }, checked && strike ? styles.struck : null]}>{label}</Text>
      {detail ? <Text style={{ color: theme.muted, fontVariant: ['tabular-nums'] }}>{detail}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  box: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: 'rgba(255,255,255,0.32)', alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, minWidth: 0, fontSize: 15.5, fontWeight: '600' },
  struck: { textDecorationLine: 'line-through' },
});
