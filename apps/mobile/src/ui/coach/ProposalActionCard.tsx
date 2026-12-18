import { Text, View } from 'react-native';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export type CoachActionCard = {
  id: string;
  type: string;
  title: string;
  rationale: string;
  payload?: Record<string, unknown>;
};

export function ProposalActionCard({
  action,
  onPress,
}: {
  action: CoachActionCard;
  onPress: () => void;
}) {
  const theme = useTheme();
  const eyebrow =
    action.type === 'adjust-session' || action.type === 'weekly' || action.type === 'adjust-diet'
      ? 'PROPOSAL'
      : action.type === 'log-meal' || action.type === 'open-diet'
        ? 'FUEL'
        : action.type === 'open-recovery'
          ? 'RECOVERY'
          : action.type === 'open-health'
            ? 'HEALTH'
            : 'ACTION';

  return (
    <PressScale
      accessibilityRole="button"
      onPress={onPress}
      style={{
        backgroundColor: theme.card,
        borderRadius: 24,
        padding: 16,
        borderWidth: 1,
        borderColor: 'rgba(200,255,50,0.18)',
        marginTop: 8,
      }}
    >
      <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>{eyebrow}</Text>
      <Text style={{ color: theme.ink, fontSize: 18, fontWeight: '800', marginTop: 6, letterSpacing: -0.3 }}>
        {action.title}
      </Text>
      <View
        style={{
          marginTop: 12,
          alignSelf: 'flex-start',
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 999,
          backgroundColor: theme.primarySoft,
        }}
      >
        <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 13 }}>
          {action.type === 'adjust-session' || action.type === 'weekly' || action.type === 'adjust-diet'
            ? 'Review proposal'
            : 'Open'}
        </Text>
      </View>
    </PressScale>
  );
}
