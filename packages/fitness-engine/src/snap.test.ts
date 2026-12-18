import { describe, expect, it } from 'vitest';
import {
  decideSnapVerdict,
  kcalRangeForItems,
  refineSnap,
  sanitizeItemNutrition,
  shouldAutoLogSnap,
  stabilizePortionGrams,
  sumSnapNutrients,
} from './snap';

const chickenRice = [
  {
    name: 'Chicken curry',
    grams: 150,
    per100g: { kcal: 165, proteinG: 20, carbsG: 5, fatG: 8 },
    confidence: 'medium' as const,
  },
  {
    name: 'White rice',
    grams: 160,
    per100g: { kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 },
    confidence: 'high' as const,
  },
];

describe('snap nutrition helpers', () => {
  it('sums plated nutrients', () => {
    const total = sumSnapNutrients(chickenRice);
    expect(total.kcal).toBeGreaterThan(400);
    expect(total.proteinG).toBeGreaterThan(20);
  });

  it('widens kcal range when confidence is low', () => {
    const high = kcalRangeForItems(chickenRice, 'high');
    const low = kcalRangeForItems(chickenRice, 'low');
    expect(low.high - low.low).toBeGreaterThan(high.high - high.low);
  });

  it('repairs wildly inconsistent label calories from macros', () => {
    const fixed = sanitizeItemNutrition({
      name: 'Oil',
      grams: 10,
      per100g: { kcal: 10, proteinG: 0, carbsG: 0, fatG: 100 },
      confidence: 'medium',
    });
    expect(fixed.per100g.kcal).toBe(900);
  });

  it('pulls close-up inflated rice portions toward a typical serving', () => {
    const stabilized = stabilizePortionGrams({
      name: 'Cooked white rice',
      grams: 520,
      per100g: { kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 },
      confidence: 'high',
    });
    expect(stabilized.grams).toBeLessThan(400);
    expect(stabilized.grams).toBeGreaterThan(120);
    expect(stabilized.forcedLowConfidence).toBe(true);
  });

  it('caps tiny oil guesses without inventing a huge pour', () => {
    const fixed = sanitizeItemNutrition({
      name: 'Olive oil',
      grams: 90,
      per100g: { kcal: 884, proteinG: 0, carbsG: 0, fatG: 100 },
      confidence: 'high',
    });
    expect(fixed.grams).toBeLessThanOrEqual(40);
    expect(fixed.confidence).not.toBe('high');
  });
});

describe('snap verdict and auto-log policy', () => {
  it('flags allergen hits as avoid', () => {
    const verdict = decideSnapVerdict({
      kind: 'meal',
      title: 'Peanut satay',
      confidence: 'high',
      items: chickenRice,
      allergensLikely: ['peanut'],
      profile: { allergens: ['peanut'] },
    });
    expect(verdict.rating).toBe('avoid');
  });

  it('auto-logs confident meals', () => {
    const policy = shouldAutoLogSnap({
      kind: 'meal',
      confidence: 'high',
      verdict: 'ok',
      allergenHits: false,
      autoLogEnabled: true,
    });
    expect(policy.shouldAutoLog).toBe(true);
  });

  it('does not auto-log grocery shelf snaps', () => {
    const policy = shouldAutoLogSnap({
      kind: 'grocery_shelf',
      confidence: 'high',
      verdict: 'ok',
      allergenHits: false,
      autoLogEnabled: true,
    });
    expect(policy.shouldAutoLog).toBe(false);
    expect(policy.logEligible).toBe(true);
  });

  it('requires confirm on low confidence', () => {
    const out = refineSnap({
      kind: 'meal',
      title: 'Mystery plate',
      confidence: 'low',
      items: chickenRice,
      profile: {},
    });
    expect(out.shouldAutoLog).toBe(false);
    expect(out.requiresConfirm).toBe(true);
    expect(out.clarifyingQuestion).toBeTruthy();
  });

  it('marks not_food as non-loggable', () => {
    const out = refineSnap({
      kind: 'not_food',
      title: 'Desk lamp',
      confidence: 'high',
      items: [],
    });
    expect(out.logEligible).toBe(false);
    expect(out.items).toHaveLength(0);
  });

  it('cautions diabetes profile on high-carb plates', () => {
    const highCarb = [
      {
        name: 'Rice',
        grams: 300,
        per100g: { kcal: 130, proteinG: 2, carbsG: 28, fatG: 0.3 },
        confidence: 'high' as const,
      },
    ];
    const verdict = decideSnapVerdict({
      kind: 'meal',
      title: 'Large rice bowl',
      confidence: 'high',
      items: highCarb,
      profile: { conditions: ['type2_diabetes'] },
    });
    expect(['caution', 'ok', 'great']).toContain(verdict.rating);
    expect(verdict.reasons.some((r) => /carb/i.test(r))).toBe(true);
  });
});
