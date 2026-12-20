import type { TrainingCalendar } from '@flex/fitness-engine';
import { create } from 'zustand';
import { loadTrainingCalendar } from '../data/calendar';
import { refreshNudges, type Db, type Profile } from '../data/db';
import { refreshHomeWidgets } from '../widgets/sync';

/** The shared training calendar. Null until a member is signed in and loaded. */
export const useTraining = create<{ calendar: TrainingCalendar | null }>(() => ({ calendar: null }));

/** Screens that show the plan call this on focus, so a finished workout or run shows up everywhere. */
export async function refreshTraining(db: Db, userId: string): Promise<void> {
  useTraining.setState({ calendar: await loadTrainingCalendar(db, userId) });
}

/** Saves a change to the plan and carries it to every screen, the widget and the reminders. */
export async function changePlan(db: Db, userId: string, profile: Profile | null, save: () => Promise<void>): Promise<void> {
  await save();
  await refreshTraining(db, userId);
  void refreshHomeWidgets(db, userId, profile);
  void refreshNudges(db, userId);
}
