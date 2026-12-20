import { consolidateGroceries, groceryEntriesFromDietPlan, recipesAllowed, RECIPES } from '@flex/fitness-engine';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { getCurrentDietPlan, groceryChecks, setGroceryCheck } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { formatFoodMass, unitsOf } from '@/src/units/prefs';
import { Card, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { CheckLine } from '@/src/ui/CheckLine';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function Groceries() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [fromPlan, setFromPlan] = useState(false);
  const [items, setItems] = useState<{ foodId: string; name: string; grams: number }[]>([]);

  const load = useCallback(async () => {
    if (!db || !account) return;
    const [checkRows, diet] = await Promise.all([
      groceryChecks(db, account.id),
      getCurrentDietPlan(db, account.id),
    ]);
    setChecks(checkRows);
    if (diet) {
      setFromPlan(true);
      setItems(consolidateGroceries(groceryEntriesFromDietPlan(diet.plan)));
      return;
    }
    setFromPlan(false);
    const recipes = recipesAllowed(profile?.allergens ?? [], RECIPES);
    setItems(consolidateGroceries(recipes.map((recipe) => ({ recipe, servings: 1 }))));
  }, [db, account, profile?.allergens]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen>
      <StackHeader title="Groceries" />
      <Title subtitle={fromPlan ? 'From your accepted diet plan' : 'Allergen-filtered recipe ideas'}>Shopping list</Title>
      {!fromPlan ? (
        <Note
          title="No diet plan yet"
          body="Accept a diet plan to shop for this week’s meals. Showing allowed recipe ingredients until then."
        />
      ) : null}
      {items.length === 0 ? <Text style={{ color: theme.muted }}>No ingredients after allergen filters.</Text> : null}
      {items.map((item) => (
        <PressScale
          key={item.foodId}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !!checks[item.foodId] }}
          sense="select"
          onPress={async () => {
            if (!db || !account) return;
            await setGroceryCheck(db, account.id, item.foodId, !checks[item.foodId]);
            void load();
          }}
        >
          <Card>
            <CheckLine
              checked={!!checks[item.foodId]}
              strike
              label={item.name}
              detail={formatFoodMass(item.grams, unitsOf(profile).massUnit)}
            />
          </Card>
        </PressScale>
      ))}
    </Screen>
  );
}
