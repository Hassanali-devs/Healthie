import { useLocalSearchParams } from 'expo-router';
import { formatDayMonth, todayISO } from '../data/dates';

/** The day a log page writes to: `?date=` when that day is over, otherwise today. */
export function useLogDate() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const past = date && date < todayISO() ? date : null;
  return {
    /** Null when the page logs for today. */
    past,
    /** Call it when saving, so a page left open overnight saves to the new day. */
    logDate: () => past ?? todayISO(),
    /** Names the day when it is not today. */
    dated: (label: string) => (past ? `${label} · ${formatDayMonth(past)}` : label),
  };
}
