import type { SenseClip } from './types';

type AudioPlayer = {
  play: () => void;
  seekTo: (seconds: number) => void | Promise<void>;
  volume: number;
  remove: () => void;
};
type AudioModule = {
  createAudioPlayer: (source: number, options?: { volume?: number }) => AudioPlayer;
  setAudioModeAsync: (mode: {
    playsInSilentMode?: boolean;
    shouldPlayInBackground?: boolean;
    interruptionMode?: 'mixWithOthers' | 'duckOthers' | 'doNotMix' | 'doNotMixPersistent';
  }) => Promise<void>;
};

const SOURCES: Record<SenseClip, number> = {
  tick: require('../../assets/sounds/tick.wav'),
  select: require('../../assets/sounds/select.wav'),
  commit: require('../../assets/sounds/commit.wav'),
  success: require('../../assets/sounds/success.wav'),
  error: require('../../assets/sounds/error.wav'),
  rest_go: require('../../assets/sounds/rest_go.wav'),
};

const VOLUME: Record<SenseClip, number> = {
  tick: 0.35,
  select: 0.4,
  commit: 0.45,
  success: 0.55,
  error: 0.5,
  rest_go: 0.6,
};

let audio: AudioModule | null = null;
let ready = false;
let loading: Promise<void> | null = null;
const players = new Map<SenseClip, AudioPlayer>();

async function load(): Promise<AudioModule | null> {
  if (audio) return audio;
  try {
    audio = (await import('expo-audio')) as unknown as AudioModule;
    return audio;
  } catch {
    return null;
  }
}

export async function preloadAudio(): Promise<void> {
  if (ready) return;
  if (loading) return loading;

  loading = (async () => {
    const mod = await load();
    if (!mod) return;

    try {
      await mod.setAudioModeAsync({
        playsInSilentMode: true,
        // FLEX Voice keeps coaching runs with the screen locked; both modules must agree on this.
        shouldPlayInBackground: true,
        interruptionMode: 'mixWithOthers',
      });
    } catch {
      // Mode config is best-effort across platforms.
    }

    for (const clip of Object.keys(SOURCES) as SenseClip[]) {
      if (players.has(clip)) continue;
      try {
        const player = mod.createAudioPlayer(SOURCES[clip], { volume: VOLUME[clip] });
        player.volume = VOLUME[clip];
        players.set(clip, player);
      } catch {
        // Skip clips that fail to load.
      }
    }
    ready = players.size > 0;
  })();

  try {
    await loading;
  } finally {
    loading = null;
  }
}

export async function playClip(clip: SenseClip): Promise<void> {
  if (!ready) await preloadAudio();
  const player = players.get(clip);
  if (!player) return;
  try {
    await Promise.resolve(player.seekTo(0));
    player.play();
  } catch {
    // Ignore play races / interrupted sessions / autoplay blocks.
  }
}
