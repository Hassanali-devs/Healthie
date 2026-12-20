import { recipeAllergens, RECIPES, scaleRecipe } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { servingsText } from '@/src/ui/food/foodText';
import { useTheme } from '@/src/ui/theme';
import { useApp } from '@/src/state/app';
import { formatFoodMass, unitsOf } from '@/src/units/prefs';

export default function RecipeDetail() {
  const theme = useTheme();
  const { profile } = useApp();
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = RECIPES.find((item) => item.id === id);
  const [servings, setServings] = useState(1);
  if (!recipe) return <Screen><StackHeader title="Recipe" /><Title>Recipe not found.</Title></Screen>;
  const scaled = scaleRecipe(recipe, servings);
  return (
    <Screen footer={<Button label="Grocery list" onPress={() => router.push('/nutrition/groceries')} />}>
      <StackHeader title="Recipe" />
      <Title subtitle={recipe.summary}>{recipe.name}</Title>
      <Text style={{ color: theme.muted }}>Allergens: {recipeAllergens(recipe).join(', ') || 'none listed'}</Text>
      <Text style={{ color: theme.ink, fontWeight: '700', marginTop: 12 }}>{servingsText(servings)}</Text>
      <Button label="Fewer servings" variant="soft" onPress={() => setServings((value) => Math.max(1, value - 1))} />
      <Button label="More servings" variant="soft" onPress={() => setServings((value) => Math.min(12, value + 1))} />
      <Card>
        {scaled.items.map((item) => <Text key={item.food.id} style={{ color: theme.ink, marginBottom: 6 }}>{item.food.name} · {formatFoodMass(item.grams, unitsOf(profile).massUnit)}</Text>)}
        <Text style={{ color: theme.muted, marginTop: 8 }}>{profile?.hideCalorieTargets ? `${Math.round(scaled.nutrients.proteinG)} g protein` : `${scaled.nutrients.kcal} kcal`} in total</Text>
      </Card>
      {recipe.steps.map((step) => <Text key={step} style={{ color: theme.ink, marginBottom: 8 }}>{step}</Text>)}
    </Screen>
  );
}
