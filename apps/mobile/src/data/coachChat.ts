/** The chat with the coach as plain data: its cards, its history, and what leaves the phone. Nothing here touches the device. */
import {
  COACH_WEEKDAYS,
  addDays,
  coachBubbles,
  coachClock,
  describeCoachMove,
  dietDayForWeekday,
  readCoachMove,
  sanitizeProposedActions,
  type CoachClock,
  type CoachContext,
  type CoachFacts,
  type CoachHistoryItem,
  type CoachMoveCard,
  type CoachProposedAction,
  type UnitPrefs,
  type WeeklyDietPlan,
} from '@flex/fitness-engine';
import { formatLongDate, timeZone, weekdayIndex } from './dates';
import type { CoachMessageRow, LogRef, Profile, Targets } from './db';

/** A saved plan that made way for another one, by id. */
type Replaced = { was: string; now: string };

/** What a change to the plan replaced, so it can be put back. */
export type CoachChangeUndo = {
  plan?: Replaced;
  diet?: Replaced;
  targets?: { was: Targets; now: Targets };
  /** What the week was built around before. */
  setup?: Pick<Profile, 'daysPerWeek' | 'sessionMinutes' | 'equipment' | 'limitationTags'>;
};

/** What a tap created, so it can be taken back. */
export type CoachUndo = {
  logs?: LogRef[];
  workoutId?: string;
  runId?: string;
  reminderId?: string;
  change?: CoachChangeUndo;
  /** A change the coach made on its own: undoing it means it's never made again. */
  decisionId?: string;
};

/** A card under a coach message. Saved with the message, so it's still there tomorrow. */
export type CoachCard = {
  id: string;
  type: string;
  title: string;
  payload: Record<string, unknown>;
  status: 'open' | 'done' | 'declined';
  undo?: CoachUndo;
  /** For a change to a plan: the review it opened. */
  proposalId?: string;
};

export type CoachMessageMeta = {
  cards?: CoachCard[];
  /** Things the person might say next. */
  quickReplies?: string[];
  /** Where the facts came from. Never shown; the coach can say so if asked. */
  sources?: { title: string; url: string }[];
};

export type CoachCardView = CoachMoveCard & { href?: string };

/** One reminder the person agreed to. No date means every day. */
export type CoachReminder = { id: string; text: string; hour: number; minute: number; date: string | null };

/** What a voice note says until it has been written out. */
export const VOICE_PLACEHOLDER = 'Voice note';

const LINKS: Record<string, string> = {
  'log-meal': '/nutrition/meal-plan',
  'open-train': '/(tabs)/train',
  'open-diet': '/nutrition/meal-plan',
  'open-recovery': '/recovery',
  'open-health': '/settings/health',
  weekly: '/progress/weekly',
};

const pad = (value: number) => String(value).padStart(2, '0');

/** "2026-12-20 18:05" on this phone's clock. */
export function localStamp(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The local day a message was sent. */
export function messageDay(row: Pick<CoachMessageRow, 'createdAt'>): string {
  return localStamp(new Date(row.createdAt)).slice(0, 10);
}

export function clockNow(now = new Date()): CoachClock {
  const [localDate, localTime] = localStamp(now).split(' ') as [string, string];
  return { localDate, localTime, weekday: COACH_WEEKDAYS[weekdayIndex(localDate)]!, timeZone: timeZone() };
}

/** Keeps the cards this app can really carry out, and puts the dish on "your planned lunch". */
export function cardsFromReply(
  actions: CoachProposedAction[] | undefined,
  diet: WeeklyDietPlan | null,
  today: string,
  /** Supplements the rules allow for them. A supplement card for anything else is dropped. */
  supplements: readonly string[] = [],
): CoachCard[] {
  return sanitizeProposedActions(actions)
    .filter((action) => action.type !== 'suggest-supplement' || supplements.includes(String(action.payload?.supplement)))
    .slice(0, 3)
    .map((action) => {
      let payload = action.payload ?? {};
      if (action.type === 'log-planned-meal' && diet) {
        const slot = dietDayForWeekday(diet, weekdayIndex(today))?.slots.find((item) => item.mealType === payload.mealType);
        if (slot) payload = { ...payload, recipeId: slot.recipeId, servings: slot.servings };
      }
      return { id: action.id, type: action.type, title: action.title, payload, status: 'open' };
    });
}

/** The words on a card, always from its checked numbers and in the person's own units. Null when it can't be read. */
export function viewCard(card: CoachCard, options: { units?: UnitPrefs; hideCalories?: boolean } = {}): CoachCardView | null {
  // A change the coach made on its own, outside the moves the chat coach can make. It's done or undone, never tapped.
  if (card.type === 'coach-update') return { title: card.title, lines: [], cta: '', done: card.title, kind: 'change' };
  const link = LINKS[card.type];
  if (link) {
    const href = typeof card.payload.href === 'string' ? card.payload.href : link;
    return { title: card.title, lines: [], cta: 'Open', done: 'Opened', kind: 'open', href };
  }
  const move = readCoachMove(card.type, card.payload);
  if (!move) return null;
  if (move.type === 'suggest-supplement' && typeof card.payload.why === 'string') {
    const view = describeCoachMove(move, options);
    return { ...view, lines: [card.payload.why, ...view.lines] };
  }
  return { ...describeCoachMove(move, options), ...(move.type === 'open-screen' ? { href: move.href } : {}) };
}

/** A change is decided on its own screen, so its card follows what happened there. */
export function settleCards(rows: CoachMessageRow[], proposals: { id: string; status: string; payload: Record<string, unknown> }[]): CoachMessageRow[] {
  const decided = new Map(proposals.filter((item) => item.status !== 'open').map((item) => [item.id, item]));
  return rows.map((row) => {
    if (!row.meta?.cards?.some((card) => card.proposalId && decided.has(card.proposalId))) return row;
    const cards = row.meta.cards.map((card): CoachCard => {
      const proposal = card.proposalId ? decided.get(card.proposalId) : undefined;
      if (!proposal) return card;
      return proposal.status === 'accepted' ? { ...card, status: 'done', undo: proposal.payload.undo as CoachUndo | undefined } : { ...card, status: 'declined' };
    });
    return { ...row, meta: { ...row.meta, cards } };
  });
}

/** Texts sent this close together were one reply. */
const SAME_REPLY_MS = 5_000;

/** The chat the way the server wants it: oldest first, each with the local time it was sent. */
export function chatHistory(rows: CoachMessageRow[], limit = 30): CoachHistoryItem[] {
  const items: (CoachHistoryItem & { sent: number })[] = [];
  for (const row of rows) {
    const body = row.body.trim();
    if (!body || (row.kind === 'voice' && body === VOICE_PLACEHOLDER)) continue;
    const role = row.role === 'user' ? 'user' : 'coach';
    const sent = new Date(row.createdAt);
    const last = items.at(-1);
    if (last?.role === role && sent.getTime() - last.sent < SAME_REPLY_MS) {
      last.body = `${last.body}\n\n${body}`.slice(0, 1500);
      last.sent = sent.getTime();
    } else {
      items.push({ role, body: body.slice(0, 1500), at: localStamp(sent), sent: sent.getTime() });
    }
  }
  return items.slice(-limit).map(({ sent: _sent, ...item }) => item);
}

/** Cards from the last few days, newest first, and whether they were tapped. */
export function recentCards(rows: CoachMessageRow[], today: string, options: Parameters<typeof viewCard>[1] = {}): CoachFacts['cards'] {
  const since = addDays(today, -3);
  return rows
    .filter((row) => row.meta?.cards?.length && messageDay(row) >= since)
    .flatMap((row) =>
      (row.meta?.cards ?? []).flatMap((card) => {
        const view = viewCard(card, options);
        return view && view.kind !== 'open' ? [{ localDate: messageDay(row), title: view.title, tapped: card.status === 'done' }] : [];
      }),
    )
    .reverse()
    .slice(0, 8);
}

/** Where the facts in the coach's last few messages came from, for when someone asks. */
export function recentSources(rows: CoachMessageRow[]): CoachFacts['sources'] {
  return rows
    .filter((row) => row.role !== 'user' && row.meta?.sources?.length)
    .slice(-4)
    .map((row) => ({ said: row.body.slice(0, 90), from: (row.meta?.sources ?? []).slice(0, 3).map((page) => `${page.title.slice(0, 60)} (${siteOf(page.url)})`) }));
}

function siteOf(url: string): string {
  return /^https?:\/\/(?:www\.)?([^/?#]+)/i.exec(url)?.[1] ?? url.slice(0, 60);
}

/** "Every day at 9:30 pm", "Tomorrow at 7:00 am" */
export function reminderWhen(reminder: Omit<CoachReminder, 'id' | 'text'>, today: string): string {
  const time = coachClock(reminder.hour, reminder.minute);
  if (!reminder.date) return `Every day at ${time}`;
  const day = reminder.date === today ? 'Today' : reminder.date === addDays(today, 1) ? 'Tomorrow' : formatLongDate(reminder.date);
  return `${day} at ${time}`;
}

/** True once a day, for the first time they open the chat before anything has been said. */
export function coachSpeaksFirst(rows: CoachMessageRow[], today: string): boolean {
  const last = rows.at(-1);
  return !last || messageDay(last) < today;
}

/** How long someone would take to type this, shortened so nobody waits for long. */
export function typingMs(text: string): number {
  return Math.min(1800, Math.max(600, text.length * 18));
}

export type ChatRow = {
  message: CoachMessageRow;
  /** Set on the first message of a day: "Today", "Yesterday", "Thursday 17 December". */
  day: string | null;
  /** The last of several texts sent in a row, where the time goes. */
  last: boolean;
  time: string;
};

const IN_A_ROW_MS = 10 * 60_000;

export function layoutChat(rows: CoachMessageRow[], today: string): ChatRow[] {
  const sent = rows.map((row) => new Date(row.createdAt));
  const days = sent.map((date) => localStamp(date).slice(0, 10));
  return rows.map((message, index) => {
    const at = sent[index]!;
    const day = days[index]!;
    const next = rows[index + 1];
    return {
      message,
      day: index > 0 && days[index - 1] === day ? null : dayHeading(day, today),
      last: !next || next.role !== message.role || days[index + 1] !== day || sent[index + 1]!.getTime() - at.getTime() > IN_A_ROW_MS,
      time: coachClock(at.getHours(), at.getMinutes()),
    };
  });
}

function dayHeading(day: string, today: string): string {
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  return formatLongDate(day);
}

/** Openers for someone who doesn't know what to say yet, in their own words. */
export function chatStarters(input: { hour: number; today: 'training' | 'rest' | null; target: string | null; goal: string | null }): string[] {
  const { hour } = input;
  const meal = hour < 10 ? 'breakfast' : hour < 16 ? 'lunch' : 'dinner';
  return [
    input.today === 'training' ? 'What am I training today?' : input.today === 'rest' ? 'What should I do on a rest day?' : 'Where do I start?',
    hour >= 22 || hour < 4 ? 'I’m hungry and it’s late' : `What should I have for ${meal}?`,
    input.target ? `How long until I’m ${input.target}?` : input.goal === 'strength' ? 'How do I get stronger faster?' : 'What should I fix first?',
    'I only have 20 minutes',
  ];
}

/** What the coach says the moment someone finishes signing up. */
export function welcomeTexts(input: {
  name: string | null;
  days: number;
  minutes: number;
  /** "today", "tomorrow" or a weekday. */
  first: { when: string; label: string } | null;
  target: string | null;
  weeks: number | null;
  wroteNote: boolean;
  askAllergies: boolean;
}): string[] {
  const { first, target, weeks } = input;
  const aim = target && weeks ? `We’ve got ${weeks} weeks to get you to ${target}.` : target ? `We’re going for ${target}, one week at a time.` : weeks ? `We’ve got ${weeks} weeks.` : '';
  return [
    `${input.name ? `Hey ${input.name}, I’m` : 'Hey, I’m'} your coach.${input.wroteNote ? ' I read what you told me, so I know what this is about for you.' : ' Good to have you.'}`,
    [
      `Your week’s ready: ${input.days === 1 ? `one session of about ${input.minutes} minutes` : `${input.days} sessions, about ${input.minutes} minutes each`}, with meals to match.`,
      first ? `${first.label} is up first, ${first.when}.` : '',
      aim,
    ]
      .filter(Boolean)
      .join(' '),
    input.askAllergies ? 'Two quick things before we start. Any food you’re allergic to? And does anything hurt when you train?' : 'What time of day do you usually get to train?',
  ];
}

const SNAP_KINDS = new Set(['meal', 'drink', 'packaged_product', 'nutrition_label', 'menu', 'grocery_shelf', 'not_food', 'unclear']);
const SNAP_VERDICTS = new Set(['great', 'ok', 'caution', 'avoid']);

const clip = (value: string | null | undefined, max: number) => (value ? value.slice(0, max) : undefined);
const clipAll = (values: string[] | undefined, count: number, max: number) => values?.filter(Boolean).slice(0, count).map((value) => value.slice(0, max));

/**
 * Exactly what leaves the phone for a reply. Anything that isn't named here stays on it, whatever the context holds.
 * The fields before `clock` are only for servers from before the coach had notes.
 */
export function coachWirePayload(context: CoachContext): Record<string, unknown> {
  const snaps = (context.recentSnaps ?? []).filter((snap) => SNAP_KINDS.has(snap.kind) && SNAP_VERDICTS.has(snap.verdict) && snap.title && snap.localDate);
  return {
    message: context.message.slice(0, 2000),
    completedSessionsThisWeek: context.completedSessionsThisWeek,
    plannedSessionsThisWeek: context.plannedSessionsThisWeek,
    mealsLoggedToday: context.mealsLoggedToday,
    latestCheckIn: context.latestCheckIn,
    conditionHints: clipAll(context.conditionHints, 8, 400),
    medicationNames: clipAll(context.medicationNames, 12, 80),
    displayName: clip(context.displayName, 80),
    goalLabel: clip(context.goalLabel, 40),
    balance: context.balance,
    latestGlucoseLabel: clip(context.latestGlucoseLabel, 40) ?? null,
    latestBpLabel: clip(context.latestBpLabel, 40) ?? null,
    latestSleepLabel: clip(context.latestSleepLabel, 40) ?? null,
    medRhythmToday: context.medRhythmToday,
    experience: clip(context.experience, 40) ?? null,
    daysPerWeek: context.daysPerWeek,
    sessionMinutes: context.sessionMinutes,
    equipment: clipAll(context.equipment, 12, 40),
    limitationTags: clipAll(context.limitationTags, 12, 40),
    allergens: clipAll(context.allergens, 12, 40),
    dietPattern: clip(context.dietPattern, 80),
    todayPlan: context.todayPlan,
    weekPlanSummary: context.weekPlanSummary?.slice(0, 14),
    macrosToday: context.macrosToday,
    waterMlToday: context.waterMlToday,
    activeSessionLabel: clip(context.activeSessionLabel, 80) ?? null,
    recentSessionLabels: clipAll(context.recentSessionLabels, 5, 80),
    activeJourney: context.activeJourney,
    conversationTail: context.conversationTail?.slice(-12).map((item) => ({ role: item.role, body: item.body.slice(0, 500) })),
    memoryNotes: clipAll(context.memoryNotes, 24, 200),
    recentSnaps: snaps.length ? snaps.slice(0, 8).map((snap) => ({ ...snap, title: snap.title.slice(0, 120) })) : undefined,
    hasDietPlan: context.hasDietPlan,
    dietPlanSummary: clip(context.dietPlanSummary, 240) ?? null,
    plannedMealSlotsToday: context.plannedMealSlotsToday,
    matchedMealSlotsToday: context.matchedMealSlotsToday,
    commitments: clipAll(context.commitments, 8, 200),
    followUpsDue: clipAll(context.followUpsDue, 8, 200),
    hideCalories: context.hideCalories,
    suggestedDietSwap: context.suggestedDietSwap,
    clock: context.clock,
    dossier: context.dossier,
    history: context.history,
    supportedActions: context.supportedActions,
    opening: context.opening,
  };
}

/** The reply as separate texts. Servers from before the coach could send several give one block of text. */
export function replyTexts(reply: { message?: unknown; bubbles?: unknown }): string[] {
  const texts = coachBubbles(reply.bubbles);
  return texts.length ? texts : coachBubbles(reply.message);
}
