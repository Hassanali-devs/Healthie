import { EXERCISES } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useUiStore } from '@/src/state/ui';
import { Button, Screen, Section, StackHeader, Title } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

// Read from the catalog, so every option finds something.
const EQUIPMENT = ['any', ...new Set(EXERCISES.flatMap((exercise) => exercise.equipment))];
const MUSCLES = ['any', ...[...new Set(EXERCISES.map((exercise) => exercise.primaryMuscle))].sort()];

export default function Filters() {
  const equipment = useUiStore((state) => state.equipment);
  const muscle = useUiStore((state) => state.muscle);
  const setEquipment = useUiStore((state) => state.setEquipment);
  const setMuscle = useUiStore((state) => state.setMuscle);
  const count = EXERCISES.filter(
    (exercise) => (equipment === 'any' || exercise.equipment.includes(equipment as never)) && (muscle === 'any' || exercise.primaryMuscle === muscle),
  ).length;
  return (
    <Screen footer={<Button label={count ? `Show ${count} exercise${count === 1 ? '' : 's'}` : 'No exercises match'} onPress={() => router.dismissTo('/exercise/library')} disabled={!count} />}>
      <StackHeader title="Filters" />
      <Title>Narrow the library</Title>
      <Section title="Equipment" />
      <Options options={EQUIPMENT} value={equipment} onChange={setEquipment} />
      <Section title="Muscle" />
      <Options options={MUSCLES} value={muscle} onChange={setMuscle} />
      <Button label="Reset" variant="soft" onPress={() => { setEquipment('any'); setMuscle('any'); }} disabled={equipment === 'any' && muscle === 'any'} />
    </Screen>
  );
}

function Options({ options, value, onChange }: { options: string[]; value: string; onChange: (next: string) => void }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
      {options.map((option) => {
        const selected = option === value;
        return (
          <PressScale
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            sense="select"
            onPress={() => onChange(option)}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 999, backgroundColor: selected ? theme.primary : theme.card }}
          >
            <Text style={{ color: selected ? theme.onPrimary : theme.ink, fontWeight: '700' }}>{option.charAt(0).toUpperCase() + option.slice(1)}</Text>
          </PressScale>
        );
      })}
    </View>
  );
}
