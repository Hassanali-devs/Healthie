import { EXERCISES } from '@formiq/fitness-engine';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { saveTemplate } from '@/src/data/db';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { Button, Field, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function Builder() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [name, setName] = useState('Custom session');
  const [ids, setIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  return (
    <Screen footer={<Button label="Save template" onPress={async () => {
      if (!db || !account) return;
      if (!name.trim() || ids.length === 0) return setError('Name the session and add at least one exercise.');
      await saveTemplate(db, account.id, name.trim(), ids.map((exerciseId) => ({ exerciseId, sets: 3, repLow: 8, repHigh: 12 })));
      void sense.play('success');
      router.back();
    }} />}>
      <StackHeader title="Builder" />
      <Title subtitle="Order is the order you add them. Remove an exercise before saving if you change your mind.">Build a workout</Title>
      <Field label="Name" value={name} onChangeText={setName} />
      {ids.map((id) => <Text key={id} style={{ color: theme.ink }}>{EXERCISES.find((exercise) => exercise.id === id)?.name}</Text>)}
      {EXERCISES.slice(0, 12).map((exercise) => (
        <PressScale
          key={exercise.id}
          sense="select"
          onPress={() => setIds((current) => current.includes(exercise.id) ? current.filter((item) => item !== exercise.id) : [...current, exercise.id])}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text style={{ color: ids.includes(exercise.id) ? theme.primary : theme.ink }}>{ids.includes(exercise.id) ? 'Remove' : 'Add'} {exercise.name}</Text>
        </PressScale>
      ))}
      {error ? <Text style={{ color: theme.warning }}>{error}</Text> : null}
    </Screen>
  );
}
