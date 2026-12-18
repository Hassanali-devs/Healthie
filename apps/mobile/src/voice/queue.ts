import type { VoicePriority } from './lines';
import type { VoicePackId } from './pack/spec';
import { playClips, stopPlayback } from './player';

type Item = { pack: VoicePackId; clips: string[]; priority: VoicePriority; at: number };

/** Hype that waited longer than this no longer matches what is happening. */
const STALE_HYPE_MS = 4_000;
/** Breathing room between non-critical lines. */
const GAP_MS = 1_500;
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
  queue = queue.filter((item) => item.priority !== 'hype' || now - item.at <= STALE_HYPE_MS);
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

/** Critical lines cut in immediately; others wait their turn and stale hype is dropped. */
export function enqueueClips(pack: VoicePackId, clips: string[], priority: VoicePriority): void {
  const item = { pack, clips, priority, at: Date.now() };
  if (priority === 'critical') {
    queue = [item, ...queue.filter((queued) => queued.priority === 'normal')];
    clearTimer();
    if (playing) {
      playing = null;
      stopPlayback();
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
