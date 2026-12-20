import { restRemaining } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { getActiveSession, type SessionRecord } from '@/src/data/db';
import { syncWorkoutLiveActivity } from '@/src/liveActivities/workoutLive';
import { useApp } from '@/src/state/app';
import { wallClockMs } from '@/src/time';
import { Stage, StageCTA, StageLink, leaveStage, useStageMetrics } from '@/src/ui/cinematic';
import { RestRing, SessionRing, blockPhoto, currentBlock, lastCompleted } from '@/src/ui/workout';
import { VoiceToggle } from '@/src/voice';

const CHAPTERS = [{ id: 'rest', label: 'Rest' }];
const LIVE = [{ id: 'live', label: 'Live' }];

export default function Rest() {
  const { db, account, profile } = useApp();
  const { width, gutter, compact, dual } = useStageMetrics();
  const [session, setSession] = useState<SessionRecord | null | undefined>(undefined);
  const [live, setLive] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!db || !account) return;
    getActiveSession(db, account.id).then((row) => {
      // Settled once on open, so a rest that runs out on this screen keeps its "Go." beat.
      setLive(!!row && !(row.restDeadline && restRemaining(row.restDeadline, wallClockMs()) > 0));
      setSession(row);
    });
    const kick = setTimeout(() => setNow(wallClockMs()), 0);
    const timer = setInterval(() => setNow(wallClockMs()), 1000);
    return () => {
      clearTimeout(kick);
      clearInterval(timer);
    };
  }, [db, account]);

  const deadline = session?.restDeadline ?? null;
  const sessionId = session?.id ?? null;
  const remaining = deadline ? restRemaining(deadline, now) : 0;
  const block = currentBlock(session);
  const nextSet = block?.sets.find((set) => !set.completedAt);
  const total = lastCompleted(session)?.block.restSeconds ?? block?.restSeconds ?? 0;
  const resting = remaining > 0;
  const running = live && !!nextSet;

  useEffect(() => {
    if (!session) return;
    syncWorkoutLiveActivity(session, resting ? 1_000 : 15_000);
  }, [session, now, resting]);
  const sets = session?.exercises.flatMap((exercise) => exercise.sets) ?? [];
  const logged = sets.filter((set) => set.completedAt).length;
  const elapsed = session && now ? Math.floor((now - Date.parse(session.startedAt)) / 1000) : 0;
  const ring = Math.min(width - gutter * 2, dual ? 340 : compact ? 228 : 276);

  function backToWorkout() {
    if (router.canGoBack()) router.back();
    else if (sessionId) router.replace(`/workout/active/${sessionId}`);
    else router.replace('/(tabs)/train');
  }

  // A rest that runs out here hands straight back to the player, where the next set's clock is already going.
  const restOver = !live && !!session && !!deadline && !!now && now >= deadline && !!nextSet;
  useEffect(() => {
    if (!restOver) return;
    const back = setTimeout(() => {
      if (router.canGoBack()) router.back();
    }, 1400);
    return () => clearTimeout(back);
  }, [restOver]);

  if (session === undefined) return <View style={styles.blank} />;

  return (
    <Stage
      photo={block ? blockPhoto(block) : 'stage_rest'}
      sex={profile?.sex}
      chapters={running ? LIVE : CHAPTERS}
      active={0}
      copy={{
        key: running ? 'running' : resting ? 'resting' : session ? 'ready' : 'idle',
        eyebrow: running && session ? session.label : 'Rest',
        title: running ? "Clock's running. *Move.*" : resting ? 'Breathe. *Reset.*' : session ? 'Rest done. *Go.*' : 'No rest *running*.',
        subtitle:
          block && nextSet
            ? `${running && !logged ? 'First up' : 'Up next'}: ${block.name} · set ${nextSet.setIndex}`
            : session
              ? 'Every set is logged. Head back to review your summary.'
              : 'No workout is running right now.',
      }}
      onBack={leaveStage}
      topAccessory={<VoiceToggle />}
      footer={
        <StageCTA
          id={running ? 'start' : 'back'}
          label={running && nextSet ? `Start set ${nextSet.setIndex}` : session ? 'Back to workout' : 'Back to your plan'}
          onPress={backToWorkout}
        />
      }
    >
      {running ? (
        <SessionRing elapsed={elapsed} logged={logged} total={sets.length} size={ring} />
      ) : !session ? null : (
        <RestRing deadline={deadline} remaining={remaining} total={total} size={ring} />
      )}
      <StageLink label="Sound & haptics" onPress={() => router.push('/settings/sense')} />
    </Stage>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: '#000000' },
});
