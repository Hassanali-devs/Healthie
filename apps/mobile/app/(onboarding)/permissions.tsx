import { router } from 'expo-router';
import { useApp } from '@/src/state/app';
import { FinePrint, Stage, StageCTA, StageLink, energyEstimate, intake, leaveStage, storyOf } from '@/src/ui/cinematic';

export default function Permissions() {
  const { account, profile } = useApp();
  const story = storyOf(profile, account);
  const { chapter, step } = intake.position('connections', energyEstimate(profile)?.status === 'estimate' ? [] : ['energy']);

  return (
    <Stage
      photo={intake.backdrop('connections', story)}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy('connections', story)}
      echo={intake.echo('connections', story)}
      onBack={leaveStage}
      chapterCard={!profile?.onboardingComplete}
      footer={
        <>
          <StageCTA id="connections" {...intake.cta('connections', story)} onPress={() => router.push('/(onboarding)/plan')} />
          <StageLink label="Review health setup later" onPress={() => router.push('/settings/health')} />
        </>
      }
    >
      <FinePrint title="Not connected">
        Apple Health and Health Connect are not included in this build. No permission prompt will be shown, and no steps or sleep will be invented.
      </FinePrint>
    </Stage>
  );
}
