import { router } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';
import { setHealthPref } from '@/src/data/db';
import { connectAndSync, SYNC_METRICS } from '@/src/health';
import { useApp } from '@/src/state/app';
import { Stage, StageCTA, StageLink, energyEstimate, intake, leaveStage, storyOf } from '@/src/ui/cinematic';
import { HealthBridgeCard } from '@/src/ui/health/HealthBridgeCard';

export default function Permissions() {
  const { account, profile, db } = useApp();
  const [busy, setBusy] = useState(false);
  const story = storyOf(profile, account);
  const { chapter, step } = intake.position('connections', energyEstimate(profile)?.status === 'estimate' ? [] : ['energy']);
  const providerLabel = Platform.OS === 'android' ? 'Health Connect' : 'Apple Health';

  async function connectHealth() {
    if (!db || !account) {
      router.push('/(onboarding)/briefing');
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      for (const metric of SYNC_METRICS) {
        await setHealthPref(db, account.id, metric, true);
      }
      await connectAndSync(db, account.id);
    } finally {
      setBusy(false);
      router.push('/(onboarding)/briefing');
    }
  }

  function skip() {
    if (busy) return;
    router.push('/(onboarding)/briefing');
  }

  return (
    <Stage
      photo={intake.backdrop('connections', story)}
      sex={story.sex}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy('connections', story)}
      echo={intake.echo('connections', story)}
      onBack={leaveStage}
      chapterCard={!profile?.onboardingComplete}
      footer={
        <>
          <StageCTA
            id="connections-health"
            label={busy ? 'Connecting & syncing…' : 'Connect app health'}
            onPress={() => void connectHealth()}
            disabled={busy}
          />
          <StageLink label={busy ? 'Please wait…' : 'Continue without connecting'} onPress={skip} />
          <StageLink label="Review health setup later" onPress={() => router.push('/settings/health')} />
        </>
      }
    >
      <HealthBridgeCard providerLabel={providerLabel} />
    </Stage>
  );
}
