import { Alert } from 'react-native';
import { discardSession, getActiveSession, startSession } from '@/src/data/db';
import { openSession } from './session';

type Db = Parameters<typeof startSession>[0];
type Workout = { label: string; exerciseIds: string[]; localDate: string };

/** Starts a workout. Only one can be open, so a different one in progress is named before anything happens to it. */
export async function startWorkout(db: Db, userId: string, workout: Workout): Promise<void> {
  const start = async () => {
    const session = await startSession(db, userId, workout.label, workout.exerciseIds, workout.localDate);
    openSession(session.id);
  };
  const active = await getActiveSession(db, userId);
  if (!active) return start();
  if (active.label === workout.label) return openSession(active.id);
  Alert.alert('Workout in progress', `“${active.label}” is still open.`, [
    { text: 'Resume it', onPress: () => openSession(active.id) },
    {
      text: `Discard it and start ${workout.label}`,
      style: 'destructive',
      onPress: () => void discardSession(db, active.id).then(start),
    },
    { text: 'Cancel', style: 'cancel' },
  ]);
}
