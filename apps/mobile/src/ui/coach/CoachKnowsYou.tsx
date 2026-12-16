import { ScrollView, Text, View } from 'react-native';
import { useTheme } from '@/src/ui/theme';

export function CoachKnowsYou({
  chips,
  memoryCount,
}: {
  chips: string[];
  memoryCount: number;
}) {
  const theme = useTheme();
  if (!chips.length) return null;
  return (
    <View style={{ marginBottom: 10, width: '100%' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>KNOWS YOU</Text>
        <Text style={{ color: theme.muted, fontSize: 11 }}>{memoryCount} memories</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ width: '100%' }} contentContainerStyle={{ gap: 8 }}>
        {chips.map((chip) => (
          <View
            key={chip}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 999,
              backgroundColor: theme.card,
              borderWidth: 1,
              borderColor: 'rgba(200,255,50,0.14)',
            }}
          >
            <Text style={{ color: theme.ink, fontSize: 12, fontWeight: '700' }}>{chip}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
