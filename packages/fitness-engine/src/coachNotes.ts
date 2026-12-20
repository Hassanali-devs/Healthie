/*
 * The messages Flex Coach starts on its own, and when. Each one lands in the chat and as a notification.
 * At most three a day, never in quiet hours, and each kind can be turned off.
 */

export type CoachNoteKind = 'morning' | 'after' | 'missed' | 'changes' | 'weighIn' | 'weekly';

/** A day as the schedule sees it. */
export type NoteDay = {
  date: string;
  /** 0 = Monday. */
  weekday: number;
  /** The planned session's name, or null on a rest day. */
  session: string | null;
  sessionDone: boolean;
  /** The planned run, such as "Easy Run, 4 km". */
  run: string | null;
};

export type CoachNotesInput = {
  /** Local date and minutes since midnight. */
  now: { date: string; minutes: number };
  /** Today first, then the days after it. */
  days: NoteDay[];
  muted: CoachNoteKind[];
  morningAt: { hour: number; minute: number };
  quiet: { start: string; end: string };
  name: string | null;
  /** Weekly weigh-in reminders only come with a weight goal. */
  weightGoal: boolean;
  lastWeighIn: string | null;
  /** Messages the coach already started on each day, such as after a run or a plan change. */
  sentByDay: Record<string, number>;
};

export type PlannedNote = { key: string; kind: CoachNoteKind; date: string; minutes: number; title: string; body: string };

export const COACH_NOTES_PER_DAY = 3;
const MISSED_AT = 19 * 60 + 30;
const WEEKLY_AT = 18 * 60;
const WEIGH_IN_DELAY = 15;
/** When the same day has more than fit, these go first. */
const PRIORITY: CoachNoteKind[] = ['weekly', 'morning', 'missed', 'weighIn'];

function minutesOf(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : null;
}

export function inQuietMinutes(minutes: number, quiet: { start: string; end: string }): boolean {
  const start = minutesOf(quiet.start);
  const end = minutesOf(quiet.end);
  if (start === null || end === null || start === end) return false;
  return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}

const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY_MS);

export function morningText(day: NoteDay, name: string | null): string {
  const hello = name ? `Morning ${name}. ` : 'Morning. ';
  if (day.session) return `${hello}${day.session} today${day.run ? `, plus ${day.run}` : ''}. I’ll check in after.`;
  if (day.run) return `${hello}${day.run} today. Start easy, the first 10 minutes set the tone.`;
  return `${hello}Rest day. A walk, water and good food are all the plan asks today.`;
}

export function planCoachNotes(input: CoachNotesInput): PlannedNote[] {
  const { now, muted, quiet, name } = input;
  const wanted = (kind: CoachNoteKind) => !muted.includes(kind);
  const morning = input.morningAt.hour * 60 + input.morningAt.minute;
  const quietEnd = minutesOf(quiet.end);
  const notes: PlannedNote[] = [];

  for (const day of input.days) {
    const today = day.date === now.date;
    const add = (kind: CoachNoteKind, minutes: number, title: string, body: string) => {
      if (today && minutes <= now.minutes) return;
      notes.push({ key: `${kind}:${day.date}`, kind, date: day.date, minutes, title, body });
    };

    if (wanted('morning')) {
      // A morning that falls in quiet hours waits for them to end.
      const at = inQuietMinutes(morning, quiet) && quietEnd !== null ? quietEnd : morning;
      add('morning', at, 'Your coach', morningText(day, name));
    }
    if (wanted('missed') && day.session && !day.sessionDone) {
      add('missed', MISSED_AT, 'Your coach', `Didn’t get to ${day.session} today? No stress. Open FLEX and I’ll find it a new day.`);
    }
    if (wanted('weekly') && day.weekday === 6) {
      add('weekly', WEEKLY_AT, 'Your week with FLEX', 'Your Sunday review is ready: how the week went and what’s next.');
    }
    if (wanted('weighIn') && input.weightGoal) {
      const due = !input.lastWeighIn || daysBetween(input.lastWeighIn, day.date) >= 7;
      const first = notes.some((note) => note.kind === 'weighIn');
      if (due && !first) add('weighIn', morning + WEIGH_IN_DELAY, 'Weigh-in day', 'Same time, same scale, before breakfast. It keeps the trend honest.');
    }
  }

  const kept: PlannedNote[] = [];
  const byDay = new Map<string, PlannedNote[]>();
  for (const note of notes) {
    if (inQuietMinutes(note.minutes, quiet)) continue;
    byDay.set(note.date, [...(byDay.get(note.date) ?? []), note]);
  }
  for (const [date, list] of byDay) {
    const room = Math.max(0, COACH_NOTES_PER_DAY - (input.sentByDay[date] ?? 0));
    const ranked = [...list].sort((a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind)).slice(0, room);
    kept.push(...ranked);
  }
  return kept.sort((a, b) => a.date.localeCompare(b.date) || a.minutes - b.minutes);
}

/** What the coach says right after a run or a workout. Instant and free: no model needed. */
export function afterSessionText(input: {
  kind: 'run' | 'workout';
  label: string;
  /** Kilometres, for runs. */
  km?: number | null;
  /** True when heart rate stayed easy most of a run. */
  heartEasy?: boolean | null;
  next: string | null;
}): string {
  const done = input.kind === 'run' ? `Nice ${input.km ? `${input.km.toFixed(1)} km` : 'run'}.` : `${input.label}, done.`;
  const heart = input.heartEasy === true ? ' Your heart rate stayed easy the whole way.' : input.heartEasy === false ? ' Your heart rate ran high, so take the next one gently.' : '';
  const next = input.next ? ` Next: ${input.next}.` : ' Tomorrow is rest. Eat well and sleep well.';
  return `${done}${heart}${next}`;
}
