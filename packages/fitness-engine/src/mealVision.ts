import { FOODS, foodById, type Food } from './nutrition';

export type VisionFoodGuess = {
  foodId: string;
  name: string;
  grams: number;
  confidence: 'low' | 'medium' | 'high';
  reason: string;
};

export type MealVisionResult = {
  provider: 'openai' | 'anthropic' | 'catalog-fallback';
  notice: string;
  items: VisionFoodGuess[];
};

/** Only catalog IDs are allowed — vision may not invent foods. */
export function mapLabelsToCatalog(
  guesses: { label: string; grams?: number; confidence?: VisionFoodGuess['confidence'] }[],
): VisionFoodGuess[] {
  const items: VisionFoodGuess[] = [];
  for (const guess of guesses) {
    const food = matchFood(guess.label);
    if (!food) continue;
    if (items.some((item) => item.foodId === food.id)) continue;
    items.push({
      foodId: food.id,
      name: food.name,
      grams: clampGrams(guess.grams ?? defaultGrams(food.id)),
      confidence: guess.confidence ?? 'low',
      reason: `Matched catalog food from “${guess.label}”.`,
    });
  }
  return items.slice(0, 6);
}

/**
 * When vision cannot run, never invent a random meal.
 * Sample photos keep a known chicken + rice draft for demos.
 * Camera / library return an empty draft so the user adds real foods.
 */
export function fallbackPlate(kind: 'sample' | 'camera' | 'library' = 'camera'): MealVisionResult {
  if (kind === 'sample') {
    const plate = [
      { foodId: 'chicken-breast', grams: 140 },
      { foodId: 'rice', grams: 160 },
      { foodId: 'spinach', grams: 60 },
    ];
    return {
      provider: 'catalog-fallback',
      notice: 'Sample plate draft from the catalog. Confirm or edit before logging.',
      items: plate.map((item) => {
        const food = foodById(item.foodId)!;
        return {
          foodId: food.id,
          name: food.name,
          grams: item.grams,
          confidence: 'low' as const,
          reason: 'Sample catalog draft.',
        };
      }),
    };
  }

  return {
    provider: 'catalog-fallback',
    notice:
      'We couldn’t identify this plate. Nothing was guessed — add foods from search so your diary stays accurate.',
    items: [],
  };
}

function matchFood(label: string): Food | undefined {
  const needle = label.trim().toLowerCase();
  if (!needle) return undefined;
  const direct = FOODS.find((food) => food.id === needle || food.name.toLowerCase() === needle);
  if (direct) return direct;
  const aliases: [RegExp, string][] = [
    [/chicken|breast|poulet|curry|tikka|masala|tandoori|stew/i, 'chicken-breast'],
    [/rice|biryani|pulao|pilaf|basmati|jeera/i, 'rice'],
    [/oat|porridge/i, 'oats'],
    [/yogurt|yoghurt|curd|raita/i, 'yogurt'],
    [/blueberr|berry|berries/i, 'blueberries'],
    [/salmon|fish fillet/i, 'salmon'],
    [/spinach|greens|salad leaf|cilantro garnish/i, 'spinach'],
    [/egg/i, 'egg'],
    [/banana/i, 'banana'],
    [/roti|chapati|flatbread|naan/i, 'roti'],
    [/dal|daal|lentil/i, 'dal'],
    [/olive oil|oil drizzle/i, 'olive-oil'],
    [/chickpea|chana|hummus/i, 'chickpeas'],
  ];
  for (const [pattern, id] of aliases) {
    if (pattern.test(needle)) return foodById(id);
  }
  return FOODS.find((food) => needle.includes(food.name.toLowerCase().split(',')[0] ?? ''));
}

function defaultGrams(foodId: string): number {
  const defaults: Record<string, number> = {
    oats: 50,
    yogurt: 150,
    blueberries: 80,
    'chicken-breast': 140,
    rice: 160,
    salmon: 130,
    spinach: 60,
    egg: 100,
    banana: 120,
    roti: 60,
    dal: 180,
    'olive-oil': 10,
    chickpeas: 150,
  };
  return defaults[foodId] ?? 100;
}

function clampGrams(value: number): number {
  if (!Number.isFinite(value)) return 100;
  return Math.min(600, Math.max(10, Math.round(value)));
}

/** Catalog ids the vision model is allowed to emit. */
export function catalogFoodIdList(): string[] {
  return FOODS.map((food) => food.id);
}
