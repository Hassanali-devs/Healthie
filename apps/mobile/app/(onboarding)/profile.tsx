import { feetInchesToCm, kgToLb, roundTo, toKg } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import {
  Beat,
  BigInput,
  MarqueeChoice,
  NumberDial,
  Stage,
  StageCTA,
  StageError,
  bodyBeatsForGoal,
  formatInches,
  intake,
  leaveStage,
  storyOf,
  useBeats,
  type ChoiceOption,
  type IntakeBeat,
  type Units,
} from '@/src/ui/cinematic';

const UNITS: ChoiceOption<Units>[] = [
  { value: 'metric', label: 'Metric', detail: 'Centimeters and kilograms' },
  { value: 'imperial', label: 'Imperial', detail: 'Feet, inches and pounds' },
];

export default function ProfileSetup() {
  const { db, account, profile, refresh } = useApp();
  const beats = useMemo(() => bodyBeatsForGoal(profile?.goal), [profile?.goal]);
  const pager = useBeats(beats);
  const [name, setName] = useState(profile?.displayName ?? '');
  const [unit, setUnit] = useState<Units>(profile?.unitSystem ?? 'metric');
  const [ageYears, setAgeYears] = useState<number | null>(profile?.ageYears || null);
  const [heightCm, setHeightCm] = useState<number | null>(profile?.heightCm ?? null);
  const [weightKg, setWeightKg] = useState<number | null>(profile?.weightKg ?? null);
  const [targetWeightKg, setTargetWeightKg] = useState<number | null>(profile?.targetWeightKg ?? null);
  const [heightEdited, setHeightEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savedHeight = profile?.heightCm ?? null;
  const savedWeight = profile?.weightKg ?? null;
  const savedTarget = profile?.targetWeightKg ?? null;
  const { beat } = pager;
  const story = {
    ...storyOf(profile, account),
    name,
    unitSystem: unit,
    ageYears,
    heightCm,
    weightKg,
    targetWeightKg,
  };
  const { chapter, step } = intake.position(beat, beats.includes('targetWeight') ? [] : (['targetWeight'] as IntakeBeat[]));
  const needsWeight = profile?.goal === 'composition' || profile?.goal === 'strength' || profile?.goal === 'fitness';
  const needsTarget = profile?.goal === 'composition';

  async function save(nextTarget: number | null) {
    if (!db || !account) return;
    if (ageYears !== null && (!Number.isInteger(ageYears) || ageYears < 18 || ageYears > 100)) {
      pager.goTo('age');
      return setError('Enter an age of 18 or older, or leave it blank.');
    }
    if (heightEdited && heightCm !== null && (heightCm < 120 || heightCm > 230)) {
      pager.goTo('height');
      return setError('Height looks out of range. You can leave it blank.');
    }
    await saveProfile(db, {
      ...(profile ?? emptyProfile(account.id)),
      displayName: name.trim(),
      unitSystem: unit,
      sex: profile?.sex ?? null,
      ageYears,
      heightCm,
      weightKg,
      targetWeightKg: nextTarget,
    });
    await refresh();
    router.push('/(onboarding)/training');
  }

  function advance() {
    setError(null);

    if (beat === 'weight' && needsWeight && weightKg == null) {
      return setError('Add your current weight so we can set a target.');
    }

    if (beat === 'targetWeight') {
      if (needsTarget && targetWeightKg == null) {
        return setError('Set the weight you want to reach.');
      }
      if (needsTarget && weightKg != null && targetWeightKg != null && targetWeightKg >= weightKg - 0.05) {
        return setError('For Shape, pick a goal below your current weight.');
      }
      if (profile?.goal === 'strength' && weightKg != null && targetWeightKg != null && targetWeightKg < weightKg - 0.05) {
        return setError('For Strength, keep or raise your target — use Shape to lean down.');
      }
      // Skip on strength/fitness = maintain at today's weight.
      const resolved =
        targetWeightKg ??
        (profile?.goal === 'strength' || profile?.goal === 'fitness' ? weightKg : null);
      return save(resolved);
    }

    if (pager.atEnd) {
      // Consistency (or no target beat): clear any stale target.
      return save(profile?.goal === 'consistency' ? null : targetWeightKg);
    }
    pager.next();
  }

  function setHeight(next: number | null, edited = true) {
    setError(null);
    setHeightEdited(edited);
    setHeightCm(next);
  }

  const resetHeight = heightCm !== savedHeight ? () => setHeight(savedHeight, false) : undefined;
  const resetWeight = weightKg !== savedWeight ? () => setWeightKg(savedWeight) : undefined;

  const targetPlaceholder = (() => {
    if (!weightKg) return unit === 'metric' ? 65 : 143;
    if (profile?.goal === 'composition') return roundTo(Math.max(weightKg - 5, 40), 1);
    if (profile?.goal === 'strength') return roundTo(weightKg + 2, 1);
    return roundTo(weightKg, 1);
  })();

  const targetMin = profile?.goal === 'strength' && weightKg != null ? roundTo(weightKg, 1) : 30;
  const targetMax =
    profile?.goal === 'composition' && weightKg != null ? roundTo(Math.max(weightKg - 0.5, 35), 1) : 250;

  return (
    <Stage
      photo={intake.backdrop(beat, story)}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy(beat, story)}
      echo={intake.echo(beat, story)}
      atStart={pager.atStart}
      chapterCard={!profile?.onboardingComplete}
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
          <StageCTA
            id={beat}
            {...intake.cta(beat, story)}
            onPress={advance}
            disabled={
              (beat === 'weight' && needsWeight && weightKg == null) ||
              (beat === 'targetWeight' && needsTarget && targetWeightKg == null)
            }
          />
        </>
      }
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'name' ? (
          <BigInput
            label="Your name"
            value={name}
            onChangeText={setName}
            placeholder={story.alias ?? 'First name'}
            autoFocus={!name}
            autoCapitalize="words"
            autoComplete="given-name"
            textContentType="givenName"
            maxLength={40}
            returnKeyType="next"
            onSubmitEditing={advance}
          />
        ) : null}

        {beat === 'units' ? <MarqueeChoice label="Units" options={UNITS} value={unit} onChange={setUnit} /> : null}

        {beat === 'age' ? (
          <NumberDial
            label="Age in years"
            value={ageYears}
            onChange={(next) => {
              setError(null);
              setAgeYears(next);
            }}
            min={18}
            max={100}
            placeholder={30}
            unit="years"
            onClear={() => setAgeYears(null)}
            clearLabel="Leave blank"
          />
        ) : null}

        {beat === 'height' && unit === 'metric' ? (
          <NumberDial
            label="Height in centimeters"
            value={heightCm === null ? null : Math.round(heightCm)}
            onChange={(cm) => setHeight(cm)}
            min={120}
            max={230}
            placeholder={170}
            unit="cm"
            spacing={10}
            onClear={resetHeight}
            clearLabel={savedHeight ? 'Undo' : 'Leave blank'}
          />
        ) : null}

        {beat === 'height' && unit === 'imperial' ? (
          <NumberDial
            label="Height in feet and inches"
            value={heightCm === null ? null : Math.round(heightCm / 2.54)}
            onChange={(inches) => setHeight(feetInchesToCm(Math.floor(inches / 12), inches % 12))}
            min={48}
            max={90}
            placeholder={67}
            format={formatInches}
            tickLabel={(inches) => `${inches / 12}′`}
            spacing={14}
            majorEvery={12}
            labelEvery={12}
            onClear={resetHeight}
            clearLabel={savedHeight ? 'Undo' : 'Leave blank'}
          />
        ) : null}

        {beat === 'weight' && unit === 'metric' ? (
          <NumberDial
            label="Weight in kilograms"
            value={weightKg === null ? null : roundTo(weightKg, 1)}
            onChange={(next) => {
              setError(null);
              setWeightKg(next);
              // Keep target coherent when current weight moves.
              if (targetWeightKg != null && profile?.goal === 'composition' && next != null && targetWeightKg >= next) {
                setTargetWeightKg(null);
              }
            }}
            min={30}
            max={250}
            step={0.1}
            placeholder={70}
            unit="kg"
            spacing={6}
            tickEvery={0.5}
            majorEvery={1}
            labelEvery={1}
            onClear={needsWeight ? undefined : resetWeight}
            clearLabel={savedWeight ? 'Undo' : 'Leave blank'}
          />
        ) : null}

        {beat === 'weight' && unit === 'imperial' ? (
          <NumberDial
            label="Weight in pounds"
            value={weightKg === null ? null : roundTo(kgToLb(weightKg), 1)}
            onChange={(lb) => {
              setError(null);
              const next = toKg(lb, 'imperial');
              setWeightKg(next);
              if (targetWeightKg != null && profile?.goal === 'composition' && next != null && targetWeightKg >= next) {
                setTargetWeightKg(null);
              }
            }}
            min={66}
            max={550}
            step={0.2}
            placeholder={155}
            unit="lb"
            spacing={6}
            tickEvery={1}
            majorEvery={5}
            labelEvery={5}
            onClear={needsWeight ? undefined : resetWeight}
            clearLabel={savedWeight ? 'Undo' : 'Leave blank'}
          />
        ) : null}

        {beat === 'targetWeight' && unit === 'metric' ? (
          <NumberDial
            label={profile?.goal === 'composition' ? 'Goal weight in kilograms' : 'Target weight in kilograms'}
            value={targetWeightKg === null ? null : roundTo(targetWeightKg, 1)}
            onChange={(next) => {
              setError(null);
              setTargetWeightKg(next);
            }}
            min={targetMin}
            max={targetMax}
            step={0.1}
            placeholder={targetPlaceholder}
            unit="kg"
            spacing={6}
            tickEvery={0.5}
            majorEvery={1}
            labelEvery={1}
            onClear={needsTarget ? undefined : () => setTargetWeightKg(null)}
            clearLabel={needsTarget ? undefined : savedTarget ? 'Undo' : 'Keep current weight'}
          />
        ) : null}

        {beat === 'targetWeight' && unit === 'imperial' ? (
          <NumberDial
            label={profile?.goal === 'composition' ? 'Goal weight in pounds' : 'Target weight in pounds'}
            value={targetWeightKg === null ? null : roundTo(kgToLb(targetWeightKg), 1)}
            onChange={(lb) => {
              setError(null);
              setTargetWeightKg(toKg(lb, 'imperial'));
            }}
            min={roundTo(kgToLb(targetMin), 1)}
            max={roundTo(kgToLb(targetMax), 1)}
            step={0.2}
            placeholder={roundTo(kgToLb(targetPlaceholder), 1)}
            unit="lb"
            spacing={6}
            tickEvery={1}
            majorEvery={5}
            labelEvery={5}
            onClear={needsTarget ? undefined : () => setTargetWeightKg(null)}
            clearLabel={needsTarget ? undefined : savedTarget ? 'Undo' : 'Keep current weight'}
          />
        ) : null}
      </Beat>
    </Stage>
  );
}
