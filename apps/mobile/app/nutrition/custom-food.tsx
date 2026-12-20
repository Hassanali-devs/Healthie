import { router } from 'expo-router';
import { useState } from 'react';
import { addCustomFood } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { useLogDate } from '@/src/state/useLogDate';
import { formatFoodMass, unitsOf } from '@/src/units/prefs';
import { Beat, BigInput, FinePrint, NumberDial, Stage, StageCTA, StageError, leaveStage, useBeats } from '@/src/ui/cinematic';

const BEATS = ['name', 'kcal', 'protein', 'carbs', 'fat'] as const;

export default function CustomFood() {
  const { db, account, profile } = useApp();
  const per = formatFoodMass(100, unitsOf(profile).massUnit);
  const { past } = useLogDate();
  const pager = useBeats(BEATS);
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState<number | null>(null);
  const [protein, setProtein] = useState<number | null>(null);
  const [carbs, setCarbs] = useState<number | null>(null);
  const [fat, setFat] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { beat } = pager;

  async function save() {
    if (!db || !account) return;
    const values = [kcal, protein, carbs, fat];
    if (!name.trim() || values.some((value) => value == null || !Number.isFinite(value) || value < 0)) {
      return setError(`Name is required. Nutrients per ${per} must be zero or greater.`);
    }
    const id = await addCustomFood(db, account.id, {
      name,
      per100g: { kcal: kcal!, proteinG: protein!, carbsG: carbs!, fatG: fat! },
      allergens: [],
    });
    router.replace({ pathname: '/nutrition/food/[id]', params: past ? { id, date: past } : { id } });
  }

  function advance() {
    setError(null);
    if (beat === 'name' && !name.trim()) return setError('Give the food a name.');
    if (beat === 'kcal' && (kcal == null || kcal < 0)) return setError(`Enter calories per ${per} (0 or more).`);
    if (beat === 'protein' && (protein == null || protein < 0)) return setError(`Enter protein per ${per}.`);
    if (beat === 'carbs' && (carbs == null || carbs < 0)) return setError(`Enter carbs per ${per}.`);
    if (pager.atEnd) return save();
    pager.next();
  }

  const copy =
    beat === 'name'
      ? { key: 'name', eyebrow: 'Custom food', title: 'Name this *food*', subtitle: `Per ${per}.` }
      : beat === 'kcal'
        ? { key: 'kcal', eyebrow: name || 'Custom food', title: `Calories per *${per}*` }
        : beat === 'protein'
          ? { key: 'protein', eyebrow: name || 'Custom food', title: `Protein per *${per}*` }
          : beat === 'carbs'
            ? { key: 'carbs', eyebrow: name || 'Custom food', title: `Carbs per *${per}*` }
            : { key: 'fat', eyebrow: name || 'Custom food', title: `Fat per *${per}*`, subtitle: 'Next you’ll set the serving size.' };

  return (
    <Stage
      photo="breakfast"
      chapters={[
        { id: 'capture', label: 'Capture' },
        { id: 'confirm', label: 'Confirm' },
      ]}
      active={0}
      step={{ index: pager.index, count: pager.count }}
      copy={copy}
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
          <StageCTA
            id={beat}
            label={pager.atEnd ? 'Save & set serving' : 'Continue'}
            tone={beat === 'name' && !name.trim() ? 'skip' : 'commit'}
            onPress={advance}
          />
        </>
      }
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'name' ? (
          <BigInput
            label="Food name"
            value={name}
            onChangeText={(value) => {
              setError(null);
              setName(value);
            }}
            placeholder="Homemade bowl"
            autoFocus
            autoCapitalize="sentences"
            returnKeyType="next"
            onSubmitEditing={advance}
          />
        ) : null}
        {beat === 'kcal' ? (
          <NumberDial card={{ title: 'Calories' }} clearInline label="Calories" value={kcal} onChange={setKcal} min={0} max={900} placeholder={150} unit="kcal" spacing={10} onClear={() => setKcal(null)} clearLabel="Clear" />
        ) : null}
        {beat === 'protein' ? (
          <NumberDial card={{ title: 'Protein' }} clearInline label="Protein" value={protein} onChange={setProtein} min={0} max={100} placeholder={10} unit="g" spacing={8} onClear={() => setProtein(null)} clearLabel="Clear" />
        ) : null}
        {beat === 'carbs' ? (
          <NumberDial card={{ title: 'Carbs' }} clearInline label="Carbs" value={carbs} onChange={setCarbs} min={0} max={100} placeholder={20} unit="g" spacing={8} onClear={() => setCarbs(null)} clearLabel="Clear" />
        ) : null}
        {beat === 'fat' ? (
          <NumberDial card={{ title: 'Fat' }} clearInline label="Fat" value={fat} onChange={setFat} min={0} max={100} placeholder={5} unit="g" spacing={8} onClear={() => setFat(null)} clearLabel="Clear" />
        ) : null}
      </Beat>
      <FinePrint>{`All values are per ${per}${unitsOf(profile).massUnit === 'oz' ? ' (100 g)' : ''}. Serving size comes next.`}</FinePrint>
    </Stage>
  );
}
