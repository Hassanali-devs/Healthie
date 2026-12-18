import type { Food } from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { searchFoodRows, type FoodRow } from './db';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8787').replace(/\/$/, '');

export type FoodSearchResult = {
  foods: FoodRow[];
  source: string;
  notice: string;
};

function asFoodRow(food: Food): FoodRow {
  return {
    id: food.id,
    name: food.name,
    source: food.source,
    per100g: food.per100g,
    allergens: food.allergens ?? [],
    note: food.note ?? '',
    userId: null,
  };
}

/** Cache remote USDA (or fixture) hits into local foods for offline diary / food detail. */
export async function cacheRemoteFoods(db: SQLite.SQLiteDatabase, foods: Food[]): Promise<void> {
  for (const food of foods) {
    await db.runAsync(
      `INSERT INTO foods (id, name, source, kcal, protein, carbs, fat, allergens_json, note, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         source = excluded.source,
         kcal = excluded.kcal,
         protein = excluded.protein,
         carbs = excluded.carbs,
         fat = excluded.fat,
         allergens_json = excluded.allergens_json,
         note = excluded.note
       WHERE foods.user_id IS NULL`,
      food.id,
      food.name,
      food.source,
      food.per100g.kcal,
      food.per100g.proteinG,
      food.per100g.carbsG,
      food.per100g.fatG,
      JSON.stringify(food.allergens ?? []),
      food.note ?? '',
    );
  }
}

/**
 * Merge API search (USDA when key set on server, else fixtures) with local custom foods.
 * Customs always win on id collision; API hits are cached into SQLite.
 */
export async function searchFoodsMerged(
  db: SQLite.SQLiteDatabase,
  userId: string,
  query: string,
): Promise<FoodSearchResult> {
  const local = await searchFoodRows(db, userId, query);
  const customs = local.filter((row) => row.userId === userId || row.source === 'custom');
  const localById = new Map(local.map((row) => [row.id, row]));

  let remote: Food[] = [];
  let source = 'local';
  let notice = 'Showing local foods.';

  const q = query.trim();
  if (q) {
    try {
      const response = await fetch(`${API_URL}/v1/foods/search?q=${encodeURIComponent(q)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        const body = (await response.json()) as {
          foods?: Food[];
          source?: string;
          notice?: string;
        };
        remote = Array.isArray(body.foods) ? body.foods : [];
        source = body.source ?? 'api';
        notice = body.notice ?? notice;
        if (remote.length) await cacheRemoteFoods(db, remote);
      }
    } catch {
      // Offline — local only.
      source = 'local-offline';
      notice = 'API unreachable. Showing local foods only.';
    }
  }

  const merged = new Map<string, FoodRow>();
  for (const food of customs) merged.set(food.id, food);
  for (const food of remote) {
    if (merged.has(food.id)) continue;
    merged.set(food.id, asFoodRow(food));
  }
  for (const food of local) {
    if (merged.has(food.id)) continue;
    merged.set(food.id, localById.get(food.id) ?? food);
  }

  return { foods: [...merged.values()], source, notice };
}
