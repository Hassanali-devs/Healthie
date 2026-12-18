import type { SQLiteDatabase } from 'expo-sqlite';
import { getVoiceLineHistory, saveVoiceLineHistory } from '../data/db';
import { getCachedSensePrefs, subscribeSensePrefs } from '../sense/prefs';
import { composeClips } from './compose';
import { remember, type History, type VoiceContext, type VoiceEvent, type VoicePriority } from './lines';
import { DEFAULT_VOICE_PACK, isVoicePackId, type VoicePackId } from './pack/spec';
import { clearVoiceQueue, enqueueClips } from './queue';

let db: SQLiteDatabase | null = null;
let userId: string | null = null;
let history: History = {};
let wasOn = getCachedSensePrefs().voiceCoach;

subscribeSensePrefs((prefs) => {
  if (wasOn && !prefs.voiceCoach) clearVoiceQueue();
  wasOn = prefs.voiceCoach;
});

export function voiceEnabled(): boolean {
  return getCachedSensePrefs().voiceCoach;
}

export function currentVoicePack(): VoicePackId {
  const pack = getCachedSensePrefs().voicePack;
  return isVoicePackId(pack) ? pack : DEFAULT_VOICE_PACK;
}

export const voiceCoach = {
  /** Binds line history to the signed-in athlete so lines stay fresh across sessions. */
  async configure(database: SQLiteDatabase | null, id: string | null): Promise<void> {
    db = database;
    userId = id;
    history = {};
    if (!database || !id) return;
    try {
      history = await getVoiceLineHistory(database, id);
    } catch {
      history = {};
    }
  },

  /** Speak the recorded line for a moment. Plays instantly from the bundled voice pack. */
  cue(event: VoiceEvent, ctx: VoiceContext = {}, opts: { priority?: VoicePriority; pack?: VoicePackId; force?: boolean } = {}): void {
    if (!opts.force && !voiceEnabled()) return;
    const line = composeClips(event, ctx, history, { hype: getCachedSensePrefs().voiceHype });
    if (!line) return;
    for (const use of line.used) {
      history[use.key] = remember(history[use.key] ?? [], use.id, use.cap);
      if (db && userId) void saveVoiceLineHistory(db, userId, use.key, history[use.key]!).catch(() => undefined);
    }
    enqueueClips(opts.pack ?? currentVoicePack(), line.clips, opts.priority ?? line.priority);
  },

  /** Plays a short sample in a given voice, even while the coach is muted. */
  preview(pack: VoicePackId): void {
    const sample = composeClips('setStart', { vars: { set: 2, total: 4, repLow: 8, repHigh: 10 } }, {}, { hype: true, rand: () => 0 });
    if (sample) enqueueClips(pack, sample.clips, 'critical');
  },

  /** Silence immediately (session ended, screen left, or muted). */
  stop(): void {
    clearVoiceQueue();
  },
};
