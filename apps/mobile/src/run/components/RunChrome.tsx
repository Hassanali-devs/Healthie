import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FlexHeaderLogo } from '@/src/brand';
import { Icon } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export function RunChrome({
  title,
  right,
  onBack,
}: {
  title: string;
  right?: ReactNode;
  onBack?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.left}>
        {onBack ? (
          <PressScale accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={styles.circle}>
            <Icon name="back" color={theme.ink} size={18} />
          </PressScale>
        ) : (
          <FlexHeaderLogo height={28} flush />
        )}
        <View style={[styles.divider, { backgroundColor: theme.divider }]} />
        <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 16 }}>{title}</Text>
      </View>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

export function RunIconButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.circle}>
      {children}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  divider: {
    width: 1,
    height: 18,
  },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6,9,10,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
});
