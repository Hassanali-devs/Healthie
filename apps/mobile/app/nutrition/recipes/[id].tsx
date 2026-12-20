import { recipeAllergens, RECIPES, scaleRecipe } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cine } from '@/src/run/components/Cinematic';
import { RunHeroPage } from '@/src/run/components/RunHeroPage';
import { useApp } from '@/src/state/app';
import { ServingStepper } from '@/src/ui/food/MealCard';
import { marketStill, mealStill } from '@/src/ui/food/mealStills';
import { Button } from '@/src/ui/kit';
import { formatFoodMass, unitsOf } from '@/src/units/prefs';

export default function RecipeDetail() {
  const { profile } = useApp();
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = RECIPES.find((item) => item.id === id);
  const [servings, setServings] = useState(1);
  if (!recipe) {
    return (
      <RunHeroPage
        id="recipe"
        photo={marketStill.source}
        aspect={marketStill.aspect}
        focusY={marketStill.focusY}
        title="Recipe"
        subtitle="We could not find this recipe."
        onBack={back}
      >
        {null}
      </RunHeroPage>
    );
  }
  const still = mealStill(recipe.id);
  const scaled = scaleRecipe(recipe, servings);
  const allergens = recipeAllergens(recipe);

  return (
    <RunHeroPage
      id="recipe"
      photo={still.source}
      aspect={still.aspect}
      focusY={still.focusY}
      title={recipe.name}
      titleLines={2}
      subtitle={recipe.summary}
      onBack={back}
      footer={<Button label="Grocery list" onPress={() => router.push('/nutrition/groceries')} />}
    >
      <View style={styles.figures}>
        {profile?.hideCalorieTargets ? null : <Figure value={scaled.nutrients.kcal} unit="kcal" />}
        <Figure value={scaled.nutrients.proteinG} unit="g protein" />
        <Figure value={scaled.nutrients.carbsG} unit="g carbs" />
        <Figure value={scaled.nutrients.fatG} unit="g fat" />
      </View>

      <View style={styles.headRow}>
        <Text accessibilityRole="header" style={styles.heading}>Ingredients</Text>
        <ServingStepper value={servings} step={1} min={1} max={12} label={`${recipe.name} servings`} onChange={setServings} />
      </View>
      {scaled.items.map((item) => (
        <View key={item.food.id} style={styles.ingredient}>
          <Text style={styles.ingredientName}>{item.food.name}</Text>
          <Text style={styles.ingredientMass}>{formatFoodMass(item.grams, unitsOf(profile).massUnit)}</Text>
        </View>
      ))}
      <Text style={styles.allergens}>{allergens.length ? `Contains ${allergens.join(', ')}` : 'No listed allergens'}</Text>

      <Text accessibilityRole="header" style={[styles.heading, styles.methodHeading]}>Method</Text>
      {recipe.steps.map((step, index) => (
        <View key={step} style={styles.step}>
          <Text style={styles.stepNumber}>{index + 1}</Text>
          <Text style={styles.stepText}>{step}</Text>
        </View>
      ))}
    </RunHeroPage>
  );
}

function Figure({ value, unit }: { value: number; unit: string }) {
  return (
    <View style={styles.figure}>
      <Text style={styles.figureValue}>{Math.round(value).toLocaleString('en-US')}</Text>
      <Text style={styles.figureUnit}>{unit}</Text>
    </View>
  );
}

function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/nutrition/meal-plan');
}

const styles = StyleSheet.create({
  figures: { flexDirection: 'row', gap: 12, marginTop: 4, marginBottom: 30 },
  figure: { flex: 1 },
  figureValue: { color: cine.ink, fontSize: 32, lineHeight: 36, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  figureUnit: { color: cine.soft, fontSize: 14, fontWeight: '600' },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  heading: { color: cine.ink, fontSize: 26, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.7 },
  ingredient: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.14)',
  },
  ingredientName: { flex: 1, color: cine.ink, fontSize: 17, fontWeight: '700' },
  ingredientMass: { color: cine.lime, fontSize: 20, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] },
  allergens: { color: cine.soft, fontSize: 14, fontWeight: '600', marginTop: 12 },
  methodHeading: { marginTop: 34, marginBottom: 10 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginBottom: 18 },
  stepNumber: { width: 34, color: cine.lime, fontSize: 40, lineHeight: 42, fontWeight: '900', fontStyle: 'italic' },
  stepText: { flex: 1, color: cine.ink, fontSize: 18, lineHeight: 25, fontWeight: '600', paddingTop: 8 },
});
