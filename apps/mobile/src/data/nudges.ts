/** The daily nudges FLEX sends, shared by the scheduler and the bell's inbox. Pure, so it can be tested without a device. */
export type NudgeKind = 'workouts' | 'meals' | 'health';

export type NudgePrefs = Record<NudgeKind, boolean> & {
  quietStart: string;
  quietEnd: string;
};

export type Nudge = {
  id: string;
  kind: NudgeKind;
  title: string;
  body: string;
  hour: number;
  minute: number;
  /** Its icon in the inbox. */
  tone: 'workouts' | 'fuel' | 'heart' | 'sleep' | 'steps';
  /** Where tapping it in the inbox leads. */
  href: string;
  /** Sent only while planned meals are still unmatched that day. */
  needsDietGap?: boolean;
};

export const NUDGES: readonly Nudge[] = [
  {
    id: 'flex.health.sleep',
    kind: 'health',
    title: 'Sleep log',
    body: 'How many hours did you sleep last night?',
    hour: 8,
    minute: 0,
    tone: 'sleep',
    href: '/health/sleep',
  },
  {
    id: 'flex.workouts.morning',
    kind: 'workouts',
    title: 'Train today?',
    body: 'Open FLEX when you’re ready.',
    hour: 9,
    minute: 0,
    tone: 'workouts',
    href: '/(tabs)/train',
  },
  {
    id: 'flex.meals.lunch',
    kind: 'meals',
    title: 'Fuel check',
    body: 'Snap or log a meal when you can — nothing counts until you confirm.',
    hour: 12,
    minute: 30,
    tone: 'fuel',
    href: '/snap',
  },
  {
    id: 'flex.health.midday',
    kind: 'health',
    title: 'Health habit',
    body: 'After eating, a short walk is a lifestyle nudge — not a medical reading.',
    hour: 13,
    minute: 15,
    tone: 'steps',
    href: '/progress/activity',
  },
  {
    id: 'flex.meals.diet_followup',
    kind: 'meals',
    title: 'Diet plan gap',
    body: 'Planned meals still unmatched today — open Diet plan and log or swap.',
    hour: 15,
    minute: 0,
    tone: 'fuel',
    href: '/nutrition/meal-plan',
    needsDietGap: true,
  },
  {
    id: 'flex.meals.evening',
    kind: 'meals',
    title: 'Evening plate?',
    body: 'A quick log keeps today’s balance honest.',
    hour: 18,
    minute: 30,
    tone: 'fuel',
    href: '/nutrition/diary',
  },
  {
    id: 'flex.health.meds',
    kind: 'health',
    title: 'Meds rhythm?',
    body: 'Optional check-in for timing habits only — FLEX never doses or changes meds.',
    hour: 20,
    minute: 0,
    tone: 'heart',
    href: '/health/meds',
  },
];

function parseHourMinute(clock: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

/** Quiet hours as minutes-from-midnight; supports overnight ranges. */
export function inQuietHours(nowMinutes: number, quietStart: string, quietEnd: string): boolean {
  const start = parseHourMinute(quietStart);
  const end = parseHourMinute(quietEnd);
  if (!start || !end) return false;
  const s = start.hour * 60 + start.minute;
  const e = end.hour * 60 + end.minute;
  if (s === e) return false;
  if (s < e) return nowMinutes >= s && nowMinutes < e;
  return nowMinutes >= s || nowMinutes < e;
}

/** The nudges these preferences allow on any given day. */
export function activeNudges(prefs: NudgePrefs): Nudge[] {
  return NUDGES.filter((nudge) => prefs[nudge.kind] && !inQuietHours(nudge.hour * 60 + nudge.minute, prefs.quietStart, prefs.quietEnd));
}

/** Every nudge that came due after `from`, up to and including `to`, in local time, oldest first. */
export function dueNudges(prefs: NudgePrefs, from: Date, to: Date): { nudge: Nudge; at: Date }[] {
  const active = activeNudges(prefs);
  const due: { nudge: Nudge; at: Date }[] = [];
  for (let day = new Date(from.getFullYear(), from.getMonth(), from.getDate()); day <= to; day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)) {
    for (const nudge of active) {
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), nudge.hour, nudge.minute);
      if (at > from && at <= to) due.push({ nudge, at });
    }
  }
  return due;
}
