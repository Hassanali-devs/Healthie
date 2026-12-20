import type { Goal } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useState } from 'react';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { MarqueeChoice, Stage, StageCTA, intake, leaveStage, storyOf, type ChoiceOption } from '@/src/ui/cinematic';
import { GoalGlyph } from '@/src/ui/media';
import { hasExercisePhoto } from '@/src/ui/photos';

const GOALS: ChoiceOption<Goal>[] = [
  { value: 'strength', label: 'Strength', detail: 'Build power — optional gain target', glyph: (color) => <GoalGlyph kind="strength" color={color} size={22} /> },
  { value: 'fitness', label: 'Fitness', detail: 'Stamina — maintain or reshape', glyph: (color) => <GoalGlyph kind="fitness" color={color} size={22} /> },
  { value: 'composition', label: 'Shape', detail: 'Lose fat — set a goal weight', glyph: (color) => <GoalGlyph kind="composition" color={color} size={22} /> },
  { value: 'consistency', label: 'Feel better', detail: 'Mobility daily — no scale chase', glyph: (color) => <GoalGlyph kind="consistency" color={color} size={22} /> },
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
      poster={hasExercisePhoto(intake.backdrop('goal', story))}
      sex={story.sex}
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
    </Stage>
  );
}
