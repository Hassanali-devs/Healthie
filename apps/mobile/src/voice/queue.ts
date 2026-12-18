import type { VoicePriority } from './lines';
import type { VoicePackId } from './pack/spec';
import { playClips, stopPlayback } from './player';

type Item = { pack: VoicePackId; clips: string[]; priority: VoicePriority; at: number };

/** Hype that waited longer than this no longer matches what is happening. */
const STALE_HYPE_MS = 4_000;
/** Any line that waited this long is about a moment that has passed. */
const STALE_MS = 6_000;
/** Lines cued within this window belong to the same moment (e.g. "set logged" + "rest starts"). */
const MOMENT_MS = 800;
/** Short breathing room between non-critical lines. */
const GAP_MS = 300;
const MAX_QUEUE = 4;

let queue: Item[] = [];
let playing: Item | null = null;
let lastEndAt = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

function clearTimer() {
  if (timer) clearTimeout(timer);
  timer = null;
}

function pump(): void {
  if (playing || timer) return;
  const now = Date.now();
  queue = queue.filter((item) => now - item.at <= (item.priority === 'hype' ? STALE_HYPE_MS : STALE_MS));
  const next = queue[0];
  if (!next) return;
  const wait = next.priority === 'critical' ? 0 : GAP_MS - (now - lastEndAt);
  if (wait > 0) {
    timer = setTimeout(() => {
      timer = null;
      pump();
    }, wait);
    return;
  }
  queue.shift();
  playing = next;
  void playClips(next.pack, next.clips)
    .catch(() => undefined)
    .finally(() => {
      if (playing === next) playing = null;
      lastEndAt = Date.now();
      pump();
    });
}

function cutPlaying() {
  if (!playing) return;
  playing = null;
  stopPlayback();
}

/**
 * Keeps the voice in step with the screen: a newer moment drops lines from earlier moments that have
 * not started yet, critical lines cut in immediately, and hype never holds up a real cue.
 */
export function enqueueClips(pack: VoicePackId, clips: string[], priority: VoicePriority): void {
  const now = Date.now();
  const item = { pack, clips, priority, at: now };
  if (priority !== 'hype') {
    const sameMoment = queue.filter((queued) => now - queued.at <= MOMENT_MS && queued.priority !== 'hype');
    if (priority === 'critical') {
      queue = [item, ...sameMoment];
      clearTimer();
      cutPlaying();
    } else {
      queue = [...sameMoment, item];
      if (playing?.priority === 'hype') cutPlaying();
    }
    pump();
    return;
  }
  queue.push(item);
  while (queue.length > MAX_QUEUE) {
    const hype = queue.findIndex((queued) => queued.priority === 'hype');
    queue.splice(hype >= 0 ? hype : 0, 1);
  }
  pump();
}

export function clearVoiceQueue(): void {
  queue = [];
  clearTimer();
  playing = null;
  stopPlayback();
}
