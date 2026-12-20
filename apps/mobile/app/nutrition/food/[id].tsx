import { displayMass, massToGrams, nutrientsForGrams } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { addMeal, getFood, type FoodRow } from '@/src/data/db';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { useLogDate } from '@/src/state/useLogDate';
import {
  FinePrint,
  MarqueeChoice,
  NumberDial,
  Stage,
  StageCTA,
  StageError,
  leaveStage,
  type ChoiceOption,
} from '@/src/ui/cinematic';
import { foodNoteText, mealForNow } from '@/src/ui/food/foodText';
import { foodPhotoKey } from '@/src/ui/food/foodPhoto';
import { mealPhotoKey } from '@/src/ui/photos';
import { UnitSwitch } from '@/src/units/UnitSwitch';
import { useUnits } from '@/src/units/useUnits';

const MEALS: ChoiceOption<'Breakfast' | 'Lunch' | 'Dinner' | 'Snack'>[] = [
  { value: 'Breakfast', label: 'Breakfast', detail: 'Morning' },
  { value: 'Lunch', label: 'Lunch', detail: 'Midday' },
  { value: 'Dinner', label: 'Dinner', detail: 'Evening' },
  { value: 'Snack', label: 'Snack', detail: 'Between' },
];

export default function FoodServing() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account } = useApp();
  const { past, logDate, dated } = useLogDate();
  const units = useUnits();
  const massUnit = units.massUnit;
  const ounces = massUnit === 'oz';
  const [food, setFood] = useState<FoodRow | null>(null);
  const [grams, setGrams] = useState<number | null>(100);
  const [meal, setMeal] = useState<'Breakfast' | 'Lunch' | 'Dinner' | 'Snack'>(() => mealForNow());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (db && id) getFood(db, String(id)).then(setFood);
  }, [db, id]);

  const amount = grams ?? 0;
  const nutrients = food && amount > 0 ? nutrientsForGrams(food.per100g, amount) : null;
  const photo = food ? (foodPhotoKey(food.name) ?? mealPhotoKey(food.name)) : 'meal_bowl';

  async function save() {
    if (!db || !account || !food || !nutrients || amount <= 0) {
      return setError(ounces ? 'Enter ounces greater than zero.' : 'Enter grams greater than zero.');
    }
    await addMeal(db, account.id, { localDate: logDate(), mealType: meal, food, grams: amount, nutrients });
    void sense.play('success');
    if (past) router.dismissTo({ pathname: '/nutrition/diary', params: { date: past } });
    else router.replace('/(tabs)/fuel');
  }

  const unitSwitch = (
    <UnitSwitch
      label="Food unit"
      value={massUnit}
      options={[{ value: 'g', label: 'g' }, { value: 'oz', label: 'oz' }]}
      onChange={(next) => void units.patchUnits({ massUnit: next })}
    />
  );

  return (
    <Stage
      photo={photo}
      chapters={[
        { id: 'capture', label: 'Capture' },
        { id: 'confirm', label: 'Confirm' },
      ]}
      active={1}
      copy={{
        key: `serve-${food?.id ?? 'x'}-${meal}-${amount}`,
        eyebrow: dated('Confirm serving'),
        title: food ? `How much *${food.name}*?` : 'How much?',
        subtitle: nutrients
          ? `${nutrients.kcal} kcal · P ${nutrients.proteinG} · C ${nutrients.carbsG} · F ${nutrients.fatG}`
          : ounces ? 'Set ounces, pick a meal, then log.' : 'Set grams, pick a meal, then log.',
      }}
      onBack={leaveStage}
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA
            id="log"
            label={nutrients ? `Log ${nutrients.kcal} kcal` : 'Log food'}
            onPress={save}
            disabled={!food || amount <= 0}
          />
        </>
      }
    >
      <NumberDial
        card={{ title: 'Amount', unitSwitch }}
        key={massUnit}
        label={ounces ? 'Ounces' : 'Grams'}
        value={grams === null ? null : ounces ? displayMass(grams, 'oz') : grams}
        onChange={(next) => {
          setError(null);
          setGrams(massToGrams(next, massUnit));
        }}
        min={ounces ? 0.4 : 10}
        max={ounces ? 28 : 800}
        step={ounces ? 0.1 : 1}
        placeholder={ounces ? 3.5 : 100}
        unit={massUnit}
        spacing={ounces ? 10 : 12}
        clearInline
        onClear={() => setGrams(null)}
        clearLabel="Clear"
      />
      <View style={styles.gap} />
      <MarqueeChoice label="Meal" options={MEALS} value={meal} onChange={setMeal} />
      {nutrients ? (
        <View style={styles.macroCard}>
          <MacroCell label="Protein" value={`${nutrients.proteinG} g`} />
          <MacroCell label="Carbs" value={`${nutrients.carbsG} g`} />
          <MacroCell label="Fat" value={`${nutrients.fatG} g`} />
        </View>
      ) : null}
      {food?.note ? <FinePrint>{foodNoteText(food.note)}</FinePrint> : null}
    </Stage>
  );
}

function MacroCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.macroCell}>
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { height: 16 },
  macroCard: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
    marginBottom: 4,
  },
  macroCell: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  macroLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  macroValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
});
