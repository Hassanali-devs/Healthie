import { Text } from 'react-native';
import { useUiStore } from '@/src/state/ui';
import { Button, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function Filters() {
  const theme = useTheme();
  const equipment = useUiStore((state) => state.equipment);
  const muscle = useUiStore((state) => state.muscle);
  const setEquipment = useUiStore((state) => state.setEquipment);
  const setMuscle = useUiStore((state) => state.setMuscle);
  return (
    <Screen>
      <StackHeader title="Filters" />
      <Title>Narrow the library</Title>
      {['any', 'dumbbells', 'barbell', 'kettlebell', 'machines', 'bodyweight', 'bands'].map((item) => (
        <PressScale key={item} accessibilityRole="button" sense="select" onPress={() => setEquipment(item)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: equipment === item ? theme.primary : theme.ink }}>{item}</Text>
        </PressScale>
      ))}
      <Text style={{ color: theme.muted, marginTop: 12 }}>Muscle</Text>
      {['any', 'Quads', 'Chest', 'Back', 'Glutes', 'Core', 'Shoulders'].map((item) => (
        <PressScale key={item} accessibilityRole="button" sense="select" onPress={() => setMuscle(item)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: muscle === item ? theme.primary : theme.ink }}>{item}</Text>
        </PressScale>
      ))}
      <Button label="Reset" variant="soft" onPress={() => { setEquipment('any'); setMuscle('any'); }} />
    </Screen>
  );
}
