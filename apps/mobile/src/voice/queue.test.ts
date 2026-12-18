import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const played: string[] = [];
const stopped: string[] = [];
let finishCurrent: (() => void) | null = null;
let currentLine: string | null = null;

vi.mock('./player', () => ({
  playClips: (_pack: string, clips: string[]) =>
    new Promise<void>((resolve) => {
      currentLine = clips[0]!;
      played.push(currentLine);
      finishCurrent = () => {
        finishCurrent = null;
        currentLine = null;
        resolve();
      };
    }),
  stopPlayback: () => {
    if (currentLine) stopped.push(currentLine);
    finishCurrent?.();
  },
}));

const { enqueueClips, clearVoiceQueue } = await import('./queue');

describe('voice queue', () => {
  let day = 1;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2030, 0, day++));
    played.length = 0;
    stopped.length = 0;
  });
  afterEach(() => {
    clearVoiceQueue();
    vi.useRealTimers();
  });

  const end = async () => {
    finishCurrent?.();
    await vi.advanceTimersByTimeAsync(0);
  };

  it('plays lines from the same moment in order with a short gap', async () => {
    enqueueClips('blaze', ['setLogged'], 'normal');
    enqueueClips('blaze', ['restStart'], 'normal');
    await end();
    await vi.advanceTimersByTimeAsync(300);
    expect(played).toEqual(['setLogged', 'restStart']);
  });

  it('drops waiting lines once the athlete has moved on', async () => {
    enqueueClips('blaze', ['setDoneConfirm'], 'normal');
    enqueueClips('blaze', ['setLogged'], 'normal');
    await vi.advanceTimersByTimeAsync(2_000);
    enqueueClips('blaze', ['exerciseChange'], 'normal');
    await end();
    await vi.advanceTimersByTimeAsync(300);
    expect(played).toEqual(['setDoneConfirm', 'exerciseChange']);
  });

  it('critical lines cut in and clear stale backlog', async () => {
    enqueueClips('blaze', ['restStart'], 'normal');
    enqueueClips('blaze', ['rest10s'], 'normal');
    await vi.advanceTimersByTimeAsync(2_000);
    enqueueClips('blaze', ['restGo'], 'critical');
    await vi.advanceTimersByTimeAsync(0);
    expect(stopped).toEqual(['restStart']);
    await end();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(played).toEqual(['restStart', 'restGo']);
  });

  it('a real cue cuts off hype', async () => {
    enqueueClips('blaze', ['workLong'], 'hype');
    enqueueClips('blaze', ['setDoneConfirm'], 'normal');
    await vi.advanceTimersByTimeAsync(300);
    expect(stopped).toEqual(['workLong']);
    expect(played).toEqual(['workLong', 'setDoneConfirm']);
  });
});
