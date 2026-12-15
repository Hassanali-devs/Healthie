import { consolidateGroceries, recipesAllowed, RECIPES } from '@formiq/fitness-engine';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { groceryChecks, setGroceryCheck } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function Groceries() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const recipes = recipesAllowed(profile?.allergens ?? [], RECIPES);
  const items = consolidateGroceries(recipes.map((recipe) => ({ recipe, servings: 1 })));
  const load = useCallback(() => { if (db && account) groceryChecks(db, account.id).then(setChecks); }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <Screen>
      <StackHeader title="Groceries" />
      <Title subtitle="One serving of each allowed recipe. Oil you add yourself is not included.">List</Title>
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
            load();
          }}
        >
          <Card><Text style={{ color: theme.ink }}>{checks[item.foodId] ? '●' : '○'} {item.name} · {item.grams} g</Text></Card>
        </PressScale>
      ))}
    </Screen>
  );
}
