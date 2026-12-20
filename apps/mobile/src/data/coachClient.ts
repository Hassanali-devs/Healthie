import { coachConversation, coachFixedReply, type CoachContext, type CoachProposedAction, type CoachReply } from '@flex/fitness-engine';
import { coachWirePayload, replyTexts } from './coachChat';
import { apiHeaders } from './apiAuth';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8787').replace(/\/$/, '');

/** The server gives up at 50 seconds, and a reply that needed looking something up can come close. */
const REPLY_TIMEOUT_MS = 60_000;

export type CoachAnswer = {
  /** What the coach says, as separate texts. */
  texts: string[];
  actions: CoachProposedAction[];
  quickReplies: string[];
  memoryUpdates: { key: string; value: string; kind?: string }[];
  forget: string[];
  sources: { title: string; url: string }[];
  /** True when these are the phone's own words, because there was no connection or no permission to use it. */
  onPhone: boolean;
};

function fromPhone(reply: CoachReply): CoachAnswer {
  return { texts: replyTexts(reply), actions: reply.proposedActions, quickReplies: reply.followUpQuestions, memoryUpdates: [], forget: [], sources: [], onPhone: true };
}

/**
 * The coach's answer. Emergencies and medicine doses get a fixed one that never leaves the phone.
 * Without permission, a connection or a usable reply, the phone answers from what it knows itself.
 */
export async function askCoach(context: CoachContext, options: { remote: boolean }): Promise<CoachAnswer> {
  const fixed = context.opening ? null : coachFixedReply(context);
  if (fixed) return fromPhone(fixed);
  if (!options.remote) return fromPhone(coachConversation(context));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REPLY_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_URL}/v1/coach/reply`, {
      method: 'POST',
      headers: await apiHeaders(),
      body: JSON.stringify(coachWirePayload(context)),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Coach API ${response.status}`);
    const reply = (await response.json()) as Partial<CoachReply> & Partial<Pick<CoachAnswer, 'memoryUpdates' | 'forget' | 'sources'>> & { provider?: string };
    const texts = replyTexts(reply);
    // "local" is the server's version of what the phone can say better, with its own numbers.
    if (!texts.length || reply.provider === 'local') throw new Error('No model reply');
    return {
      texts,
      actions: list(reply.proposedActions),
      quickReplies: list(reply.followUpQuestions).slice(0, 3),
      memoryUpdates: list(reply.memoryUpdates),
      forget: list(reply.forget),
      sources: list(reply.sources),
      onPhone: false,
    };
  } catch {
    return fromPhone(coachConversation(context));
  } finally {
    clearTimeout(timer);
  }
}

function list<T>(value: T[] | undefined): T[] {
  return Array.isArray(value) ? value : [];
}

export function coachApiBaseUrl(): string {
  return API_URL;
}

export type TranscribeOutcome =
  | { ok: true; text: string }
  | { ok: false; message: string };

/** Send a recorded voice note to Whisper via the API. */
export async function transcribeCoachAudio(input: {
  uri: string;
  mimeType?: string;
}): Promise<TranscribeOutcome> {
  try {
    const { EncodingType, readAsStringAsync } = await import('expo-file-system/legacy');
    const base64 = await readAsStringAsync(input.uri, { encoding: EncodingType.Base64 });
    if (!base64?.trim()) return { ok: false, message: 'I couldn’t open that recording. Try it once more.' };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);
    const response = await fetch(`${API_URL}/v1/coach/transcribe`, {
      method: 'POST',
      headers: await apiHeaders(),
      body: JSON.stringify({
        audioBase64: base64,
        mimeType: input.mimeType ?? 'audio/m4a',
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const json = (await response.json().catch(() => ({}))) as { text?: string };
    if (response.status === 429) return { ok: false, message: 'That’s a lot of voice notes for now. Type it, or try again later.' };
    if (!response.ok) return { ok: false, message: 'I couldn’t make that voice note out. Say it again, or type it.' };
    const text = String(json.text ?? '').trim();
    if (!text) return { ok: false, message: 'I didn’t catch any words there. Try again, a bit closer to the mic.' };
    return { ok: true, text };
  } catch {
    return { ok: false, message: 'That voice note didn’t get through. Check your connection, or type it.' };
  }
}
