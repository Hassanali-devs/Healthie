import { exerciseById } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { listTemplates, type WorkoutTemplate } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { SectionHeader } from '@/src/ui/activity/primitives';
import { RowProgramCard } from '@/src/ui/HeroCard';
import { StaggerItem } from '@/src/ui/motion';
import { sessionStill } from '@/src/ui/photos';

/** The workouts the person built. Nothing until there is one. */
export function YourWorkouts() {
  const { db, account, profile } = useApp();
  const [saved, setSaved] = useState<WorkoutTemplate[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (db && account) void listTemplates(db, account.id).then(setSaved);
    }, [db, account]),
  );

  if (!saved.length) return null;
  return (
    <StaggerItem index={3} style={{ width: '100%', marginBottom: 10 }}>
      <SectionHeader title="Your workouts" />
      {saved.map((template) => {
        const ids = template.items.map((item) => item.exerciseId);
        return (
          <RowProgramCard
            key={template.id}
            title={template.name}
            subtitle={ids.slice(0, 3).map((id) => exerciseById(id)?.name ?? id).join(', ')}
            intensity={`${ids.length} exercise${ids.length === 1 ? '' : 's'}`}
            image={sessionStill(template.name, ids, profile?.sex)}
            onPress={() => router.push(`/workout/custom/${template.id}`)}
          />
        );
      })}
    </StaggerItem>
  );
}
