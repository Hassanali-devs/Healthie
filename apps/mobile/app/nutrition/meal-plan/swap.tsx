import { applyDietSlotPatch, recipeById, scaleRecipe, suggestDietSwaps, type MealType } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { getCurrentDietPlan, replaceDietPlanFromPatch } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Button, Card, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function DietSwap() {
  const theme = useTheme();
  const { weekday: weekdayParam, mealType: mealTypeParam } = useLocalSearchParams<{
    weekday?: string;
    mealType?: string;
  }>();
  const { db, account, refresh } = useApp();
  const weekday = Number(weekdayParam ?? 0);
  const mealType = (mealTypeParam ?? 'Lunch') as MealType;
  const [options, setOptions] = useState<
    { recipeId: string; name: string; servings: number; nutrients: { kcal: number; proteinG: number } }[]
  >([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!db || !account) return;
    getCurrentDietPlan(db, account.id).then((stored) => {
      if (!stored) {
        setError('No active diet plan.');
        return;
      }
      setOptions(suggestDietSwaps(stored.plan, weekday, mealType));
    });
  }, [db, account, weekday, mealType]);

  async function apply(recipeId: string, servings: number) {
    if (!db || !account) return;
    const stored = await getCurrentDietPlan(db, account.id);
    if (!stored) return;
    const next = applyDietSlotPatch(stored.plan, { weekday, mealType, recipeId, servings });
    await replaceDietPlanFromPatch(db, account.id, next, `Swapped ${mealType} to ${recipeById(recipeId)?.name ?? recipeId}.`);
    await refresh();
    router.back();
  }

  return (
    <Screen>
      <StackHeader title="Swap meal" />
      <Title subtitle={`${mealType} · ${DAYS[weekday] ?? 'This week'}`}>Pick an alternative</Title>
      {error ? <Note title="Can’t swap yet" body={error} /> : null}
      {!error && options.length === 0 ? (
        <Note title="No close match" body="Nothing else is close enough on calories and protein without your allergens." />
      ) : null}
      {options.map((option) => {
        const recipe = recipeById(option.recipeId);
        const scaled = recipe ? scaleRecipe(recipe, option.servings) : null;
        return (
          <Card key={option.recipeId}>
            <Text style={{ color: theme.ink, fontWeight: '700' }}>{option.name}</Text>
            <Text style={{ color: theme.muted, marginTop: 4 }}>
              {scaled
                ? `${scaled.nutrients.kcal} kcal · ${Math.round(scaled.nutrients.proteinG)}g protein`
                : `${option.nutrients.kcal} kcal`}
            </Text>
            <Button
              label="Use this"
              variant="soft"
              onPress={() => void apply(option.recipeId, option.servings)}
            />
          </Card>
        );
      })}
    </Screen>
  );
}
