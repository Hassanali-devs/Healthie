import { EXERCISES } from '@formiq/fitness-engine';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Text, TextInput, View } from 'react-native';
import { useUiStore } from '@/src/state/ui';
import { Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { exerciseStill } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

export default function Library() {
  const theme = useTheme();
  const equipment = useUiStore((state) => state.equipment);
  const muscle = useUiStore((state) => state.muscle);
  const [query, setQuery] = useState('');
  const results = EXERCISES.filter((exercise) => {
    const matchesQuery = exercise.name.toLowerCase().includes(query.trim().toLowerCase());
    const matchesEquipment = equipment === 'any' || exercise.equipment.includes(equipment as never);
    const matchesMuscle = muscle === 'any' || exercise.primaryMuscle === muscle;
    return matchesQuery && matchesEquipment && matchesMuscle;
  });
  return (
    <Screen>
      <StackHeader title="Library" right={<Pressable accessibilityRole="button" onPress={() => router.push('/exercise/filters')}><Text style={{ color: theme.primary }}>Filter</Text></Pressable>} />
      <Title subtitle="Real movement stills. Licensed demo video is not attached.">Exercises</Title>
      <TextInput accessibilityLabel="Search exercises" value={query} onChangeText={setQuery} placeholder="Search" placeholderTextColor={theme.muted} style={{ minHeight: 48, borderRadius: 14, backgroundColor: theme.input, color: theme.ink, paddingHorizontal: 14, marginBottom: 12 }} />
      {results.length === 0 ? <Text style={{ color: theme.muted }}>No exercises match.</Text> : null}
      {results.map((exercise) => (
        <Pressable key={exercise.id} accessibilityRole="button" onPress={() => router.push(`/exercise/${exercise.id}`)}>
          <Card>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <Image
                source={exerciseStill(exercise.name, exercise.primaryMuscle)}
                style={{ width: 64, height: 64, borderRadius: 16 }}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: theme.ink, fontWeight: '700' }}>{exercise.name}</Text>
                <Text style={{ color: theme.muted, marginTop: 4 }}>{exercise.primaryMuscle} · {exercise.equipment.join(', ')}</Text>
              </View>
            </View>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
