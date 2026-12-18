import { Platform } from 'react-native';
import { PACK_ASSETS } from './pack/assets.generated';
import { DEFAULT_VOICE_PACK, type VoicePackId } from './pack/spec';

/** Longest any single recorded clip may hold the channel before we move on. */
const MAX_CLIP_MS = 12_000;

type Player = {
  play: () => void;
  pause: () => void;
  remove: () => void;
  addListener: (event: 'playbackStatusUpdate', listener: (status: { didJustFinish?: boolean }) => void) => { remove: () => void };
};
type AudioModule = {
  createAudioPlayer: (source: number) => Player;
  setAudioModeAsync: (mode: {
    playsInSilentMode?: boolean;
    shouldPlayInBackground?: boolean;
    interruptionMode?: 'mixWithOthers' | 'duckOthers' | 'doNotMix' | 'doNotMixPersistent';
  }) => Promise<void>;
};

let audio: AudioModule | null = null;
let seq = 0;
let current: { stop: () => void } | null = null;
let restoreTimer: ReturnType<typeof setTimeout> | null = null;

async function loadAudio(): Promise<AudioModule | null> {
  if (Platform.OS === 'web') return null;
  if (!audio) audio = (await import('expo-audio').catch(() => null)) as unknown as AudioModule | null;
  return audio;
}

async function setMode(interruptionMode: 'mixWithOthers' | 'duckOthers') {
  try {
    await audio?.setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode });
  } catch {
    // Best-effort across platforms.
  }
}

function scheduleRestore() {
  if (restoreTimer) clearTimeout(restoreTimer);
  restoreTimer = setTimeout(() => {
    restoreTimer = null;
    if (!current) void setMode('mixWithOthers');
  }, 400);
}

/** Bundled clip assets for a voice; unknown ids are skipped. */
export function clipSources(pack: VoicePackId, clips: string[]): number[] {
  const assets = PACK_ASSETS[pack] ?? PACK_ASSETS[DEFAULT_VOICE_PACK] ?? {};
  return clips.map((id) => assets[id]).filter((source): source is number => typeof source === 'number');
}

function release(player: Player) {
  try {
    player.remove();
  } catch {
    // Already released.
  }
}

/**
 * Plays recorded clips back to back as one line, ducking other audio meanwhile.
 * All players are created up front so each clip starts the moment the previous one ends.
 */
export async function playClips(pack: VoicePackId, clips: string[]): Promise<void> {
  stopPlayback();
  const token = ++seq;
  const sources = clipSources(pack, clips);
  const module = await loadAudio();
  if (!module || !sources.length || token !== seq) return;
  if (restoreTimer) clearTimeout(restoreTimer);
  void setMode('duckOthers');

  const players: Player[] = [];
  for (const source of sources) {
    try {
      players.push(module.createAudioPlayer(source));
    } catch {
      // Skip a clip that failed to load rather than dropping the whole line.
    }
  }

  await new Promise<void>((resolve) => {
    let index = -1;
    let done = false;
    let sub: { remove: () => void } | null = null;
    let guard: ReturnType<typeof setTimeout> | null = null;

    const finish = () => {
      if (done) return;
      done = true;
      if (guard) clearTimeout(guard);
      sub?.remove();
      players.forEach(release);
      if (current === handle) current = null;
      scheduleRestore();
      resolve();
    };

    const advance = () => {
      if (done) return;
      sub?.remove();
      sub = null;
      if (guard) clearTimeout(guard);
      index += 1;
      const player = players[index];
      if (!player || token !== seq) {
        finish();
        return;
      }
      guard = setTimeout(advance, MAX_CLIP_MS);
      try {
        sub = player.addListener('playbackStatusUpdate', (status) => {
          if (status.didJustFinish) advance();
        });
        player.play();
      } catch {
        advance();
      }
    };

    const handle = {
      stop: () => {
        try {
          players[index]?.pause();
        } catch {
          // Ignore.
        }
        finish();
      },
    };
    current = handle;
    advance();
  });
}

export function stopPlayback(): void {
  seq += 1;
  const active = current;
  current = null;
  active?.stop();
}
