import type { Food, Nutrients } from '@flex/fitness-engine';

const FDC_BASE = 'https://api.nal.usda.gov/fdc/v1';

type FdcSearchFood = {
  fdcId?: number;
  description?: string;
  brandName?: string;
  dataType?: string;
  foodNutrients?: { nutrientId?: number; nutrientNumber?: string; value?: number; unitName?: string }[];
};

type FdcFoodDetail = FdcSearchFood & {
  foodNutrients?: {
    nutrient?: { id?: number; number?: string; name?: string; unitName?: string };
    amount?: number;
  }[];
};

const USDA_NOTICE =
  'Nutrient values from USDA FoodData Central. Verify labels for allergens; FLEX does not guarantee completeness.';

function num(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Map FDC nutrient rows (search or detail shape) into per-100 g macros. */
export function nutrientsFromFdc(food: FdcSearchFood | FdcFoodDetail): Nutrients {
  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;

  const rows = food.foodNutrients ?? [];
  for (const row of rows) {
    const detail = row as FdcFoodDetail['foodNutrients'] extends (infer U)[] | undefined ? U : never;
    const amount = num('amount' in row ? (row as { amount?: number }).amount : row.value);
    const id =
      num(detail?.nutrient?.id) ||
      num(row.nutrientId) ||
      num(detail?.nutrient?.number) ||
      num(row.nutrientNumber);
    const name = (detail?.nutrient?.name ?? '').toLowerCase();

    // Energy: 1008 / nutrientNumber 208
    if (id === 1008 || id === 208 || name.includes('energy')) kcal = amount;
    // Protein: 1003 / 203
    else if (id === 1003 || id === 203 || name === 'protein') proteinG = amount;
    // Carbs: 1005 / 205
    else if (id === 1005 || id === 205 || name.includes('carbohydrate')) carbsG = amount;
    // Fat: 1004 / 204
    else if (id === 1004 || id === 204 || name.includes('total lipid') || name === 'fat') fatG = amount;
  }

  return { kcal, proteinG, carbsG, fatG };
}

export function mapFdcFoodToFlex(food: FdcSearchFood | FdcFoodDetail): Food | null {
  const fdcId = food.fdcId;
  if (!fdcId) return null;
  const description = (food.description ?? '').trim();
  if (!description) return null;
  const brand = (food.brandName ?? '').trim();
  const name = brand ? `${description} (${brand})` : description;
  return {
    id: `usda-fdc-${fdcId}`,
    name,
    source: 'usda-fdc',
    per100g: nutrientsFromFdc(food),
    allergens: [],
    note: USDA_NOTICE,
  };
}

export async function searchUsdaFdc(query: string, apiKey: string, limit = 20): Promise<Food[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `${FDC_BASE}/foods/search?api_key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: q,
      pageSize: Math.min(50, Math.max(1, limit)),
      dataType: ['Foundation', 'SR Legacy', 'Survey (FNDDS)', 'Branded'],
    }),
  });
  if (!response.ok) {
    throw new Error(`USDA FDC search failed (${response.status})`);
  }
  const body = (await response.json()) as { foods?: FdcSearchFood[] };
  const mapped: Food[] = [];
  for (const entry of body.foods ?? []) {
    const food = mapFdcFoodToFlex(entry);
    if (food) mapped.push(food);
  }
  return mapped;
}

export function usdaApiKey(): string | null {
  const key = (process.env.USDA_FDC_API_KEY ?? '').trim();
  return key || null;
}
