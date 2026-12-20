import {
  addDays,
  afterSessionText,
  inQuietMinutes,
  planCoachNotes,
  runLabel,
  scheduledDay,
  trainingStatus,
  trainingTally,
  weekdayOf,
  weeklyReviewTexts,
  type CoachNoteKind,
  type NoteDay,
} from '@flex/fitness-engine';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { listRunHeart, listRuns } from '@/src/run/db';
import { createId } from './auth';
import { buildCoachContext } from './buildCoachContext';
import { loadTrainingCalendar } from './calendar';
import { getCoachSettings, listDecisions } from './coachCare';
import { cardsFromReply, type CoachMessageMeta } from './coachChat';
import { askCoach } from './coachClient';
import { coachAiAllowed } from './coachConsent';
import { applyCoachMemoryUpdates } from './coachMemory';
import { todayISO } from './dates';
import { addMessage, getCurrentPlan, getNotificationPrefs, getProfile, listMessages, listWeights, type Db, type Profile } from './db';
import { COACH_REMINDER_PREFIX } from './notifications';

/*
 * The coach speaks first. Each message is planned at the last app open, set as a local notification,
 * and filed into the chat at its time, the next time the app is open. Same replay idea as the inbox.
 */

/** Starts with the reminder prefix, so a tap opens the chat and nudge resyncs leave these alone. */
export const COACH_NOTE_PREFIX = `${COACH_REMINDER_PREFIX}note.`;
/** A message that came due while the app stayed closed this long is no longer news. */
const STALE_MS = 18 * 3_600_000;
const PLAN_DAYS = 7;

type NoteRow = { note_key: string; kind: CoachNoteKind; local_date: string; due_at: string; title: string; body: string; state: string };

const localMinutes = (date: Date) => date.getHours() * 60 + date.getMinutes();
function atLocal(date: string, minutes: number): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1, Math.floor(minutes / 60), minutes % 60);
}

let running: Promise<void> | null = null;

/** Files what came due, then plans and schedules what's next. One at a time. */
export function syncCoachNotes(db: Db, userId: string, now = new Date()): Promise<void> {
  if (running) return running;
  running = (async () => {
    const profile = await getProfile(db, userId);
    if (!profile?.onboardingComplete) return;
    await fileDueNotes(db, userId, profile, now);
    await planNotes(db, userId, profile, now);
  })()
    .catch(() => undefined)
    .finally(() => {
      running = null;
    });
  return running;
}

async function fileDueNotes(db: Db, userId: string, profile: Profile, now: Date): Promise<void> {
  const due = await db.getAllAsync<NoteRow>(
    `SELECT note_key, kind, local_date, due_at, title, body, state FROM coach_notes WHERE user_id = ? AND state = 'planned' AND due_at <= ? ORDER BY due_at`,
    userId,
    now.toISOString(),
  );
  if (!due.length) return;
  const calendar = await loadTrainingCalendar(db, userId);
  for (const note of due) {
    const mark = (state: string) => db.runAsync('UPDATE coach_notes SET state = ? WHERE user_id = ? AND note_key = ?', state, userId, note.note_key);
    if (now.getTime() - Date.parse(note.due_at) > STALE_MS) {
      await mark('expired');
      continue;
    }
    // The session got done after the note was planned.
    if (note.kind === 'missed' && trainingStatus(calendar, note.local_date) === 'done') {
      await mark('skipped');
      continue;
    }
    const { texts, meta } = await writeNote(db, userId, profile, note);
    for (const [index, body] of texts.entries()) {
      const last = index === texts.length - 1;
      await addMessage(db, userId, 'coach', body, { createdAt: new Date(Date.parse(note.due_at) + index).toISOString(), meta: last ? meta : null });
    }
    await mark('filed');
  }
}

/** The morning message and the Sunday review are written by the AI coach when they allowed it; the rest are templates. */
type Written = { texts: string[]; meta: CoachMessageMeta | null };

async function writeNote(db: Db, userId: string, profile: Profile, note: NoteRow): Promise<Written> {
  if (note.kind === 'weekly') {
    const facts = await weeklyReview(db, userId, profile, note.local_date);
    const ai = await aiTexts(db, userId, profile, `It’s Sunday evening. Give me my weekly review in your own words, short, from these facts: ${facts.join(' ')}`);
    return ai ?? { texts: facts, meta: { quickReplies: ['Sounds good', 'Make next week easier', 'I want more'] } };
  }
  if (note.kind === 'morning') return (await aiTexts(db, userId, profile, 'Good morning')) ?? { texts: [note.body], meta: null };
  return { texts: [note.body], meta: null };
}

async function aiTexts(db: Db, userId: string, profile: Profile, message: string): Promise<Written | null> {
  if ((await coachAiAllowed(db, userId)) !== true) return null;
  try {
    const [plan, messages] = await Promise.all([getCurrentPlan(db, userId), listMessages(db, userId, 30)]);
    const { context, diet, supplements } = await buildCoachContext({ db, userId, message, profile, plan, messages, opening: true });
    const answer = await askCoach(context, { remote: true });
    if (answer.onPhone || !answer.texts.length) return null;
    await applyCoachMemoryUpdates(db, userId, answer.memoryUpdates, answer.forget);
    const cards = cardsFromReply(answer.actions, diet, todayISO(), supplements);
    const meta = cards.length || answer.quickReplies.length ? { cards, quickReplies: answer.quickReplies } : null;
    return { texts: answer.texts, meta };
  } catch {
    return null;
  }
}

async function planNotes(db: Db, userId: string, profile: Profile, now: Date): Promise<void> {
  const today = todayISO(now);
  const [settings, prefs, calendar, weights, sent] = await Promise.all([
    getCoachSettings(db, userId),
    getNotificationPrefs(db, userId),
    loadTrainingCalendar(db, userId),
    listWeights(db, userId),
    db.getAllAsync<{ local_date: string; count: number }>(
      `SELECT local_date, COUNT(*) AS count FROM coach_notes WHERE user_id = ? AND state = 'filed' AND local_date >= ? GROUP BY local_date`,
      userId,
      today,
    ),
  ]);
  const days: NoteDay[] = Array.from({ length: PLAN_DAYS }, (_, index) => {
    const date = addDays(today, index);
    const day = scheduledDay(calendar, date);
    const run = calendar.plannedRuns.find((item) => item.date === date);
    return {
      date,
      weekday: weekdayOf(date),
      session: day?.kind === 'training' ? day.label : null,
      sessionDone: trainingStatus(calendar, date) === 'done',
      run: run ? runLabel(run) : null,
    };
  });
  const latest = weights.at(-1);
  const current = latest?.weightKg ?? profile.weightKg;
  const weightGoal = !!(profile.targetWeightKg && current && Math.abs(profile.targetWeightKg - current) >= 0.5);
  const notes = planCoachNotes({
    now: { date: today, minutes: localMinutes(now) },
    days,
    muted: settings.muted,
    morningAt: settings.morningAt,
    quiet: { start: prefs.quietStart, end: prefs.quietEnd },
    name: profile.displayName?.trim().split(/\s+/)[0] || null,
    weightGoal,
    lastWeighIn: latest?.localDate ?? null,
    sentByDay: Object.fromEntries(sent.map((row) => [row.local_date, row.count])),
  });

  await db.runAsync(`DELETE FROM coach_notes WHERE user_id = ? AND state = 'planned'`, userId);
  for (const note of notes) {
    await db.runAsync(
      `INSERT OR IGNORE INTO coach_notes (user_id, note_key, kind, local_date, due_at, title, body, state) VALUES (?, ?, ?, ?, ?, ?, ?, 'planned')`,
      userId,
      note.key,
      note.kind,
      note.date,
      atLocal(note.date, note.minutes).toISOString(),
      note.title,
      note.body,
    );
  }
  await scheduleNotes(db, userId);
}

/** Lines the phone's notifications up with the planned notes. Nothing is scheduled without permission. */
async function scheduleNotes(db: Db, userId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (identifier.startsWith(COACH_NOTE_PREFIX)) await Notifications.cancelScheduledNotificationAsync(identifier);
  }
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  const rows = await db.getAllAsync<NoteRow>(
    `SELECT note_key, kind, local_date, due_at, title, body, state FROM coach_notes WHERE user_id = ? AND state = 'planned' AND due_at > ?`,
    userId,
    new Date().toISOString(),
  );
  for (const row of rows) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${COACH_NOTE_PREFIX}${row.note_key}`,
      content: { title: row.title, body: row.body, data: { userId, kind: 'coach-note' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(row.due_at) },
    });
  }
}

/** Counts a message the coach just started (after a session or a plan change), so the day stays within its limit. */
async function recordSent(db: Db, userId: string, kind: CoachNoteKind, body: string, now: Date): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO coach_notes (user_id, note_key, kind, local_date, due_at, title, body, state) VALUES (?, ?, ?, ?, ?, 'Your coach', ?, 'filed')`,
    userId,
    `${kind}:${now.toISOString()}:${createId()}`,
    kind,
    todayISO(now),
    now.toISOString(),
    body,
  );
}

/** True when the coach may start one more message today. */
async function roomToday(db: Db, userId: string, now: Date): Promise<boolean> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM coach_notes WHERE user_id = ? AND state = 'filed' AND local_date = ?`,
    userId,
    todayISO(now),
  );
  return (row?.count ?? 0) < 3;
}

/**
 * Right after a run or workout: how it went and what's next, in the chat. Instant and free.
 * No notification: they're in the app.
 */
export async function coachAfterSession(db: Db, userId: string, kind: 'run' | 'workout', now = new Date()): Promise<boolean> {
  const settings = await getCoachSettings(db, userId);
  if (settings.muted.includes('after') || !(await roomToday(db, userId, now))) return false;
  const [calendar, profile] = await Promise.all([loadTrainingCalendar(db, userId), getProfile(db, userId)]);
  const today = todayISO(now);
  const tomorrow = addDays(today, 1);
  const day = scheduledDay(calendar, tomorrow);
  const run = calendar.plannedRuns.find((item) => item.date === tomorrow);
  const next = day?.kind === 'training' ? `${day.label} tomorrow` : run ? `${runLabel(run)} tomorrow` : null;

  let body: string;
  if (kind === 'run') {
    const [last] = await listRuns(db, userId, 1);
    if (!last || last.status !== 'finished') return false;
    const heart = last.avgHr ? await listRunHeart(db, last.id) : [];
    const age = profile?.ageYears ?? 35;
    const easyTop = (208 - 0.7 * age) * 0.8;
    const easyType = !last.runType || ['easy-run', 'recovery-run', 'walk-run', 'power-walk', 'incline-walk', 'long-run'].includes(last.runType);
    const heartEasy = heart.length >= 5 && easyType ? heart.filter((sample) => sample.bpm > easyTop).length / heart.length <= 0.25 : null;
    body = afterSessionText({ kind, label: last.title, km: last.distanceM >= 200 ? last.distanceM / 1000 : null, heartEasy, next });
  } else {
    const done = calendar.workouts.filter((item) => item.date === today).at(-1);
    if (!done) return false;
    body = afterSessionText({ kind, label: done.label, next });
  }
  await addMessage(db, userId, 'coach', body);
  await recordSent(db, userId, 'after', body, now);
  return true;
}

/** A plan change the coach just made: the chat already has it; this adds the notification, within the day's limit. */
export async function notifyCoachChange(db: Db, userId: string, body: string, now = new Date()): Promise<void> {
  const [settings, prefs] = await Promise.all([getCoachSettings(db, userId), getNotificationPrefs(db, userId)]);
  if (settings.muted.includes('changes') || !(await roomToday(db, userId, now))) return;
  await recordSent(db, userId, 'changes', body, now);
  if (Platform.OS === 'web' || inQuietMinutes(localMinutes(now), { start: prefs.quietStart, end: prefs.quietEnd })) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.scheduleNotificationAsync({
    identifier: `${COACH_NOTE_PREFIX}change.${now.getTime()}`,
    content: { title: 'Your coach updated your plan', body, data: { userId, kind: 'coach-note' } },
    trigger: null,
  });
}

/** The week in a few lines: sessions, runs, weight, what the coach changed, and what's next. */
export async function weeklyReview(db: Db, userId: string, profile: Profile, today = todayISO()): Promise<string[]> {
  const [calendar, runs, weights, decisions] = await Promise.all([loadTrainingCalendar(db, userId), listRuns(db, userId, 30), listWeights(db, userId), listDecisions(db, userId, 30)]);
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
  const tally = trainingTally(calendar, week);
  const weekRuns = runs.filter((run) => run.status === 'finished' && week.includes(run.localDate));
  const before = [...weights].reverse().find((row) => row.localDate < week[0]!);
  const latest = weights.at(-1);
  const changed = decisions.filter((row) => row.status === 'applied' && row.rule !== 'setup' && week.includes(todayISO(new Date(row.createdAt))));
  const tomorrow = addDays(today, 1);
  const next = scheduledDay(calendar, tomorrow);
  const run = calendar.plannedRuns.find((item) => item.date === tomorrow);
  const nextUp = next?.kind === 'training' ? `${next.label} tomorrow` : run ? `${runLabel(run)} tomorrow` : null;
  return weeklyReviewTexts(
    {
      runs: weekRuns.length,
      runKm: weekRuns.reduce((sum, item) => sum + item.distanceM, 0) / 1000,
      workoutsDone: tally.workouts,
      workoutsPlanned: tally.planned,
      weightChangeKg: before && latest && latest.localDate >= week[0]! ? latest.weightKg - before.weightKg : null,
      changes: changed.map((row) => row.reason.split(/(?<=\.)\s/)[0] ?? row.reason),
    },
    { name: profile.displayName?.trim().split(/\s+/)[0] || null, nextUp },
  );
}

