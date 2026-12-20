import {
  FOODS,
  RECIPES,
  recipeAllergens,
  recipesAllowed,
  scaleRecipe,
  sumNutrients,
  type MealType,
  type Nutrients,
  type Recipe,
} from './nutrition';
import type { Goal } from './training';
import type { WeeklyPlan } from './training';
import { roundTo, weekdayOf } from './units';

/** Training days aim a little above the daily target. */
const TRAINING_DAY_FUEL = 1.06;

export type DietMealSlot = {
  mealType: MealType;
  recipeId: string;
  servings: number;
  notes?: string;
};

export type DietDay = {
  weekday: number;
  kind: 'training' | 'rest';
  slots: DietMealSlot[];
  nutrients: Nutrients;
};

export type WeeklyDietPlan = {
  version: 1;
  weekKey: string;
  days: DietDay[];
  targetsSnapshot: {
    kcal: number | null;
    proteinG: number | null;
    hideCalories: boolean;
  };
  constraints: {
    allergens: string[];
    dietPattern?: string;
    journeyId?: string | null;
    fuelFocus?: string | null;
  };
  rationale: string;
};

export type DietPlanInput = {
  allergens: string[];
  dietPattern?: string;
  goal: Goal;
  conditionIds?: string[];
  targetKcal: number | null;
  proteinG: number | null;
  hideCalories?: boolean;
  trainingPlan?: WeeklyPlan | null;
  journeyId?: string | null;
  fuelFocus?: string | null;
  mealsPerDay?: 3 | 4;
  weekKey?: string;
};

const WEEKDAY_LABELS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const DEFAULT_SLOTS: MealType[] = ['Breakfast', 'Lunch', 'Dinner'];
const WITH_SNACK: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

function weekKeyNow(): string {
  const now = new Date();
  const day = now.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return `${fmt(monday)}_${fmt(sunday)}`;
}

function trainingKindForDay(plan: WeeklyPlan | null | undefined, weekday: number): 'training' | 'rest' {
  const day = plan?.days.find((entry) => entry.weekday === weekday);
  return day?.kind === 'training' ? 'training' : 'rest';
}

function preferTags(fuelFocus?: string | null, conditionIds?: string[]): string[] {
  const tags: string[] = [];
  const focus = (fuelFocus ?? '').toLowerCase();
  if (focus.includes('carb') || focus.includes('sugar') || focus.includes('glucose') || focus.includes('fiber')) {
    tags.push('carb-aware');
  }
  if (
    focus.includes('desi') ||
    focus.includes('plate') ||
    focus.includes('roti') ||
    focus.includes('rice') ||
    focus.includes('biryani')
  ) {
    tags.push('desi', 'plate-balance');
  }
  if (focus.includes('protein')) tags.push('high-protein');
  if (focus.includes('training day') || focus.includes('fuel training')) tags.push('training-day');
  const conditions = new Set(conditionIds ?? []);
  if (conditions.has('type2_diabetes') || conditions.has('prediabetes')) tags.push('carb-aware');
  if (conditions.has('obesity') || conditions.has('pcos')) tags.push('high-protein', 'plate-balance');
  return [...new Set(tags)];
}

function scoreRecipe(recipe: Recipe, mealType: MealType, prefer: string[], trainingDay: boolean): number {
  let score = 0;
  if (recipe.mealTypes?.includes(mealType)) score += 5;
  for (const tag of recipe.tags ?? []) {
    if (prefer.includes(tag)) score += 3;
  }
  if (trainingDay && recipe.tags?.includes('training-day')) score += 2;
  if (!trainingDay && recipe.tags?.includes('carb-aware')) score += 1;
  return score;
}

function pickRecipe(
  pool: Recipe[],
  mealType: MealType,
  prefer: string[],
  trainingDay: boolean,
  used: Set<string>,
  offset: number,
): Recipe | null {
  const ranked = [...pool]
    .map((recipe, index) => ({
      recipe,
      score: scoreRecipe(recipe, mealType, prefer, trainingDay) - (used.has(recipe.id) ? 4 : 0),
      index,
    }))
    .sort((a, b) => b.score - a.score || ((a.index + offset) % pool.length) - ((b.index + offset) % pool.length));
  return ranked[0]?.recipe ?? null;
}

function dayKcalTarget(baseKcal: number | null, trainingDay: boolean): number | null {
  if (baseKcal == null || baseKcal <= 0) return null;
  // Training days: slight bump within bounds; rest days sit at plan target.
  const adjusted = trainingDay ? roundTo(baseKcal * TRAINING_DAY_FUEL, 0) : baseKcal;
  return Math.min(4500, Math.max(1200, adjusted));
}

function scaleToDayTarget(
  slots: { recipe: Recipe; mealType: MealType; servings: number }[],
  dayTarget: number | null,
  proteinTarget: number | null,
): DietMealSlot[] {
  if (!slots.length) return [];
  const current = sumNutrients(
    slots.map((slot) => scaleRecipe(slot.recipe, slot.servings).nutrients),
  );
  let factor = 1;
  if (dayTarget != null && current.kcal > 0) {
    factor = dayTarget / current.kcal;
    factor = Math.min(1.35, Math.max(0.75, factor));
  }
  if (proteinTarget != null && current.proteinG > 0 && dayTarget == null) {
    const proteinFactor = proteinTarget / current.proteinG;
    factor = Math.min(1.35, Math.max(0.75, proteinFactor));
  }
  return slots.map((slot) => ({
    mealType: slot.mealType,
    recipeId: slot.recipe.id,
    servings: roundTo(Math.min(2.5, Math.max(0.5, slot.servings * factor)), 2),
    notes: undefined,
  }));
}

function dayNutrients(slots: DietMealSlot[]): Nutrients {
  return sumNutrients(
    slots.map((slot) => {
      const recipe = RECIPES.find((entry) => entry.id === slot.recipeId);
      if (!recipe) return { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
      return scaleRecipe(recipe, slot.servings).nutrients;
    }),
  );
}

/** Build a weekly diet plan from targets, allergens, journey focus, and training week. */
export function buildWeeklyDietPlan(input: DietPlanInput): WeeklyDietPlan {
  const allergens = input.allergens ?? [];
  const allowed = recipesAllowed(allergens);
  if (!allowed.length) {
    return {
      version: 1,
      weekKey: input.weekKey ?? weekKeyNow(),
      days: WEEKDAY_LABELS.map((_, weekday) => ({
        weekday,
        kind: trainingKindForDay(input.trainingPlan, weekday),
        slots: [],
        nutrients: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
      })),
      targetsSnapshot: {
        kcal: input.targetKcal,
        proteinG: input.proteinG,
        hideCalories: !!input.hideCalories,
      },
      constraints: {
        allergens,
        dietPattern: input.dietPattern,
        journeyId: input.journeyId ?? null,
        fuelFocus: input.fuelFocus ?? null,
      },
      rationale: 'No recipes remain after allergen filters. Add custom foods or loosen filters, then regenerate.',
    };
  }

  const prefer = preferTags(input.fuelFocus, input.conditionIds);
  const mealTypes = input.mealsPerDay === 4 ? WITH_SNACK : DEFAULT_SLOTS;
  const used = new Set<string>();
  const days: DietDay[] = [];

  for (let weekday = 0; weekday < 7; weekday += 1) {
    const kind = trainingKindForDay(input.trainingPlan, weekday);
    const trainingDay = kind === 'training';
    const dayTarget = dayKcalTarget(input.targetKcal, trainingDay);
    const proteinShare =
      input.proteinG != null && input.proteinG > 0
        ? roundTo(input.proteinG * (trainingDay ? 1.05 : 1), 0)
        : null;

    const draft: { recipe: Recipe; mealType: MealType; servings: number }[] = [];
    mealTypes.forEach((mealType, slotIndex) => {
      const recipe = pickRecipe(allowed, mealType, prefer, trainingDay, used, weekday * 3 + slotIndex);
      if (!recipe) return;
      used.add(recipe.id);
      if (used.size > Math.max(6, allowed.length - 1)) used.clear();
      draft.push({ recipe, mealType, servings: 1 });
    });

    const slots = scaleToDayTarget(draft, dayTarget, proteinShare);
    days.push({
      weekday,
      kind,
      slots,
      nutrients: dayNutrients(slots),
    });
  }

  const rationaleParts = [
    'Weekly diet plan from your targets, allergens, and training week.',
    input.fuelFocus ? `Food focus in your program: ${input.fuelFocus}.` : null,
    input.hideCalories || input.goal === 'consistency'
      ? 'Habit structure without calorie pressure.'
      : input.targetKcal
        ? `Days aim near ${input.targetKcal} kcal (training days slightly higher).`
        : null,
  ].filter(Boolean);

  return {
    version: 1,
    weekKey: input.weekKey ?? weekKeyNow(),
    days,
    targetsSnapshot: {
      kcal: input.targetKcal,
      proteinG: input.proteinG,
      hideCalories: !!input.hideCalories,
    },
    constraints: {
      allergens,
      dietPattern: input.dietPattern,
      journeyId: input.journeyId ?? null,
      fuelFocus: input.fuelFocus ?? null,
    },
    rationale: rationaleParts.join(' '),
  };
}

export function dietDayForWeekday(plan: WeeklyDietPlan, weekday: number): DietDay | null {
  return plan.days.find((day) => day.weekday === weekday) ?? null;
}

/**
 * The meals for one date. When training moved onto or off this day, the same meals grow or shrink with it.
 * `servingsFactor` is what the weekly servings were multiplied by.
 */
export function dietDayOn(plan: WeeklyDietPlan, date: string, kind: DietDay['kind'] | undefined): (DietDay & { servingsFactor: number }) | null {
  const day = dietDayForWeekday(plan, weekdayOf(date));
  if (!day) return null;
  if (!kind || kind === day.kind || !plan.targetsSnapshot.kcal) return { ...day, kind: kind ?? day.kind, servingsFactor: 1 };
  const servingsFactor = kind === 'training' ? TRAINING_DAY_FUEL : 1 / TRAINING_DAY_FUEL;
  const slots = day.slots.map((slot) => ({ ...slot, servings: roundTo(slot.servings * servingsFactor, 2) }));
  return { ...day, kind, slots, nutrients: dayNutrients(slots), servingsFactor };
}

export function suggestDietSwaps(
  plan: WeeklyDietPlan,
  weekday: number,
  mealType: MealType,
  options?: { limit?: number },
): { recipeId: string; name: string; servings: number; nutrients: Nutrients }[] {
  const day = dietDayForWeekday(plan, weekday);
  const slot = day?.slots.find((entry) => entry.mealType === mealType);
  if (!day || !slot) return [];

  const currentRecipe = RECIPES.find((recipe) => recipe.id === slot.recipeId);
  const currentNuts = currentRecipe ? scaleRecipe(currentRecipe, slot.servings).nutrients : null;
  const allowed = recipesAllowed(plan.constraints.allergens).filter((recipe) => recipe.id !== slot.recipeId);
  const bandKcal = currentNuts ? currentNuts.kcal * 0.25 : 150;
  const bandProtein = currentNuts ? Math.max(8, currentNuts.proteinG * 0.35) : 12;

  const candidates = allowed
    .filter((recipe) => !recipe.mealTypes || recipe.mealTypes.includes(mealType))
    .map((recipe) => {
      const scaled = scaleRecipe(recipe, slot.servings);
      return { recipe, scaled };
    })
    .filter(({ scaled }) => {
      if (!currentNuts) return true;
      return (
        Math.abs(scaled.nutrients.kcal - currentNuts.kcal) <= bandKcal &&
        Math.abs(scaled.nutrients.proteinG - currentNuts.proteinG) <= bandProtein
      );
    })
    .slice(0, options?.limit ?? 6);

  return candidates.map(({ recipe, scaled }) => ({
    recipeId: recipe.id,
    name: recipe.name,
    servings: slot.servings,
    nutrients: scaled.nutrients,
  }));
}

/** Apply a single-slot swap; returns a new plan object. */
export function applyDietSlotPatch(
  plan: WeeklyDietPlan,
  patch: { weekday: number; mealType: MealType; recipeId: string; servings?: number },
): WeeklyDietPlan {
  const recipe = RECIPES.find((entry) => entry.id === patch.recipeId);
  if (!recipe) throw new Error(`Unknown recipe ${patch.recipeId}.`);
  if (recipeAllergens(recipe).some((allergen) => plan.constraints.allergens.map((a) => a.toLowerCase()).includes(allergen.toLowerCase()))) {
    throw new Error('Swap blocked by allergen constraints.');
  }

  const days = plan.days.map((day) => {
    if (day.weekday !== patch.weekday) return day;
    const slots = day.slots.map((slot) =>
      slot.mealType === patch.mealType
        ? {
            ...slot,
            recipeId: patch.recipeId,
            servings: patch.servings ?? slot.servings,
          }
        : slot,
    );
    return { ...day, slots, nutrients: dayNutrients(slots) };
  });

  return {
    ...plan,
    days,
    rationale: `${plan.rationale} Updated ${WEEKDAY_LABELS[patch.weekday] ?? 'day'} ${patch.mealType}.`.trim(),
  };
}

export function groceryEntriesFromDietPlan(plan: WeeklyDietPlan): { recipe: Recipe; servings: number }[] {
  const map = new Map<string, number>();
  for (const day of plan.days) {
    for (const slot of day.slots) {
      map.set(slot.recipeId, (map.get(slot.recipeId) ?? 0) + slot.servings);
    }
  }
  return [...map.entries()]
    .map(([recipeId, servings]) => {
      const recipe = RECIPES.find((entry) => entry.id === recipeId);
      return recipe ? { recipe, servings } : null;
    })
    .filter((entry): entry is { recipe: Recipe; servings: number } => !!entry);
}

/**
 * Planned slot match: majority of recipe ingredient foodIds (≥ ceil(n/2)),
 * or an explicit planned-slot log via matchedRecipeIds (from planned_recipe_id stamps).
 * A single shared food must not count as a full meal.
 */
export function dietSlotLogged(slot: DietMealSlot, loggedFoodIds: string[], matchedRecipeIds: string[] = []): boolean {
  if (matchedRecipeIds.includes(slot.recipeId)) return true;
  const recipe = RECIPES.find((entry) => entry.id === slot.recipeId);
  if (!recipe || recipe.items.length === 0) return false;
  const hit = recipe.items.filter((item) => loggedFoodIds.includes(item.foodId)).length;
  return hit >= Math.ceil(recipe.items.length / 2);
}

export function dietDayAdherence(input: {
  day: DietDay;
  loggedFoodIds: string[];
  matchedRecipeIds?: string[];
}): { plannedSlots: number; matchedSlots: number; ratio: number | null } {
  const plannedSlots = input.day.slots.length;
  if (!plannedSlots) return { plannedSlots: 0, matchedSlots: 0, ratio: null };
  const matchedSlots = input.day.slots.filter((slot) => dietSlotLogged(slot, input.loggedFoodIds, input.matchedRecipeIds)).length;
  return { plannedSlots, matchedSlots, ratio: matchedSlots / plannedSlots };
}

export function recipeById(id: string): Recipe | undefined {
  return RECIPES.find((recipe) => recipe.id === id);
}

export { FOODS as DIET_PLAN_FOODS };
