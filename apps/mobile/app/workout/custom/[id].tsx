import { exerciseById } from '@flex/fitness-engine';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { deleteTemplate, listTemplates, type WorkoutTemplate } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { HeroCard } from '@/src/ui/HeroCard';
import { Button, Screen, Section, StackHeader, Title } from '@/src/ui/kit';
import { StaggerItem } from '@/src/ui/motion';
import { sessionStill } from '@/src/ui/photos';
import { ExercisePreviewCard, startWorkout } from '@/src/ui/workout';

/** About 40 seconds of work a set, plus the rest after it. */
function estimateMinutes(template: WorkoutTemplate): number {
  const seconds = template.items.reduce((sum, item) => sum + item.sets * (40 + (exerciseById(item.exerciseId)?.restSeconds ?? 60)), 0);
  return Math.max(5, Math.round(seconds / 300) * 5);
}

export default function CustomWorkout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, profile } = useApp();
  const [template, setTemplate] = useState<WorkoutTemplate | null | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      void listTemplates(db, account.id).then((rows) => setTemplate(rows.find((row) => row.id === id) ?? null));
    }, [db, account, id]),
  );

  if (!template) {
    return (
      <Screen>
        <StackHeader title="Workout" />
        {template === null ? <Title>That workout was not found.</Title> : null}
      </Screen>
    );
  }

  const exerciseIds = template.items.map((item) => item.exerciseId);
  const minutes = estimateMinutes(template);

  return (
    <Screen
      footer={
        <Button
          label="Start workout"
          onPress={() => {
            if (db && account) void startWorkout(db, account.id, { label: template.name, exerciseIds, localDate: todayISO() });
          }}
        />
      }
    >
      <StackHeader title="Your workout" />
      <StaggerItem index={0}>
        <HeroCard
          title={template.name}
          subtitle={`About ${minutes} min`}
          minutes={minutes}
          level={`${exerciseIds.length} exercise${exerciseIds.length === 1 ? '' : 's'}`}
          image={sessionStill(template.name, exerciseIds, profile?.sex)}
        />
      </StaggerItem>

      <Section title="Exercises" />
      {exerciseIds.map((exerciseId, index) => {
        const exercise = exerciseById(exerciseId);
        return exercise ? (
          <ExercisePreviewCard key={exerciseId} exercise={exercise} index={1 + index} sex={profile?.sex} onPress={() => router.push(`/exercise/${exerciseId}`)} />
        ) : null;
      })}

      <Button label="Edit workout" variant="soft" onPress={() => router.push({ pathname: '/workout/builder', params: { id: template.id } })} />
      <Button
        label="Delete workout"
        variant="light"
        onPress={() =>
          Alert.alert('Delete this workout?', 'Sessions you already finished stay in your history.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: async () => {
                if (!db || !account) return;
                await deleteTemplate(db, account.id, template.id);
                router.back();
              },
            },
          ])
        }
      />
    </Screen>
  );
}
