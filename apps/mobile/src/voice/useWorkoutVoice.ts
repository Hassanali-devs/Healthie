import { displayWeight } from '@flex/fitness-engine';
import { useCallback, useEffect, useRef } from 'react';
import type { LoggedSet, SessionBlock, SessionRecord } from '../data/db';
import { voiceCoach } from './coach';
import type { VoiceContext, VoiceFlag } from './lines';

type Units = 'metric' | 'imperial';
type Phase = 'loading' | 'ready' | 'countdown' | 'work' | 'confirm' | 'rest' | 'done';

type Input = {
  session: SessionRecord | null | undefined;
  phase: Phase;
  block: SessionBlock | undefined;
  nextSet: LoggedSet | undefined;
  /** Exercise that owns the running rest (the one just logged). */
  restOwner: SessionBlock | undefined;
  restRemaining: number;
  restTotal: number;
  setElapsed: number;
  unit: Units;
  bodyweight: boolean;
  draftWeight: string;
};

function setContext(block: SessionBlock, set: LoggedSet, input: Pick<Input, 'bodyweight'>): VoiceContext {
  const hold = block.measure === 'seconds';
  const flags: VoiceFlag[] = [];
  if (set.setIndex === 1) flags.push('firstSet');
  if (set.setIndex === block.sets.length && block.sets.length > 1) flags.push('lastSet');
  if (hold) flags.push('hold');
  if (input.bodyweight) flags.push('bodyweight');
  return {
    flags,
    vars: {
      exerciseId: block.exerciseId,
      set: set.setIndex,
      total: block.sets.length,
      repLow: block.repLow,
      repHigh: block.repHigh,
      measure: hold ? 'seconds' : 'reps',
      hold: hold ? block.repHigh : undefined,
    },
  };
}

/**
 * FLEX Voice for the live workout player. Watches phase transitions and timers and cues the coach;
 * returns handlers for moments only the screen knows about (logging, skipping rest, finishing).
 */
export function useWorkoutVoice(input: Input) {
  const { session, phase, block, nextSet, restOwner, restRemaining, restTotal, setElapsed } = input;
  const latest = useRef(input);
  useEffect(() => {
    latest.current = input;
  });
  const prev = useRef<{ phase: Phase; setId?: string; blockId?: string; blockName?: string } | null>(null);
  const once = useRef(new Set<string>());
  const softGo = useRef(false);
  const finished = useRef(false);

  const fire = useCallback((key: string, run: () => void) => {
    if (once.current.has(key)) return;
    once.current.add(key);
    run();
  }, []);

  useEffect(() => {
    if (!session || !block || phase === 'loading') return;
    const before = prev.current;
    prev.current = { phase, setId: nextSet?.id, blockId: block.id, blockName: block.name };
    const ctx = nextSet ? setContext(block, nextSet, latest.current) : null;

    if (!before) {
      if (phase === 'countdown' && ctx) voiceCoach.cue('sessionStart', ctx);
      else if (phase !== 'done' && ctx) voiceCoach.cue('resume', ctx);
      return;
    }

    if (before.blockId === block.id && before.blockName !== block.name && ctx) {
      voiceCoach.cue('exerciseSwapped', ctx);
      return;
    }

    if (before.phase === phase && before.setId === nextSet?.id) return;

    if (phase === 'work' && ctx) {
      if (before.phase === 'countdown') voiceCoach.cue('introGo', ctx);
      else if (before.phase === 'rest') voiceCoach.cue('restGo', ctx, softGo.current ? { priority: 'normal' } : {});
      else voiceCoach.cue('setStart', ctx);
      softGo.current = false;
      return;
    }
    if (phase === 'confirm' && ctx) {
      voiceCoach.cue('setDoneConfirm', ctx);
      return;
    }
    if (phase === 'rest' && nextSet) {
      const changing = !!restOwner && restOwner.id !== block.id;
      voiceCoach.cue('restStart', {
        flags: changing ? ['nextExercise'] : [],
        vars: { rest: restRemaining || restTotal, set: nextSet.setIndex, nextExerciseId: changing ? block.exerciseId : undefined },
      });
      return;
    }
    if (phase === 'done') {
      voiceCoach.cue('allSetsDone');
      return;
    }
    if (phase === 'ready' && ctx && before.blockId !== block.id) voiceCoach.cue('exerciseChange', ctx);
  }, [session, phase, block, nextSet, restOwner, restRemaining, restTotal]);

  useEffect(() => {
    if (!block || !nextSet || !session?.restDeadline) return;
    if (phase === 'rest' && restTotal >= 20 && restRemaining <= 10 && restRemaining > 6) {
      const changing = !!restOwner && restOwner.id !== block.id;
      fire(`rest10-${session.restDeadline}`, () =>
        voiceCoach.cue('rest10s', {
          flags: changing ? ['nextExercise'] : [],
          vars: { set: nextSet.setIndex, nextExerciseId: changing ? block.exerciseId : undefined },
        }),
      );
    }
  }, [phase, restRemaining, restTotal, block, nextSet, restOwner, session?.restDeadline, fire]);

  useEffect(() => {
    if (phase !== 'work' || !block || !nextSet) return;
    if (block.measure === 'seconds') {
      const hold = block.repHigh;
      if (hold >= 20 && setElapsed >= Math.floor(hold / 2) && setElapsed < hold - 6) {
        fire(`half-${nextSet.id}`, () => voiceCoach.cue('holdHalfway'));
      }
      if (hold >= 10 && setElapsed >= hold - 5 && setElapsed < hold - 2) {
        fire(`final-${nextSet.id}`, () => voiceCoach.cue('holdFinal'));
      }
    } else if (setElapsed >= 90) {
      fire(`long-${nextSet.id}`, () => voiceCoach.cue('workLong'));
    }
  }, [phase, setElapsed, block, nextSet, fire]);

  useEffect(
    () => () => {
      if (!finished.current) voiceCoach.stop();
    },
    [],
  );

  /** Reacts to the numbers the athlete just saved. */
  const logged = useCallback((reps: number, weightKg: number) => {
    const { block: current, nextSet: set, unit, bodyweight } = latest.current;
    if (!current || !set) return;
    const previous = current.sets.filter((item) => item.completedAt && item.id !== set.id).at(-1);
    const flags: VoiceFlag[] = [];
    if (reps > current.repHigh) flags.push('beatTarget');
    else if (reps >= current.repLow) flags.push('hitTarget');
    else flags.push('missedTarget');
    const prevKg = previous?.weightKg ?? 0;
    if (previous && !bodyweight && weightKg > prevKg + 0.01) flags.push('weightUp');
    const diff = previous?.reps != null ? reps - previous.reps : 0;
    if (previous && diff > 0 && weightKg >= prevKg - 0.01) flags.push('repsUp');
    if (current.sets.every((item) => item.completedAt || item.id === set.id)) flags.push('exerciseDone');
    voiceCoach.cue('setLogged', {
      flags,
      vars: {
        reps,
        measure: current.measure === 'seconds' ? 'seconds' : 'reps',
        exerciseId: current.exerciseId,
        weight: weightKg > 0 && !bodyweight ? displayWeight(weightKg, unit) : undefined,
        unit,
      },
    });
  }, []);

  const skipped = useCallback(() => {
    softGo.current = true;
    voiceCoach.cue('restSkipped');
  }, []);

  const finishedSession = useCallback(() => {
    const current = latest.current.session;
    if (!current) return;
    finished.current = true;
    const sets = current.exercises.reduce((sum, exercise) => sum + exercise.sets.filter((set) => set.completedAt).length, 0);
    voiceCoach.cue('sessionFinish', { vars: { sets: sets || undefined, elapsedMs: Date.now() - Date.parse(current.startedAt) } });
  }, []);

  const discarded = useCallback(() => {
    finished.current = true;
    voiceCoach.stop();
  }, []);

  return { logged, skipped, finished: finishedSession, discarded };
}
