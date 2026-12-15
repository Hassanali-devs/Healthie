import { restRemaining } from '@formiq/fitness-engine';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { getActiveSession, type SessionRecord } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { FinePrint, Stage, StageCTA, StageLink, leaveStage, useStageMetrics } from '@/src/ui/cinematic';
import { RestRing, blockPhoto, currentBlock, lastCompleted } from '@/src/ui/workout';

const CHAPTERS = [{ id: 'rest', label: 'Rest' }];

export default function Rest() {
  const { db, account } = useApp();
  const { width, gutter, compact, dual } = useStageMetrics();
  const [session, setSession] = useState<SessionRecord | null | undefined>(undefined);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!db || !account) return;
    getActiveSession(db, account.id).then(setSession);
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [db, account]);

  const deadline = session?.restDeadline ?? null;
  const sessionId = session?.id ?? null;
  const remaining = deadline ? restRemaining(deadline, now) : 0;
  const block = currentBlock(session);
  const nextSet = block?.sets.find((set) => !set.completedAt);
  const total = lastCompleted(session)?.block.restSeconds ?? block?.restSeconds ?? 0;
  const resting = remaining > 0;
  const ring = Math.min(width - gutter * 2, dual ? 340 : compact ? 228 : 276);

  function backToWorkout() {
    if (router.canGoBack()) router.back();
    else if (sessionId) router.replace(`/workout/active/${sessionId}`);
    else router.replace('/(tabs)/today');
  }

  if (session === undefined) return <View style={styles.blank} />;

  return (
    <Stage
      photo={blockPhoto(block, 'yoga_mat')}
      chapters={CHAPTERS}
      active={0}
      copy={{
        key: resting ? 'resting' : session ? 'ready' : 'idle',
        eyebrow: 'Rest',
        title: resting ? 'Breathe. *Reset.*' : session ? 'Rest done. *Go.*' : 'No rest *running*.',
        subtitle:
          block && nextSet
            ? `Up next: ${block.name} · set ${nextSet.setIndex}`
            : session
              ? 'Every set is logged. Head back to review your summary.'
              : 'No workout is running right now.',
      }}
      onBack={leaveStage}
      footer={<StageCTA id="back" label="Back to workout" onPress={backToWorkout} />}
    >
      <RestRing deadline={deadline} remaining={remaining} total={total} size={ring} />
      <FinePrint>The timer uses a saved end time, so leaving this screen does not reset it.</FinePrint>
      <StageLink label="Sound & haptics" onPress={() => router.push('/settings/sense')} />
    </Stage>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: '#000000' },
});
