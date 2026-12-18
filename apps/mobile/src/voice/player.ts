import { Platform } from 'react-native';
import { PACK_ASSETS } from './pack/assets.generated';
import { DEFAULT_VOICE_PACK, type VoicePackId } from './pack/spec';

/** Longest any single recorded clip may hold the channel before we move on. */
const MAX_CLIP_MS = 12_000;
/** Loaded players kept warm so repeat clips (numbers, "set", "go") start instantly. */
const WARM_PLAYERS = 40;
/** Keep ducking between lines that follow each other closely instead of flapping the music volume. */
const RESTORE_MS = 1_500;

type Player = {
  play: () => void;
  pause: () => void;
  remove: () => void;
  seekTo: (seconds: number) => Promise<void>;
  addListener: (event: 'playbackStatusUpdate', listener: (status: { didJustFinish?: boolean }) => void) => { remove: () => void };
};
type AudioModule = {
  createAudioPlayer: (source: number, options?: { keepAudioSessionActive?: boolean; updateInterval?: number }) => Player;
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
let mode: 'mixWithOthers' | 'duckOthers' | null = null;
/** source -> loaded player, in least-recently-used order. */
const warm = new Map<number, Player>();
/** Pending rewinds, so a clip reused right away never starts from its end. */
const rewinding = new Map<Player, Promise<void>>();

async function loadAudio(): Promise<AudioModule | null> {
  if (Platform.OS === 'web') return null;
  if (!audio) audio = (await import('expo-audio').catch(() => null)) as unknown as AudioModule | null;
  return audio;
}

async function setMode(next: 'mixWithOthers' | 'duckOthers') {
  if (mode === next) return;
  mode = next;
  try {
    await audio?.setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: next });
  } catch {
    mode = null;
  }
}

function scheduleRestore() {
  if (restoreTimer) clearTimeout(restoreTimer);
  restoreTimer = setTimeout(() => {
    restoreTimer = null;
    if (!current) void setMode('mixWithOthers');
  }, RESTORE_MS);
}

/** Bundled clip assets for a voice; unknown ids are skipped. */
export function clipSources(pack: VoicePackId, clips: string[]): number[] {
  const assets = PACK_ASSETS[pack] ?? PACK_ASSETS[DEFAULT_VOICE_PACK] ?? {};
  return clips.map((id) => assets[id]).filter((source): source is number => typeof source === 'number');
}

function release(player: Player) {
  rewinding.delete(player);
  try {
    player.remove();
  } catch {
    // Already released.
  }
}

function rewind(player: Player) {
  const done = player
    .seekTo(0)
    .catch(() => undefined)
    .finally(() => {
      if (rewinding.get(player) === done) rewinding.delete(player);
    });
  rewinding.set(player, done);
}

/** A loaded player for the clip, reused across lines; evicts the least recently used. */
function playerFor(module: AudioModule, source: number): Player | null {
  const cached = warm.get(source);
  if (cached) {
    warm.delete(source);
    warm.set(source, cached);
    return cached;
  }
  try {
    const player = module.createAudioPlayer(source, { keepAudioSessionActive: true });
    warm.set(source, player);
    while (warm.size > WARM_PLAYERS) {
      const [oldest, stale] = warm.entries().next().value as [number, Player];
      warm.delete(oldest);
      release(stale);
    }
    return player;
  } catch {
    return null;
  }
}

/**
 * Plays recorded clips back to back as one line, ducking other audio meanwhile.
 * Players come from a warm cache, so each clip starts the moment the previous one ends.
 */
export async function playClips(pack: VoicePackId, clips: string[]): Promise<void> {
  stopPlayback();
  const token = ++seq;
  const sources = clipSources(pack, clips);
  const module = await loadAudio();
  if (!module || !sources.length || token !== seq) return;
  if (restoreTimer) clearTimeout(restoreTimer);
  restoreTimer = null;
  void setMode('duckOthers');

  const players = sources.map((source) => playerFor(module, source)).filter((player): player is Player => !!player);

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
      if (current === handle) current = null;
      scheduleRestore();
      resolve();
    };

    const start = (player: Player) => {
      if (done || token !== seq) return;
      try {
        sub = player.addListener('playbackStatusUpdate', (status) => {
          if (!status.didJustFinish) return;
          rewind(player);
          advance();
        });
        player.play();
      } catch {
        advance();
      }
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
      guard = setTimeout(() => {
        try {
          player.pause();
        } catch {
          // Ignore.
        }
        rewind(player);
        advance();
      }, MAX_CLIP_MS);
      const pending = rewinding.get(player);
      if (pending) void pending.then(() => start(player));
      else start(player);
    };

    const handle = {
      stop: () => {
        const player = players[index];
        if (player) {
          try {
            player.pause();
          } catch {
            // Ignore.
          }
          rewind(player);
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
