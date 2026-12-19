import { roundTo } from './units';

export type Nutrients = {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

export type Food = {
  id: string;
  name: string;
  source: 'fixture-approximate' | 'usda-fdc' | 'custom' | 'snap-estimate' | string;
  per100g: Nutrients;
  allergens: string[];
  note: string;
};

export type RecipeItem = { foodId: string; grams: number };

export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export type Recipe = {
  id: string;
  name: string;
  summary: string;
  servings: number;
  items: RecipeItem[];
  steps: string[];
  /** Preferred slots for diet-plan placement. */
  mealTypes?: MealType[];
  /** Soft tags for journey fuelFocus (e.g. carb-aware, desi, high-protein). */
  tags?: string[];
};

export function nutrientsForGrams(per100g: Nutrients, grams: number): Nutrients {
  if (!Number.isFinite(grams) || grams < 0) throw new Error('Grams must be zero or greater.');
  const factor = grams / 100;
  return {
    kcal: roundTo(per100g.kcal * factor, 0),
    proteinG: roundTo(per100g.proteinG * factor, 1),
    carbsG: roundTo(per100g.carbsG * factor, 1),
    fatG: roundTo(per100g.fatG * factor, 1),
  };
}

export function sumNutrients(items: Nutrients[]): Nutrients {
  return items.reduce(
    (total, item) => ({
      kcal: total.kcal + item.kcal,
      proteinG: roundTo(total.proteinG + item.proteinG, 1),
      carbsG: roundTo(total.carbsG + item.carbsG, 1),
      fatG: roundTo(total.fatG + item.fatG, 1),
    }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
}

/** Atwater-style energy from macros. Label calories can differ because of fiber, alcohol and rounding. */
export function macroEnergyKcal(nutrients: Pick<Nutrients, 'proteinG' | 'carbsG' | 'fatG'>): number {
  return roundTo(nutrients.proteinG * 4 + nutrients.carbsG * 4 + nutrients.fatG * 9, 0);
}

export function explainEnergyGap(labelKcal: number, nutrients: Nutrients): string {
  const fromMacros = macroEnergyKcal(nutrients);
  const gap = labelKcal - fromMacros;
  if (Math.abs(gap) <= 5) return 'Label calories and macro math agree within rounding.';
  return `Label calories differ from protein/carb/fat math by ${gap} kcal. Fiber, alcohol and rounding can cause that. The saved entry keeps the label calories.`;
}

export const FOODS: Food[] = [
  { id: 'oats', name: 'Rolled oats, dry', source: 'fixture-approximate', per100g: { kcal: 389, proteinG: 16.9, carbsG: 66.3, fatG: 6.9 }, allergens: ['gluten'], note: 'Approximate fixture. Not a live USDA record. Oats may have gluten cross-contact.' },
  { id: 'yogurt', name: 'Plain yogurt', source: 'fixture-approximate', per100g: { kcal: 61, proteinG: 3.5, carbsG: 4.7, fatG: 3.3 }, allergens: ['dairy'], note: 'Approximate fixture. Not a live USDA record.' },
  { id: 'blueberries', name: 'Blueberries', source: 'fixture-approximate', per100g: { kcal: 57, proteinG: 0.7, carbsG: 14.5, fatG: 0.3 }, allergens: [], note: 'Approximate fixture. Not a live USDA record.' },
  { id: 'chicken-breast', name: 'Chicken breast, cooked', source: 'fixture-approximate', per100g: { kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6 }, allergens: [], note: 'Approximate fixture. Not a live USDA record.' },
  { id: 'rice', name: 'Cooked white rice', source: 'fixture-approximate', per100g: { kcal: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3 }, allergens: [], note: 'Approximate fixture. Not a live USDA record.' },
  { id: 'salmon', name: 'Salmon, cooked', source: 'fixture-approximate', per100g: { kcal: 208, proteinG: 20.4, carbsG: 0, fatG: 13.4 }, allergens: ['fish'], note: 'Approximate fixture. Not a live USDA record.' },
  { id: 'spinach', name: 'Spinach, raw', source: 'fixture-approximate', per100g: { kcal: 23, proteinG: 2.9, carbsG: 3.6, fatG: 0.4 }, allergens: [], note: 'Approximate fixture. Not a live USDA record.' },
  { id: 'egg', name: 'Egg, whole', source: 'fixture-approximate', per100g: { kcal: 143, proteinG: 12.6, carbsG: 0.7, fatG: 9.5 }, allergens: ['eggs'], note: 'Approximate fixture. Not a live USDA record. One large egg is about 50 g.' },
  { id: 'banana', name: 'Banana', source: 'fixture-approximate', per100g: { kcal: 89, proteinG: 1.1, carbsG: 22.8, fatG: 0.3 }, allergens: [], note: 'Approximate fixture. Not a live USDA record.' },
  { id: 'roti', name: 'Whole-wheat roti', source: 'fixture-approximate', per100g: { kcal: 297, proteinG: 9.8, carbsG: 49, fatG: 7.4 }, allergens: ['gluten'], note: 'Approximate fixture for a homemade roti. Oil and size change the total.' },
  { id: 'dal', name: 'Cooked masoor dal', source: 'fixture-approximate', per100g: { kcal: 116, proteinG: 9, carbsG: 20, fatG: 0.4 }, allergens: [], note: 'Approximate fixture. Tadka oil is not included.' },
  { id: 'olive-oil', name: 'Olive oil', source: 'fixture-approximate', per100g: { kcal: 884, proteinG: 0, carbsG: 0, fatG: 100 }, allergens: [], note: 'Approximate fixture. 5 ml is about 4.5 g.' },
  { id: 'chickpeas', name: 'Cooked chickpeas', source: 'fixture-approximate', per100g: { kcal: 164, proteinG: 8.9, carbsG: 27.4, fatG: 2.6 }, allergens: [], note: 'Approximate fixture. Not a live USDA record.' },
  { id: 'paneer', name: 'Paneer', source: 'fixture-approximate', per100g: { kcal: 265, proteinG: 18.3, carbsG: 1.2, fatG: 20.8 }, allergens: ['dairy'], note: 'Approximate fixture. Homemade paneer varies with milk fat.' },
  { id: 'cucumber', name: 'Cucumber', source: 'fixture-approximate', per100g: { kcal: 15, proteinG: 0.7, carbsG: 3.6, fatG: 0.1 }, allergens: [], note: 'Approximate fixture. Not a live USDA record.' },
  { id: 'tomato', name: 'Tomato', source: 'fixture-approximate', per100g: { kcal: 18, proteinG: 0.9, carbsG: 3.9, fatG: 0.2 }, allergens: [], note: 'Approximate fixture. Not a live USDA record.' },
  { id: 'lentil-soup', name: 'Cooked lentil soup (no cream)', source: 'fixture-approximate', per100g: { kcal: 90, proteinG: 6.5, carbsG: 14, fatG: 1.2 }, allergens: [], note: 'Approximate fixture. Oil and cream not included.' },
];

export function foodById(id: string): Food | undefined {
  return FOODS.find((food) => food.id === id);
}

export function searchFoods(query: string): Food[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return FOODS;
  return FOODS.filter((food) => food.name.toLowerCase().includes(needle) || food.id.includes(needle));
}

export const RECIPES: Recipe[] = [
  {
    id: 'oats-bowl',
    name: 'Oats, berries and yogurt',
    summary: 'A simple bowl. Yogurt amount is the main protein lever.',
    servings: 1,
    mealTypes: ['Breakfast'],
    tags: ['high-protein', 'vegetarian'],
    items: [
      { foodId: 'oats', grams: 60 },
      { foodId: 'yogurt', grams: 150 },
      { foodId: 'blueberries', grams: 80 },
    ],
    steps: ['Cook oats with water.', 'Stir in yogurt off the heat.', 'Add berries.'],
  },
  {
    id: 'egg-roti-breakfast',
    name: 'Egg and roti plate',
    summary: 'Two eggs with one roti — common desi breakfast structure.',
    servings: 1,
    mealTypes: ['Breakfast'],
    tags: ['desi', 'high-protein'],
    items: [
      { foodId: 'egg', grams: 100 },
      { foodId: 'roti', grams: 70 },
      { foodId: 'tomato', grams: 80 },
    ],
    steps: ['Cook eggs as preferred.', 'Warm roti.', 'Serve with tomato on the side.'],
  },
  {
    id: 'yogurt-fruit',
    name: 'Yogurt and banana',
    summary: 'Fast protein snack or light breakfast.',
    servings: 1,
    mealTypes: ['Breakfast', 'Snack'],
    tags: ['high-protein', 'vegetarian', 'carb-aware'],
    items: [
      { foodId: 'yogurt', grams: 200 },
      { foodId: 'banana', grams: 100 },
    ],
    steps: ['Portion yogurt.', 'Slice banana on top.'],
  },
  {
    id: 'chicken-bowl',
    name: 'Chicken and rice',
    summary: 'Cooked weights, not raw weights.',
    servings: 1,
    mealTypes: ['Lunch', 'Dinner'],
    tags: ['high-protein', 'training-day'],
    items: [
      { foodId: 'chicken-breast', grams: 150 },
      { foodId: 'rice', grams: 180 },
      { foodId: 'spinach', grams: 40 },
    ],
    steps: ['Cook the chicken through.', 'Serve with rice and spinach.', 'Add oil separately if you use it.'],
  },
  {
    id: 'salmon-plate',
    name: 'Salmon and greens',
    summary: 'Fish is an allergen. Weigh the cooked portion.',
    servings: 1,
    mealTypes: ['Lunch', 'Dinner'],
    tags: ['high-protein', 'training-day'],
    items: [
      { foodId: 'salmon', grams: 140 },
      { foodId: 'spinach', grams: 80 },
      { foodId: 'rice', grams: 150 },
    ],
    steps: ['Cook salmon until it flakes.', 'Serve with rice and greens.'],
  },
  {
    id: 'dal-roti',
    name: 'Dal and roti',
    summary: 'Dal without tadka. Add oil as its own item if you use it.',
    servings: 1,
    mealTypes: ['Lunch', 'Dinner'],
    tags: ['desi', 'vegetarian', 'plate-balance'],
    items: [
      { foodId: 'dal', grams: 250 },
      { foodId: 'roti', grams: 80 },
    ],
    steps: ['Heat cooked dal.', 'Serve with roti.', 'Log ghee or oil separately.'],
  },
  {
    id: 'chickpea-salad',
    name: 'Chickpea salad bowl',
    summary: 'Plant protein with cucumber and tomato. Oil logged separately if used.',
    servings: 1,
    mealTypes: ['Lunch', 'Dinner'],
    tags: ['vegetarian', 'carb-aware', 'plate-balance'],
    items: [
      { foodId: 'chickpeas', grams: 200 },
      { foodId: 'cucumber', grams: 120 },
      { foodId: 'tomato', grams: 100 },
      { foodId: 'spinach', grams: 40 },
    ],
    steps: ['Rinse chickpeas.', 'Chop cucumber and tomato.', 'Toss with spinach.'],
  },
  {
    id: 'paneer-veg',
    name: 'Paneer and veg plate',
    summary: 'Paneer with spinach. Dairy allergen.',
    servings: 1,
    mealTypes: ['Lunch', 'Dinner'],
    tags: ['desi', 'high-protein', 'vegetarian'],
    items: [
      { foodId: 'paneer', grams: 120 },
      { foodId: 'spinach', grams: 100 },
      { foodId: 'roti', grams: 60 },
    ],
    steps: ['Pan-cook paneer lightly.', 'Wilt spinach.', 'Serve with roti.'],
  },
  {
    id: 'lentil-bowl',
    name: 'Lentil soup bowl',
    summary: 'Simple lentil soup with cucumber on the side.',
    servings: 1,
    mealTypes: ['Lunch', 'Dinner'],
    tags: ['vegetarian', 'carb-aware', 'desi'],
    items: [
      { foodId: 'lentil-soup', grams: 350 },
      { foodId: 'cucumber', grams: 100 },
      { foodId: 'roti', grams: 40 },
    ],
    steps: ['Heat lentil soup.', 'Serve with cucumber and a small roti.'],
  },
  {
    id: 'egg-rice-plate',
    name: 'Egg and rice plate',
    summary: 'Training-day friendly carbs with eggs for protein.',
    servings: 1,
    mealTypes: ['Lunch', 'Dinner'],
    tags: ['high-protein', 'training-day'],
    items: [
      { foodId: 'egg', grams: 100 },
      { foodId: 'rice', grams: 200 },
      { foodId: 'spinach', grams: 60 },
    ],
    steps: ['Cook eggs.', 'Serve over rice with spinach.'],
  },
  {
    id: 'chicken-roti',
    name: 'Chicken and roti',
    summary: 'Desi plate: chicken with one roti and salad veg.',
    servings: 1,
    mealTypes: ['Lunch', 'Dinner'],
    tags: ['desi', 'high-protein', 'plate-balance'],
    items: [
      { foodId: 'chicken-breast', grams: 160 },
      { foodId: 'roti', grams: 80 },
      { foodId: 'cucumber', grams: 100 },
      { foodId: 'tomato', grams: 80 },
    ],
    steps: ['Cook chicken through.', 'Warm roti.', 'Serve with cucumber and tomato.'],
  },
  {
    id: 'banana-oats-snack',
    name: 'Banana oats snack',
    summary: 'Light snack between meals.',
    servings: 1,
    mealTypes: ['Snack'],
    tags: ['vegetarian'],
    items: [
      { foodId: 'oats', grams: 30 },
      { foodId: 'banana', grams: 90 },
      { foodId: 'yogurt', grams: 80 },
    ],
    steps: ['Mix oats with yogurt.', 'Add sliced banana.'],
  },
  {
    id: 'boiled-egg-snack',
    name: 'Boiled egg snack',
    summary: 'Protein bridge when the day is light.',
    servings: 1,
    mealTypes: ['Snack'],
    tags: ['high-protein', 'carb-aware'],
    items: [{ foodId: 'egg', grams: 100 }],
    steps: ['Boil or cook eggs.', 'Season lightly.'],
  },
];

export function recipeAllergens(recipe: Recipe, foods: Food[] = FOODS): string[] {
  const found = new Set<string>();
  for (const item of recipe.items) {
    const food = foods.find((entry) => entry.id === item.foodId);
    food?.allergens.forEach((allergen) => found.add(allergen));
  }
  return [...found];
}

export function recipesAllowed(allergens: string[], recipes: Recipe[] = RECIPES): Recipe[] {
  const blocked = new Set(allergens.map((item) => item.toLowerCase()));
  return recipes.filter((recipe) => recipeAllergens(recipe).every((allergen) => !blocked.has(allergen)));
}

export function scaleRecipe(recipe: Recipe, servings: number, foods: Food[] = FOODS): { items: { food: Food; grams: number; nutrients: Nutrients }[]; nutrients: Nutrients } {
  if (!Number.isFinite(servings) || servings <= 0 || servings > 20) {
    throw new Error('Servings must be between 0 and 20.');
  }
  const factor = servings / recipe.servings;
  const items = recipe.items.map((item) => {
    const food = foods.find((entry) => entry.id === item.foodId);
    if (!food) throw new Error(`Missing food ${item.foodId}.`);
    const grams = roundTo(item.grams * factor, 0);
    return { food, grams, nutrients: nutrientsForGrams(food.per100g, grams) };
  });
  return { items, nutrients: sumNutrients(items.map((item) => item.nutrients)) };
}

export function consolidateGroceries(entries: { recipe: Recipe; servings: number }[], foods: Food[] = FOODS): { foodId: string; name: string; grams: number; allergens: string[] }[] {
  const totals = new Map<string, number>();
  for (const entry of entries) {
    const scaled = scaleRecipe(entry.recipe, entry.servings, foods);
    for (const item of scaled.items) {
      totals.set(item.food.id, (totals.get(item.food.id) ?? 0) + item.grams);
    }
  }
  return [...totals.entries()].map(([foodId, grams]) => {
    const food = foods.find((entry) => entry.id === foodId);
    if (!food) throw new Error(`Missing food ${foodId}.`);
    return { foodId, name: food.name, grams, allergens: food.allergens };
  });
}

export type EnergyInput = {
  sex: 'female' | 'male';
  ageYears: number;
  heightCm: number;
  weightKg: number;
  activityFactor: number;
  goal: 'strength' | 'fitness' | 'composition' | 'consistency';
  /** Optional destination weight from onboarding — shapes deficit / surplus size. */
  targetWeightKg?: number | null;
  /** Confirmed goal length in weeks. Null or omitted means the goal stays ongoing. */
  timelineWeeks?: number | null;
  pregnant?: boolean;
  breastfeeding?: boolean;
  eatingDisorderRisk?: boolean;
  needsClinicalCare?: boolean;
};

export type EnergyEstimate =
  | { status: 'estimate'; bmr: number; tdee: number; suggestedKcal: number | null; proteinG: number | null; note: string }
  | { status: 'unavailable'; reason: string };

/** Steady pace used only as a suggestion. The person still confirms the timeline. */
export function suggestedGoalWeeks(weightKg?: number | null, targetWeightKg?: number | null): number | null {
  if (!weightKg || !targetWeightKg) return null;
  const delta = Math.abs(targetWeightKg - weightKg);
  if (delta < 0.5) return null;
  const perWeek = targetWeightKg < weightKg ? 0.5 : 0.25;
  return Math.min(52, Math.max(4, Math.ceil(delta / perWeek)));
}

export function estimateAdultEnergy(input: EnergyInput): EnergyEstimate {
  if (input.ageYears < 18) return { status: 'unavailable', reason: 'Energy targets are not calculated for anyone under 18.' };
  if (input.pregnant || input.breastfeeding || input.eatingDisorderRisk || input.needsClinicalCare) {
    return { status: 'unavailable', reason: 'This estimate does not apply. A qualified clinician should set targets for pregnancy, breastfeeding, eating-disorder risk, or a medical condition.' };
  }
  if (input.heightCm < 120 || input.heightCm > 230 || input.weightKg < 35 || input.weightKg > 250) {
    return { status: 'unavailable', reason: 'Height or weight is outside the range this estimate supports.' };
  }
  if (input.activityFactor < 1.2 || input.activityFactor > 1.9) {
    return { status: 'unavailable', reason: 'Activity factor is outside the supported range.' };
  }
  const sexConstant = input.sex === 'male' ? 5 : -161;
  const bmr = roundTo(10 * input.weightKg + 6.25 * input.heightCm - 5 * input.ageYears + sexConstant, 0);
  const tdee = roundTo(bmr * input.activityFactor, 0);
  let suggestedKcal: number | null = tdee;
  let note = 'Mifflin-St Jeor estimate for a consenting adult. It is not a prescription.';
  const target = input.targetWeightKg;
  const hasTarget = typeof target === 'number' && Number.isFinite(target) && Math.abs(target - input.weightKg) >= 0.5;
  const deltaKg = hasTarget ? roundTo(target! - input.weightKg, 1) : 0;

  if (input.goal === 'consistency') {
    suggestedKcal = null;
    note = 'No calorie target. You can log food without a number to hit.';
  } else if (hasTarget && deltaKg < 0) {
    const floor = roundTo(bmr * 1.2, 0);
    const weeks = input.timelineWeeks && input.timelineWeeks > 0 ? input.timelineWeeks : null;
    if (weeks) {
      const askedPerWeek = Math.abs(deltaKg) / weeks;
      const capPerWeek = Math.min(0.75, input.weightKg * 0.01);
      const pace = Math.min(askedPerWeek, capPerWeek);
      const dailyShift = (pace * 7700) / 7;
      suggestedKcal = Math.max(roundTo(tdee - dailyShift, 0), floor);
      note =
        askedPerWeek > capPerWeek + 0.01
          ? `Aiming for ${target} kg from ${input.weightKg} kg over ${weeks} weeks. Fuel stays at a safer pace, kept above 1.2× estimated BMR. Not medical advice.`
          : `Aiming for ${target} kg from ${input.weightKg} kg over ${weeks} weeks. A steady deficit matched to that timeline, kept above 1.2× estimated BMR. Not medical advice.`;
    } else {
      // Ongoing goal — modest deficit, larger gaps get a bit more (capped).
      const pct = Math.min(0.18, Math.max(0.08, Math.abs(deltaKg) / Math.max(input.weightKg, 1) * 0.9));
      const deficit = roundTo(tdee * (1 - pct), 0);
      suggestedKcal = Math.max(deficit, floor);
      note = `Aiming for ${target} kg from ${input.weightKg} kg (~${Math.abs(deltaKg)} kg), with no end date. A steady deficit, kept above 1.2× estimated BMR. Not medical advice.`;
    }
  } else if (hasTarget && deltaKg > 0 && (input.goal === 'strength' || input.goal === 'fitness')) {
    const weeks = input.timelineWeeks && input.timelineWeeks > 0 ? input.timelineWeeks : null;
    if (weeks) {
      const askedPerWeek = deltaKg / weeks;
      const pace = Math.min(askedPerWeek, 0.35);
      const dailyShift = (pace * 7700) / 7;
      suggestedKcal = Math.min(roundTo(tdee + dailyShift, 0), 4500);
      note = `Aiming for ${target} kg from ${input.weightKg} kg over ${weeks} weeks. A light surplus matched to that timeline. Not medical advice.`;
    } else {
      const surplus = roundTo(tdee * 1.08, 0);
      suggestedKcal = Math.min(surplus, 4500);
      note = `Aiming for ${target} kg from ${input.weightKg} kg (~+${deltaKg} kg), with no end date. A light surplus on top of maintenance. Not medical advice.`;
    }
  } else if (input.goal === 'composition') {
    const deficit = roundTo(tdee * 0.9, 0);
    const floor = roundTo(bmr * 1.2, 0);
    suggestedKcal = Math.max(deficit, floor);
    note = 'A modest 10% deficit, kept above 1.2× estimated BMR. Change it only if you want to. This is not medical advice.';
  } else if (input.goal === 'strength') {
    note = 'Maintenance estimate. This app does not add an automatic surplus.';
  }
  const proteinPerKg = input.goal === 'strength' || input.goal === 'composition' ? 1.6 : 1.2;
  const proteinG = roundTo(input.weightKg * proteinPerKg, 0);
  return { status: 'estimate', bmr, tdee, suggestedKcal, proteinG, note };
}

export function validateNutritionGoal(input: { kcal: number | null; proteinG: number }): { ok: true } | { ok: false; reason: string } {
  if (input.kcal !== null && (input.kcal < 1200 || input.kcal > 4500)) {
    return { ok: false, reason: 'Calorie targets below 1,200 or above 4,500 are not saved by this app.' };
  }
  if (input.proteinG < 0 || input.proteinG > 300) {
    return { ok: false, reason: 'Protein target must be between 0 and 300 g.' };
  }
  return { ok: true };
}
