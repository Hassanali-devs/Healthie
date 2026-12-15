import { Platform } from 'react-native';
import type { SenseClip } from './types';

type AudioPlayer = { play: () => void; seekTo: (seconds: number) => void; volume: number; remove: () => void };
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
const players = new Map<SenseClip, AudioPlayer>();

async function load(): Promise<AudioModule | null> {
  if (Platform.OS === 'web') return null;
  if (audio) return audio;
  try {
    audio = (await import('expo-audio')) as unknown as AudioModule;
    return audio;
  } catch {
    return null;
  }
}

export async function preloadAudio(): Promise<void> {
  if (ready || Platform.OS === 'web') return;
  const mod = await load();
  if (!mod) return;

  try {
    await mod.setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    });
  } catch {
    // Mode config is best-effort.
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
  ready = true;
}

export async function playClip(clip: SenseClip): Promise<void> {
  if (Platform.OS === 'web') return;
  if (!ready) await preloadAudio();
  const player = players.get(clip);
  if (!player) return;
  try {
    player.seekTo(0);
    player.play();
  } catch {
    // Ignore play races / interrupted sessions.
  }
}
