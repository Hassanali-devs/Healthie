import { describe, expect, it } from 'vitest';
import { mapFdcFoodToFlex, nutrientsFromFdc, usdaApiKey } from './usdaFdc.js';

describe('usdaFdc mapping', () => {
  it('maps FDC search nutrients into flex Food shape', () => {
    const food = mapFdcFoodToFlex({
      fdcId: 171705,
      description: 'Chicken, broilers or fryers, breast, meat only, cooked, roasted',
      foodNutrients: [
        { nutrientId: 1008, value: 165 },
        { nutrientId: 1003, value: 31 },
        { nutrientId: 1005, value: 0 },
        { nutrientId: 1004, value: 3.6 },
      ],
    });
    expect(food).toMatchObject({
      id: 'usda-fdc-171705',
      source: 'usda-fdc',
      per100g: { kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6 },
    });
    expect(food?.note.toLowerCase()).toContain('usda');
  });

  it('reads detail-shaped nutrient rows', () => {
    const nuts = nutrientsFromFdc({
      fdcId: 1,
      foodNutrients: [
        { nutrient: { id: 1008, name: 'Energy' }, amount: 89 },
        { nutrient: { id: 1003, name: 'Protein' }, amount: 1.1 },
        { nutrient: { id: 1005, name: 'Carbohydrate, by difference' }, amount: 22.8 },
        { nutrient: { id: 1004, name: 'Total lipid (fat)' }, amount: 0.3 },
      ],
    });
    expect(nuts).toEqual({ kcal: 89, proteinG: 1.1, carbsG: 22.8, fatG: 0.3 });
  });

  it('reports no key when USDA_FDC_API_KEY is unset', () => {
    const prev = process.env.USDA_FDC_API_KEY;
    delete process.env.USDA_FDC_API_KEY;
    expect(usdaApiKey()).toBeNull();
    if (prev != null) process.env.USDA_FDC_API_KEY = prev;
  });
});
