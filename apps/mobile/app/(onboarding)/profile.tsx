import { feetInchesToCm, kgToLb, roundTo, suggestedGoalWeeks, toKg, type LengthUnit, type UnitPrefs, type WeightUnit } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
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
} from '@/src/ui/cinematic';
import { UnitsPicker } from '@/src/units/UnitsPicker';
import { unitsOf, withUnitPrefs } from '@/src/units/prefs';

type TimelinePick = 'ongoing' | 'suggested' | 'custom';

export default function ProfileSetup() {
  const { db, account, profile, refresh } = useApp();
  const params = useLocalSearchParams<{ beat?: string }>();
  const beats = useMemo(() => bodyBeatsForGoal(profile?.goal), [profile?.goal]);
  const pager = useBeats(beats);
  const [name, setName] = useState(profile?.displayName ?? '');
  const [prefs, setPrefs] = useState<UnitPrefs>(unitsOf(profile));
  const [ageYears, setAgeYears] = useState<number | null>(profile?.ageYears || null);
  const [heightCm, setHeightCm] = useState<number | null>(profile?.heightCm ?? null);
  const [weightKg, setWeightKg] = useState<number | null>(profile?.weightKg ?? null);
  const [targetWeightKg, setTargetWeightKg] = useState<number | null>(profile?.targetWeightKg ?? null);
  const suggestedWeeks = suggestedGoalWeeks(weightKg, targetWeightKg);
  const [timelinePick, setTimelinePick] = useState<TimelinePick | null>(() => {
    if (!profile?.timelineChosen) return null;
    if (!profile.timelineWeeks) return 'ongoing';
    if (suggestedGoalWeeks(profile.weightKg, profile.targetWeightKg) === profile.timelineWeeks) return 'suggested';
    return 'custom';
  });
  const [customWeeks, setCustomWeeks] = useState<number | null>(profile?.timelineWeeks ?? null);
  const [heightEdited, setHeightEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resolvedWeeks =
    timelinePick === 'ongoing' ? null : timelinePick === 'suggested' ? suggestedWeeks : timelinePick === 'custom' ? customWeeks : null;
  const timelineChosen = timelinePick === 'ongoing' || (timelinePick === 'suggested' && !!suggestedWeeks) || (timelinePick === 'custom' && !!customWeeks);
  const savedHeight = profile?.heightCm ?? null;
  const savedWeight = profile?.weightKg ?? null;
  const savedTarget = profile?.targetWeightKg ?? null;
  const { beat } = pager;
  const weightUnit: WeightUnit = prefs.weightUnit;
  const lengthUnit: LengthUnit = prefs.lengthUnit;
  const story = {
    ...storyOf(profile, account),
    name,
    unitSystem: prefs.weightUnit === 'lb' || prefs.lengthUnit === 'in' ? ('imperial' as const) : ('metric' as const),
    weightUnit,
    lengthUnit,
    ageYears,
    heightCm,
    weightKg,
    targetWeightKg,
    timelineWeeks: resolvedWeeks,
    timelineChosen,
  };
  const { chapter, step } = intake.position(beat, beats.includes('targetWeight') ? [] : (['targetWeight'] as IntakeBeat[]));

  useEffect(() => {
    if (params.beat === 'timeline' && beats.includes('timeline')) pager.goTo('timeline');
    // Jump once when Settings opens this beat. pager identity changes every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.beat]);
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
    if (!timelineChosen) {
      pager.goTo('timeline');
      return setError('Choose ongoing, or confirm how many weeks this goal should run.');
    }
    await saveProfile(
      db,
      withUnitPrefs(
        {
          ...(profile ?? emptyProfile(account.id)),
          displayName: name.trim(),
          sex: profile?.sex ?? null,
          ageYears,
          heightCm,
          weightKg,
          targetWeightKg: nextTarget,
          timelineWeeks: resolvedWeeks,
          timelineChosen: true,
        },
        prefs,
      ),
    );
    await refresh();
    if (profile?.onboardingComplete) {
      leaveStage();
      return;
    }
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
      pager.next();
      return;
    }

    if (beat === 'timeline') {
      if (!timelineChosen) return setError('Choose ongoing, or confirm how many weeks this goal should run.');
      const resolvedTarget =
        profile?.goal === 'consistency'
          ? null
          : (targetWeightKg ?? (profile?.goal === 'strength' || profile?.goal === 'fitness' ? weightKg : null));
      return save(resolvedTarget);
    }

    if (pager.atEnd) {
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
    if (!weightKg) return weightUnit === 'kg' ? 65 : 143;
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
      sex={story.sex}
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
              (beat === 'targetWeight' && needsTarget && targetWeightKg == null) ||
              (beat === 'timeline' && !timelineChosen)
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

        {beat === 'units' ? <UnitsPicker value={prefs} onChange={setPrefs} /> : null}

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

        {beat === 'height' && lengthUnit === 'cm' ? (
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

        {beat === 'height' && lengthUnit === 'in' ? (
          <NumberDial
            label="Height in feet and inches"
            value={heightCm === null ? null : Math.round(heightCm / 2.54)}
            onChange={(inches) => setHeight(feetInchesToCm(Math.floor(inches / 12), inches % 12))}
            min={48}
            max={90}
            placeholder={67}
            format={formatInches}
            typed="feetInches"
            tickLabel={(inches) => `${inches / 12}′`}
            spacing={14}
            majorEvery={12}
            labelEvery={12}
            onClear={resetHeight}
            clearLabel={savedHeight ? 'Undo' : 'Leave blank'}
          />
        ) : null}

        {beat === 'weight' && weightUnit === 'kg' ? (
          <NumberDial
            label="Weight in kilograms"
            value={weightKg === null ? null : roundTo(weightKg, 1)}
            onChange={(next) => {
              setError(null);
              setWeightKg(next);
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

        {beat === 'weight' && weightUnit === 'lb' ? (
          <NumberDial
            label="Weight in pounds"
            value={weightKg === null ? null : roundTo(kgToLb(weightKg), 1)}
            onChange={(lb) => {
              setError(null);
              const next = toKg(lb, 'lb');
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

        {beat === 'targetWeight' && weightUnit === 'kg' ? (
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

        {beat === 'targetWeight' && weightUnit === 'lb' ? (
          <NumberDial
            label={profile?.goal === 'composition' ? 'Goal weight in pounds' : 'Target weight in pounds'}
            value={targetWeightKg === null ? null : roundTo(kgToLb(targetWeightKg), 1)}
            onChange={(lb) => {
              setError(null);
              setTargetWeightKg(toKg(lb, 'lb'));
            }}
            min={roundTo(kgToLb(targetMin), 1)}
            max={roundTo(kgToLb(targetMax), 1)}
            step={0.2}
            placeholder={!weightKg ? 143 : roundTo(kgToLb(targetPlaceholder), 1)}
            unit="lb"
            spacing={6}
            tickEvery={1}
            majorEvery={5}
            labelEvery={5}
            onClear={needsTarget ? undefined : () => setTargetWeightKg(null)}
            clearLabel={needsTarget ? undefined : savedTarget ? 'Undo' : 'Keep current weight'}
          />
        ) : null}

        {beat === 'timeline' ? (
          <>
            <MarqueeChoice
              label="Goal timeline"
              options={
                [
                  { value: 'ongoing', label: 'Ongoing', detail: 'No end date. Each week is just the current rhythm.' },
                  ...(suggestedWeeks
                    ? [{ value: 'suggested' as const, label: `${suggestedWeeks} weeks`, detail: 'A steady pace for the target you set. Confirm if this feels right.' }]
                    : []),
                  { value: 'custom', label: 'Choose a length', detail: 'Pick the number of weeks yourself.' },
                ] as ChoiceOption<TimelinePick>[]
              }
              value={timelinePick}
              onChange={(value) => {
                setError(null);
                setTimelinePick(value);
                if (value === 'custom' && customWeeks == null) setCustomWeeks(suggestedWeeks ?? 12);
              }}
            />
            {timelinePick === 'custom' ? (
              <NumberDial
                label="Goal length in weeks"
                value={customWeeks}
                onChange={(next) => {
                  setError(null);
                  setCustomWeeks(next);
                }}
                min={4}
                max={52}
                step={1}
                placeholder={suggestedWeeks ?? 12}
                unit="weeks"
                spacing={10}
                tickEvery={1}
                majorEvery={4}
                labelEvery={4}
              />
            ) : null}
          </>
        ) : null}
      </Beat>
    </Stage>
  );
}
