import { applyDietSlotPatch, dietDayForWeekday, recipeById, suggestDietSwaps, type MealType } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { getCurrentDietPlan, replaceDietPlanFromPatch, type StoredDietPlan } from '@/src/data/db';
import { cine } from '@/src/run/components/Cinematic';
import { RunHeroPage } from '@/src/run/components/RunHeroPage';
import { useApp } from '@/src/state/app';
import { MealAction, MealCard } from '@/src/ui/food/MealCard';
import { marketStill, mealStill } from '@/src/ui/food/mealStills';
import { Note } from '@/src/ui/kit';
import { StaggerItem } from '@/src/ui/motion';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function DietSwap() {
  const { weekday: weekdayParam, mealType: mealTypeParam } = useLocalSearchParams<{
    weekday?: string;
    mealType?: string;
  }>();
  const { db, account, refresh } = useApp();
  const weekday = Number(weekdayParam ?? 0);
  const mealType = (mealTypeParam ?? 'Lunch') as MealType;
  /** Undefined until it has loaded. */
  const [stored, setStored] = useState<StoredDietPlan | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!db || !account) return;
    void getCurrentDietPlan(db, account.id).then(setStored);
  }, [db, account]);

  const options = useMemo(() => (stored ? suggestDietSwaps(stored.plan, weekday, mealType) : []), [stored, weekday, mealType]);
  const slot = stored ? dietDayForWeekday(stored.plan, weekday)?.slots.find((entry) => entry.mealType === mealType) : undefined;
  const current = slot ? recipeById(slot.recipeId) : undefined;
  const still = current ? mealStill(current.id) : marketStill;

  async function apply(recipeId: string, servings: number) {
    if (!db || !account || busy) return;
    setBusy(true);
    setError(null);
    try {
      const latest = await getCurrentDietPlan(db, account.id);
      if (!latest) {
        setStored(null);
        return;
      }
      const next = applyDietSlotPatch(latest.plan, { weekday, mealType, recipeId, servings });
      await replaceDietPlanFromPatch(db, account.id, next, `Swapped ${mealType} to ${recipeById(recipeId)?.name ?? recipeId}.`);
      await refresh();
      back();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not swap this meal.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <RunHeroPage
      id="dietSwap"
      photo={still.source}
      aspect={still.aspect}
      focusY={still.focusY}
      title={`Swap ${mealType.toLowerCase()}`}
      subtitle={current ? `${DAYS[weekday] ?? 'This week'}, instead of ${current.name.toLowerCase()}` : (DAYS[weekday] ?? 'This week')}
      onBack={back}
    >
      {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
      {stored === null ? <Note title="Can’t swap yet" body="No active diet plan." /> : null}
      {stored && options.length === 0 ? (
        <Note title="No close match" body="Nothing else is close enough on calories and protein without your allergens." />
      ) : null}
      {options.map((option, index) => (
        <StaggerItem key={option.recipeId} index={index}>
          <MealCard
            recipeId={option.recipeId}
            name={option.name}
            mealType={mealType}
            kcal={stored?.plan.targetsSnapshot.hideCalories ? null : option.nutrients.kcal}
            proteinG={option.nutrients.proteinG}
            onOpen={() => router.push(`/nutrition/recipes/${option.recipeId}`)}
          >
            <MealAction label="Use this" primary grow disabled={busy} onPress={() => void apply(option.recipeId, option.servings)} />
          </MealCard>
        </StaggerItem>
      ))}
    </RunHeroPage>
  );
}

function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/nutrition/meal-plan');
}

const styles = StyleSheet.create({
  error: { color: cine.amber, fontSize: 15, lineHeight: 21, fontWeight: '600', marginBottom: 16 },
});
