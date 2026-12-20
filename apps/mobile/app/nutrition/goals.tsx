import { validateNutritionGoal } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { getTargets, saveProfile, saveTargets } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import {
  Beat,
  MarqueeChoice,
  NumberDial,
  Stage,
  StageCTA,
  StageError,
  energyEstimate,
  leaveStage,
  targets,
  useBeats,
  type ChoiceOption,
  type TargetBeat,
} from '@/src/ui/cinematic';

const BEATS: readonly TargetBeat[] = ['kcal', 'protein', 'display'];

const DISPLAY: ChoiceOption<'show' | 'hide'>[] = [
  { value: 'show', label: 'Show my target', detail: 'Keep the calorie number in view' },
  { value: 'hide', label: 'Hide calorie numbers', detail: 'Log food without a number to chase' },
];

function nearest(value: number, step: number) {
  return Math.round(value / step) * step;
}

export default function Goals() {
  const { db, account, profile, refresh } = useApp();
  const pager = useBeats(BEATS);
  const [kcal, setKcal] = useState<number | null>(null);
  const [protein, setProtein] = useState<number | null>(null);
  const [hide, setHide] = useState(profile?.hideCalorieTargets ?? false);
  const [error, setError] = useState<string | null>(null);
  const { beat } = pager;
  const estimate = energyEstimate(profile);
  const suggestedKcal = estimate?.status === 'estimate' && estimate.suggestedKcal ? Math.min(4500, Math.max(1200, nearest(estimate.suggestedKcal, 50))) : null;
  const suggestedProtein = estimate?.status === 'estimate' && estimate.proteinG ? Math.min(300, nearest(estimate.proteinG, 5)) : null;
  const draft = { name: profile?.displayName, goal: profile?.goal, allergens: profile?.allergens, weightKg: profile?.weightKg, kcal, proteinG: protein, hide };

  useEffect(() => {
    if (!db || !account) return;
    getTargets(db, account.id).then((row) => {
      if (!row) return;
      setKcal(row.kcal ? row.kcal : null);
      setProtein(row.proteinG ? row.proteinG : null);
      setHide(row.hideCalories);
    });
  }, [db, account]);

  async function save() {
    if (!db || !account || !profile) return;
    const parsedKcal = kcal;
    const parsedProtein = protein ?? 0;
    const kcalCheck = validateNutritionGoal({ kcal: parsedKcal, proteinG: 0 });
    if (!kcalCheck.ok) {
      pager.goTo('kcal');
      return setError(kcalCheck.reason);
    }
    const check = validateNutritionGoal({ kcal: parsedKcal, proteinG: parsedProtein });
    if (!check.ok) {
      pager.goTo('protein');
      return setError(check.reason);
    }
    await saveTargets(db, account.id, { kcal: hide ? null : parsedKcal, proteinG: parsedProtein, carbsG: null, fatG: null, hideCalories: hide, source: 'user-confirmed' });
    await saveProfile(db, { ...profile, hideCalorieTargets: hide });
    await refresh();
    router.back();
  }

  function advance() {
    setError(null);
    if (pager.atEnd) return save();
    pager.next();
  }

  return (
    <Stage
      photo={targets.backdrop(beat, draft)}
      sex={profile?.sex}
      chapters={targets.chapters}
      active={pager.index}
      copy={targets.copy(beat, draft)}
      atStart={pager.atStart}
      onBack={
        pager.atStart
          ? leaveStage
          : () => {
              setError(null);
              pager.back();
            }
      }
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA id={beat} {...targets.cta(beat, draft)} onPress={advance} />
        </>
      }
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'kcal' ? (
          <NumberDial
            label="Daily calorie target"
            value={kcal}
            onChange={(next) => {
              setError(null);
              setKcal(next);
            }}
            min={1200}
            max={4500}
            step={50}
            placeholder={suggestedKcal ?? 2000}
            unit="kcal"
            format={(value) => value.toLocaleString('en-US')}
            tickLabel={(value) => `${value / 1000}k`}
            majorEvery={250}
            labelEvery={500}
            quick={suggestedKcal ? [{ label: `My estimate · ${suggestedKcal.toLocaleString('en-US')}`, value: suggestedKcal }] : undefined}
            onClear={() => setKcal(null)}
            clearLabel="No target"
          />
        ) : null}
        {beat === 'protein' ? (
          <NumberDial
            label="Daily protein target in grams"
            value={protein}
            onChange={(next) => {
              setError(null);
              setProtein(next);
            }}
            min={0}
            max={300}
            step={5}
            placeholder={suggestedProtein ?? 120}
            unit="g"
            majorEvery={25}
            labelEvery={50}
            quick={suggestedProtein ? [{ label: `My estimate · ${suggestedProtein} g`, value: suggestedProtein }] : undefined}
            onClear={() => setProtein(null)}
            clearLabel="No target"
          />
        ) : null}
        {beat === 'display' ? <MarqueeChoice label="Calorie display" options={DISPLAY} value={hide ? 'hide' : 'show'} onChange={(value) => setHide(value === 'hide')} /> : null}
      </Beat>
    </Stage>
  );
}
