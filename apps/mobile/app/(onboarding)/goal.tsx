import type { Goal } from '@formiq/fitness-engine';
import { router } from 'expo-router';
import { useState } from 'react';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { FinePrint, MarqueeChoice, Stage, StageCTA, intake, leaveStage, storyOf, type ChoiceOption } from '@/src/ui/cinematic';
import { GoalGlyph } from '@/src/ui/media';

const GOALS: ChoiceOption<Goal>[] = [
  { value: 'strength', label: 'Strength', detail: 'Build real power', glyph: (color) => <GoalGlyph kind="strength" color={color} size={22} /> },
  { value: 'fitness', label: 'Fitness', detail: 'Stamina & energy', glyph: (color) => <GoalGlyph kind="fitness" color={color} size={22} /> },
  { value: 'composition', label: 'Shape', detail: 'Lean & balanced', glyph: (color) => <GoalGlyph kind="composition" color={color} size={22} /> },
  { value: 'consistency', label: 'Feel better', detail: 'Mobility daily', glyph: (color) => <GoalGlyph kind="consistency" color={color} size={22} /> },
];

export default function GoalScreen() {
  const { db, account, profile, refresh } = useApp();
  const [goal, setGoal] = useState<Goal | null>(profile?.goal ?? 'strength');
  const story = { ...storyOf(profile, account), goal };
  const { chapter, step } = intake.position('goal');

  async function next() {
    if (!db || !account || !goal) return;
    await saveProfile(db, { ...(profile ?? emptyProfile(account.id)), goal });
    await refresh();
    router.push('/(onboarding)/profile');
  }

  return (
    <Stage
      photo={intake.backdrop('goal', story)}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy('goal', story)}
      echo={intake.echo('goal', story)}
      onBack={leaveStage}
      chapterCard={!profile?.onboardingComplete}
      footer={<StageCTA id="goal" {...intake.cta('goal', story)} onPress={next} disabled={!goal} />}
    >
      <MarqueeChoice label="Training focus" options={GOALS} value={goal} onChange={setGoal} />
      <FinePrint>No ideal body type. Built from your experience, gear, and limits.</FinePrint>
    </Stage>
  );
}
