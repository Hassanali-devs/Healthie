import { recipesAllowed, scaleRecipe, RECIPES } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { addMeal } from '@/src/data/db';
import { currentWeek, todayISO } from '@/src/data/dates';
import { confirmMealPlanWeek, saveRecipeEvent } from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function MealPlan() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const recipes = recipesAllowed(profile?.allergens ?? []);
  const week = currentWeek();
  return (
    <Screen>
      <StackHeader title="Meal plan" right={<Pressable onPress={() => router.push('/nutrition/groceries')}><Text style={{ color: theme.primary }}>Grocery</Text></Pressable>} />
      <Title>Ideas</Title>
      <Button
        label="Confirm this week’s meal plan"
        variant="soft"
        onPress={async () => {
          if (!db || !account) return;
          await confirmMealPlanWeek(db, account.id, `${week.from}_${week.to}`);
        }}
      />
      {recipes.map((recipe) => {
        const scaled = scaleRecipe(recipe, 1);
        return (
          <Card key={recipe.id}>
            <Text style={{ color: theme.ink, fontWeight: '700' }}>{recipe.name}</Text>
            <Text style={{ color: theme.muted }}>{scaled.nutrients.kcal} kcal · {recipe.summary}</Text>
            <Text style={{ color: theme.primary, marginTop: 8 }} onPress={() => router.push(`/nutrition/recipes/${recipe.id}`)}>Details</Text>
            <Text style={{ color: theme.primary, marginTop: 8 }} onPress={async () => {
              if (!db || !account) return;
              await saveRecipeEvent(db, account.id, recipe.id);
              for (const item of scaled.items) {
                await addMeal(db, account.id, { localDate: todayISO(), mealType: 'Lunch', food: { ...item.food, userId: null }, grams: item.grams, nutrients: item.nutrients });
              }
              router.push('/nutrition/diary');
            }}>Add to today</Text>
          </Card>
        );
      })}
      {RECIPES.length !== recipes.length ? <Text style={{ color: theme.muted }}>Some recipes were excluded by your allergen list.</Text> : null}
    </Screen>
  );
}
