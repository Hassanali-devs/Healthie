import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { useUiStore } from '@/src/state/ui';
import { Button, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function Filters() {
  const theme = useTheme();
  const equipment = useUiStore((state) => state.equipment);
  const muscle = useUiStore((state) => state.muscle);
  const setEquipment = useUiStore((state) => state.setEquipment);
  const setMuscle = useUiStore((state) => state.setMuscle);
  return (
    <Screen footer={<Button label="Show results" onPress={() => router.back()} />}>
      <StackHeader title="Filters" />
      <Title>Narrow the library</Title>
      {['any', 'dumbbells', 'barbell', 'machines', 'bodyweight', 'bands'].map((item) => (
        <Pressable key={item} accessibilityRole="button" onPress={() => setEquipment(item)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: equipment === item ? theme.primary : theme.ink }}>{item}</Text>
        </Pressable>
      ))}
      <Text style={{ color: theme.muted, marginTop: 12 }}>Muscle</Text>
      {['any', 'Quads', 'Chest', 'Back', 'Glutes', 'Core', 'Shoulders'].map((item) => (
        <Pressable key={item} accessibilityRole="button" onPress={() => setMuscle(item)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: muscle === item ? theme.primary : theme.ink }}>{item}</Text>
        </Pressable>
      ))}
      <Button label="Reset" variant="soft" onPress={() => { setEquipment('any'); setMuscle('any'); }} />
    </Screen>
  );
}
