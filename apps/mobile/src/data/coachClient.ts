import { coachConversation, sanitizeCoachMessage, type CoachContext, type CoachReply } from '@flex/fitness-engine';
import { getSupabase } from './supabase';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8787').replace(/\/$/, '');

export type CoachClientResult = CoachReply & {
  provider: 'local' | 'openai' | 'anthropic' | 'api-local';
  memoryUpdates?: { key: string; value: string; kind?: string }[];
  apiReachable?: boolean;
};

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const supabase = getSupabase();
    const session = supabase ? (await supabase.auth.getSession()).data.session : null;
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    }
  } catch {
    // Anon LAN / hosted testing is allowed by the API when configured.
  }
  return headers;
}

const SNAP_KINDS = new Set([
  'meal',
  'drink',
  'packaged_product',
  'nutrition_label',
  'menu',
  'grocery_shelf',
  'not_food',
  'unclear',
]);
const SNAP_VERDICTS = new Set(['great', 'ok', 'caution', 'avoid']);

/** Drop fields that would 400 the API so we still reach the LLM. */
function scrubCoachPayload(context: CoachContext): CoachContext {
  const recentSnaps = (context.recentSnaps ?? []).filter(
    (snap) => SNAP_KINDS.has(snap.kind) && SNAP_VERDICTS.has(snap.verdict) && snap.title && snap.localDate,
  );
  return {
    ...context,
    recentSnaps: recentSnaps.length ? recentSnaps.slice(0, 8) : undefined,
    conversationTail: (context.conversationTail ?? []).slice(-12).map((item) => ({
      role: item.role,
      body: String(item.body ?? '').slice(0, 500),
    })),
    memoryNotes: (context.memoryNotes ?? []).map((note) => String(note).slice(0, 200)).slice(0, 24),
  };
}

/** Prefer API (Claude/OpenAI). Always fall back to on-device conversation. */
export async function askCoach(context: CoachContext): Promise<CoachClientResult> {
  const local = coachConversation(context);
  if (local.safety.level !== 'normal') return { ...local, provider: 'local', apiReachable: true };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);
    const response = await fetch(`${API_URL}/v1/coach/reply`, {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(scrubCoachPayload(context)),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) return { ...local, provider: 'local', apiReachable: true };
    const json = (await response.json()) as CoachReply & {
      provider?: 'openai' | 'anthropic' | 'local';
      memoryUpdates?: { key: string; value: string; kind?: string }[];
    };
    const cleaned = sanitizeCoachMessage(json?.message ?? '');
    if (!cleaned) return { ...local, provider: 'local', apiReachable: true };
    const cloud =
      json.provider === 'openai' || json.provider === 'anthropic' ? json.provider : 'api-local';
    return {
      ...local,
      message: sanitizeCoachMessage(cleaned) || local.message,
      proposedActions: Array.isArray(json.proposedActions)
        ? json.proposedActions
            .slice(0, 1)
            .map((action) => ({ ...action, requiresConfirmation: true as const }))
        : [],
      followUpQuestions: Array.isArray(json.followUpQuestions) ? json.followUpQuestions.slice(0, 1) : [],
      safety: json.safety ?? local.safety,
      dataCoverage: json.dataCoverage ?? local.dataCoverage,
      confidence: json.confidence ?? local.confidence,
      observations: Array.isArray(json.observations) ? json.observations : local.observations,
      memoryUpdates: Array.isArray(json.memoryUpdates) ? json.memoryUpdates : [],
      provider: cloud,
      apiReachable: true,
    };
  } catch {
    return { ...local, provider: 'local', apiReachable: false };
  }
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
    if (!base64?.trim()) return { ok: false, message: 'Couldn’t read that recording.' };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);
    const response = await fetch(`${API_URL}/v1/coach/transcribe`, {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({
        audioBase64: base64,
        mimeType: input.mimeType ?? 'audio/m4a',
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const json = (await response.json().catch(() => ({}))) as { text?: string; message?: string; error?: string };
    if (!response.ok) {
      return { ok: false, message: json.message || 'Couldn’t transcribe that voice note.' };
    }
    const text = String(json.text ?? '').trim();
    if (!text) return { ok: false, message: 'I couldn’t catch any words — try again.' };
    return { ok: true, text };
  } catch {
    return { ok: false, message: 'Voice note couldn’t reach the coach. Check your connection.' };
  }
}
