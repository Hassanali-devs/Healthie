import { readCoachMove, sanitizeCoachMessage, type CoachBrief, type WeeklyDietPlan } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { createId } from '@/src/data/auth';
import { buildCoachContext } from '@/src/data/buildCoachContext';
import { VOICE_PLACEHOLDER, cardsFromReply, coachSpeaksFirst, settleCards, typingMs, viewCard, type CoachCard } from '@/src/data/coachChat';
import { askCoach, transcribeCoachAudio, type CoachAnswer } from '@/src/data/coachClient';
import { coachAiAllowed, setCoachAiAllowed } from '@/src/data/coachConsent';
import { setDecisionStatus } from '@/src/data/coachCare';
import { applyCoachMemoryUpdates } from '@/src/data/coachMemory';
import { doCoachMove, undoCoachMove } from '@/src/data/coachMoves';
import { persistCoachVoice } from '@/src/data/coachVoiceFiles';
import { todayISO } from '@/src/data/dates';
import {
  addCoachTexts,
  addMessage,
  addProposal,
  getAccount,
  getTargets,
  listMessages,
  listProposals,
  setMessageBody,
  setMessageMeta,
  type CoachMessageRow,
  type Db,
} from '@/src/data/db';
import { loadCoachBrief } from '@/src/data/loadCoachBrief';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { unitsOf } from '@/src/units/prefs';
import type { VoiceDraft } from './CoachVoiceRecorder';
import type { CardLooks } from './ProposalActionCard';

const PAGE = 60;
/** How much of the chat the coach reads back before answering. */
const HISTORY = 80;
/** People send a thought in pieces, so the coach waits this long for the rest of it. */
const PAUSE_MS = 900;

type Sent = { id: string; body: string };

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Messages saved by old versions can hold the model's raw answer. */
function readable(row: CoachMessageRow): CoachMessageRow {
  if (row.role !== 'coach') return row;
  const body = sanitizeCoachMessage(row.body);
  const scrambled = !body || /proposedActions|followUpQuestions|memoryUpdates|"message"\s*:/.test(body);
  return { ...row, body: scrambled ? 'Sorry, that one got scrambled. Ask me again?' : body };
}

/** The chat with the coach: who said what, who is typing, and what the cards do. */
export function useCoachChat() {
  const { db, account, profile, plan, refresh } = useApp();
  const userId = account?.id;

  const [rows, setRows] = useState<CoachMessageRow[] | null>(null);
  /** Texts that are saved but still being "typed". */
  const [untyped, setUntyped] = useState<string[]>([]);
  const [doing, setDoing] = useState<'typing' | 'listening' | null>(null);
  const [opening, setOpening] = useState(false);
  const [allowed, setAllowed] = useState<boolean | null | undefined>(undefined);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [brief, setBrief] = useState<CoachBrief | null>(null);
  const [caloriesOff, setCaloriesOff] = useState(false);

  /** What has to outlive a render while the coach is answering. */
  const live = useRef({ profile, plan, allowed });
  const talk = useRef({
    rows: [] as CoachMessageRow[],
    limit: PAGE,
    waiting: [] as Sent[],
    working: false,
    sentAt: 0,
    /** Goes up with everything they send. It cuts short what the coach was still typing. */
    turn: 0,
    openedOn: '',
    here: false,
    /** The app was put away while the coach was answering, which can drop the connection. */
    putAway: false,
    tapping: false,
  });

  useEffect(() => {
    live.current = { profile, plan, allowed };
  }, [profile, plan, allowed]);

  const load = useCallback(async () => {
    if (!db || !userId) return;
    const [saved, proposals] = await Promise.all([listMessages(db, userId, talk.current.limit), listProposals(db, userId)]);
    talk.current.rows = settleCards(saved.map(readable), proposals);
    setRows(talk.current.rows);
  }, [db, userId]);

  const ask = useCallback(
    async (message: string, chat: CoachMessageRow[], isOpening = false): Promise<{ answer: CoachAnswer; diet: WeeklyDietPlan | null; day: string; supplements: string[] } | null> => {
      if (!db || !userId) return null;
      const { profile: person, plan: week, allowed: remote } = live.current;
      const { context, diet, supplements } = await buildCoachContext({ db, userId, message, profile: person, plan: week, messages: chat, opening: isOpening });
      const day = context.clock?.localDate ?? todayISO();
      talk.current.putAway = false;
      let answer = await askCoach(context, { remote: remote === true });
      if (answer.onPhone && remote && talk.current.putAway && !isOpening) answer = await askCoach(context, { remote: true });
      return { answer, diet, day, supplements };
    },
    [db, userId],
  );

  /** Saves the answer, then lets it arrive text by text. */
  const deliver = useCallback(
    async ({ answer, diet, day, supplements }: { answer: CoachAnswer; diet: WeeklyDietPlan | null; day: string; supplements: string[] }) => {
      // They may have deleted their account while the coach was typing.
      if (!db || !userId || !(await getAccount(db, userId))) return;
      const { texts, actions, quickReplies, sources, memoryUpdates, forget } = answer;
      await applyCoachMemoryUpdates(db, userId, memoryUpdates, forget);
      const cards = cardsFromReply(actions, diet, day, supplements);
      const ids = await addCoachTexts(db, userId, texts, cards.length || quickReplies.length || sources.length ? { cards, quickReplies, sources } : null);
      const state = talk.current;
      const { turn } = state;
      const arrive = (index: number) => {
        setUntyped(ids.slice(index + 1));
        if (!state.here) return;
        void sense.play('tick');
        AccessibilityInfo.announceForAccessibility(`Your coach: ${texts[index]}`);
      };
      arrive(0);
      await load();
      for (let index = 1; index < ids.length; index += 1) {
        await pause(typingMs(texts[index]!));
        if (!state.here || state.turn !== turn) break;
        arrive(index);
      }
      setUntyped([]);
    },
    [db, userId, load],
  );

  const work = useCallback(async () => {
    const state = talk.current;
    if (!db || !userId || state.working) return;
    state.working = true;
    try {
      while (state.waiting.length) {
        for (let quiet = Date.now() - state.sentAt; quiet < PAUSE_MS; quiet = Date.now() - state.sentAt) await pause(PAUSE_MS - quiet);
        setDoing('typing');
        const asked = state.waiting.splice(0);
        try {
          const chat = (await listMessages(db, userId, HISTORY)).filter((row) => !asked.some((item) => item.id === row.id));
          const said = await ask(asked.map((item) => item.body).join('\n'), chat);
          if (said) await deliver(said);
        } catch {
          await sorry(db, userId);
          await load();
        }
      }
    } finally {
      state.working = false;
      setDoing(null);
    }
  }, [db, userId, ask, deliver, load]);

  /** The coach starts the day's chat, unless they get a word in first. */
  const speakFirst = useCallback(async () => {
    const state = talk.current;
    const today = todayISO();
    if (!db || !userId || live.current.allowed == null || state.openedOn === today || state.working || state.waiting.length) return;
    const chat = await listMessages(db, userId, HISTORY);
    if (!coachSpeaksFirst(chat, today) || state.openedOn === today) return;
    state.openedOn = today;
    const { turn } = state;
    setOpening(true);
    try {
      const said = await ask('Hey', chat, true);
      // With no connection there's nothing worth starting a conversation with.
      if (said && state.turn === turn && !(said.answer.onPhone && live.current.allowed)) await deliver(said);
    } catch {
      // They can still start it themselves.
    } finally {
      setOpening(false);
    }
  }, [db, userId, ask, deliver]);

  const enter = useCallback(async () => {
    if (!db || !userId) return;
    const [consent, targets] = await Promise.all([coachAiAllowed(db, userId), getTargets(db, userId), load()]);
    live.current.allowed = consent;
    setAllowed(consent);
    setCaloriesOff(!!targets?.hideCalories);
    void speakFirst();
    setBrief(await loadCoachBrief({ db, userId, profile: live.current.profile }));
  }, [db, userId, load, speakFirst]);

  useFocusEffect(
    useCallback(() => {
      const state = talk.current;
      state.here = true;
      void enter();
      const watch = AppState.addEventListener('change', (next) => {
        if (next === 'active') void enter();
        else state.putAway = true;
      });
      return () => {
        state.here = false;
        watch.remove();
      };
    }, [enter]),
  );

  const queue = useCallback(
    async (item: Sent) => {
      const state = talk.current;
      state.waiting.push(item);
      state.sentAt = Date.now();
      state.turn += 1;
      setUntyped([]);
      setOpening(false);
      await load();
      void work();
    },
    [load, work],
  );

  const say = useCallback(
    async (text: string) => {
      const body = text.trim();
      if (!db || !userId || !body) return;
      await queue({ id: await addMessage(db, userId, 'user', body), body });
    },
    [db, userId, queue],
  );

  const sayAloud = useCallback(
    async (draft: VoiceDraft) => {
      if (!db || !userId) return;
      const id = createId();
      const audioUri = await persistCoachVoice(draft.uri, id);
      await addMessage(db, userId, 'user', VOICE_PLACEHOLDER, { id, kind: 'voice', audioUri, durationMs: draft.durationMs });
      talk.current.turn += 1;
      setUntyped([]);
      setOpening(false);
      await load();
      setDoing((now) => now ?? 'listening');
      const heard = await transcribeCoachAudio({ uri: audioUri, mimeType: 'audio/m4a' });
      setDoing((now) => (now === 'listening' ? null : now));
      if (!(await getAccount(db, userId))) return;
      if (heard.ok) {
        await setMessageBody(db, userId, id, heard.text);
        await queue({ id, body: heard.text });
      } else {
        await addCoachTexts(db, userId, [heard.message]);
        await load();
      }
    },
    [db, userId, load, queue],
  );

  const decide = useCallback(
    async (next: boolean) => {
      if (!db || !userId) return;
      await setCoachAiAllowed(db, userId, next);
      live.current.allowed = next;
      setAllowed(next);
      void speakFirst();
    },
    [db, userId, speakFirst],
  );

  const looks = useMemo<CardLooks>(
    () => ({ units: unitsOf(profile), hideCalories: !!profile?.hideCalorieTargets || caloriesOff, sex: profile?.sex, plan: plan?.plan ?? null }),
    [profile, plan, caloriesOff],
  );

  /** Runs one tap at a time on the card as it is saved now, and writes back what became of it. */
  const onCard = useCallback(
    async (messageId: string, cardId: string, act: (db: Db, userId: string, card: CoachCard, row: CoachMessageRow) => Promise<CoachCard | string | null>) => {
      const state = talk.current;
      if (!db || !userId || state.tapping) return;
      const row = state.rows.find((item) => item.id === messageId);
      const card = row?.meta?.cards?.find((item) => item.id === cardId);
      if (!row || !card) return;
      const key = `${messageId}:${cardId}`;
      const tell = (reason: string | null) => setProblems(({ [key]: _old, ...rest }) => (reason ? { ...rest, [key]: reason } : rest));
      state.tapping = true;
      tell(null);
      try {
        const next = await act(db, userId, card, row);
        if (typeof next === 'string') {
          void sense.play('error');
          tell(next);
        } else if (next) {
          await setMessageMeta(db, userId, row.id, { ...row.meta, cards: row.meta?.cards?.map((item) => (item.id === card.id ? next : item)) });
          await load();
        }
      } catch {
        void sense.play('error');
        tell('That didn’t work. Try it once more.');
      } finally {
        state.tapping = false;
      }
    },
    [db, userId, load],
  );

  const tap = useCallback(
    (messageId: string, cardId: string) =>
      onCard(messageId, cardId, async (database, user, card, row) => {
        const view = viewCard(card, looks);
        if (!view || card.status === 'done' || card.type === 'coach-update') return null;
        if (view.kind === 'open') {
          if (view.href) router.push(view.href as never);
          return null;
        }
        if (view.kind === 'change') {
          // Something they turned down gets a new review; one still waiting opens where it was.
          const waiting = card.status === 'open' ? card.proposalId : undefined;
          const proposalId = waiting ?? (await addProposal(database, user, { kind: card.type, title: view.title, rationale: '', payload: card.payload }));
          router.push(`/coach/proposal/${proposalId}`);
          return { ...card, status: 'open', proposalId };
        }
        const move = readCoachMove(card.type, card.payload);
        if (!move) return null;
        const result = await doCoachMove(database, user, move, row.createdAt);
        if (!result.ok) return result.reason;
        void sense.play('success');
        // A suggestion the coach logged (a supplement) is marked taken up, and undoing it marks it undone.
        const decisionId = typeof card.payload.decisionId === 'string' ? card.payload.decisionId : undefined;
        if (decisionId) await setDecisionStatus(database, user, decisionId, 'applied');
        return { ...card, status: 'done', undo: decisionId ? { ...result.undo, decisionId } : result.undo };
      }),
    [onCard, looks],
  );

  const takeBack = useCallback(
    (messageId: string, cardId: string) =>
      onCard(messageId, cardId, async (database, user, card) => {
        if (card.status !== 'done' || !card.undo) return null;
        const result = await undoCoachMove(database, user, card.undo);
        if (!result.ok) return result.reason;
        if (card.undo.change) await refresh();
        const { id, type, title, payload } = card;
        // The coach's own changes stay undone; a change from the chat can be looked at again.
        return { id, type, title, payload, status: card.undo.decisionId ? 'declined' : 'open' };
      }),
    [onCard, refresh],
  );

  const loadOlder = useCallback(() => {
    const state = talk.current;
    if (state.rows.length < state.limit) return;
    state.limit += PAGE;
    void load();
  }, [load]);

  const shown = useMemo(() => (untyped.length ? (rows?.filter((row) => !untyped.includes(row.id)) ?? null) : rows), [rows, untyped]);

  return { rows: shown, doing: opening ? ('typing' as const) : doing, allowed, problems, brief, looks, say, sayAloud, decide, tap, takeBack, loadOlder };
}

async function sorry(db: Db, userId: string) {
  try {
    if (await getAccount(db, userId)) await addCoachTexts(db, userId, ['Something went wrong on my side. Send that again?']);
  } catch {
    // The phone can't save anything right now, so there's nothing left to say it with.
  }
}
