import { feetInchesToCm, kgToLb, roundTo, toKg } from '@formiq/fitness-engine';
import { router } from 'expo-router';
import { useState } from 'react';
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
  formatInches,
  intake,
  leaveStage,
  storyOf,
  useBeats,
  type ChoiceOption,
  type IntakeBeat,
  type Units,
} from '@/src/ui/cinematic';

const BEATS: readonly IntakeBeat[] = ['name', 'units', 'age', 'height', 'weight'];

const UNITS: ChoiceOption<Units>[] = [
  { value: 'metric', label: 'Metric', detail: 'Centimeters and kilograms' },
  { value: 'imperial', label: 'Imperial', detail: 'Feet, inches and pounds' },
];

export default function ProfileSetup() {
  const { db, account, profile, refresh } = useApp();
  const pager = useBeats(BEATS);
  const [name, setName] = useState(profile?.displayName ?? '');
  const [unit, setUnit] = useState<Units>(profile?.unitSystem ?? 'metric');
  const [ageYears, setAgeYears] = useState<number | null>(profile?.ageYears || null);
  const [heightCm, setHeightCm] = useState<number | null>(profile?.heightCm ?? null);
  const [weightKg, setWeightKg] = useState<number | null>(profile?.weightKg ?? null);
  const [heightEdited, setHeightEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savedHeight = profile?.heightCm ?? null;
  const savedWeight = profile?.weightKg ?? null;
  const { beat } = pager;
  const story = { ...storyOf(profile, account), name, unitSystem: unit, ageYears, heightCm, weightKg };
  const { chapter, step } = intake.position(beat);

  async function save() {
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
    });
    await refresh();
    router.push('/(onboarding)/training');
  }

  function advance() {
    setError(null);
    if (pager.atEnd) return save();
    pager.next();
  }

  function setHeight(next: number | null, edited = true) {
    setError(null);
    setHeightEdited(edited);
    setHeightCm(next);
  }

  const resetHeight = heightCm !== savedHeight ? () => setHeight(savedHeight, false) : undefined;
  const resetWeight = weightKg !== savedWeight ? () => setWeightKg(savedWeight) : undefined;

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
          <StageCTA id={beat} {...intake.cta(beat, story)} onPress={advance} />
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
            onChange={setWeightKg}
            min={30}
            max={250}
            step={0.1}
            placeholder={70}
            unit="kg"
            spacing={6}
            tickEvery={0.5}
            majorEvery={1}
            labelEvery={1}
            onClear={resetWeight}
            clearLabel={savedWeight ? 'Undo' : 'Leave blank'}
          />
        ) : null}

        {beat === 'weight' && unit === 'imperial' ? (
          <NumberDial
            label="Weight in pounds"
            value={weightKg === null ? null : roundTo(kgToLb(weightKg), 1)}
            onChange={(lb) => setWeightKg(toKg(lb, 'imperial'))}
            min={66}
            max={550}
            step={0.2}
            placeholder={155}
            unit="lb"
            spacing={6}
            tickEvery={1}
            majorEvery={5}
            labelEvery={5}
            onClear={resetWeight}
            clearLabel={savedWeight ? 'Undo' : 'Leave blank'}
          />
        ) : null}
      </Beat>
    </Stage>
  );
}
