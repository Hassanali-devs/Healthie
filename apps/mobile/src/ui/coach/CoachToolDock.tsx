import { Text, View } from 'react-native';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export type CoachTool = {
  id: string;
  label: string;
  onPress: () => void;
};

export function CoachToolDock({ tools }: { tools: CoachTool[] }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
      {tools.map((tool) => (
        <PressScale
          key={tool.id}
          accessibilityRole="button"
          onPress={tool.onPress}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderRadius: 18,
            backgroundColor: theme.card,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.06)',
            minWidth: '30%',
            flexGrow: 1,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 13 }}>{tool.label}</Text>
        </PressScale>
      ))}
    </View>
  );
}
