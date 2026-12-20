import { describe, expect, it } from 'vitest';
import {
  decideSnapVerdict,
  estimateSugarSaltPer100g,
  kcalRangeForItems,
  refineSnap,
  sanitizeItemNutrition,
  shouldAutoLogSnap,
  snapSugarSaltNotes,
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
    expect(total.sugarG).toBeGreaterThanOrEqual(0);
    expect(total.saltG).toBeGreaterThan(0);
  });

  it('fills missing sugar and salt from the food name', () => {
    const soda = estimateSugarSaltPer100g('Cola soda', 11);
    expect(soda.sugarG).toBeGreaterThan(7);
    const chips = estimateSugarSaltPer100g('Salted potato chips', 50);
    expect(chips.saltG).toBeGreaterThan(1);
    const filled = sanitizeItemNutrition({
      name: 'Cola soda',
      grams: 330,
      per100g: { kcal: 42, proteinG: 0, carbsG: 10.6, fatG: 0 },
      confidence: 'medium',
    });
    expect(filled.per100g.sugarG).toBeGreaterThan(7);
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

  it.each([
    ['Hard-boiled eggs', 150],
    ['Boiled potatoes', 180],
    ['Butter chicken', 250],
    ['Boiled rice', 200],
    ['Vanilla ice cream', 120],
    ['Toast with butter', 80],
    ['Coconut water', 250],
    ['Steamed broccoli', 120],
  ])('keeps a normal portion of %s', (name, grams) => {
    const item = { name, grams, per100g: { kcal: 150, proteinG: 5, carbsG: 10, fatG: 8 }, confidence: 'medium' as const };
    expect(stabilizePortionGrams(item)).toEqual({ grams, forcedLowConfidence: false });
  });

  it('does not call a veggie burger non-vegan', () => {
    const items = [{ name: 'Veggie burger', grams: 150, per100g: { kcal: 180, proteinG: 8, carbsG: 20, fatG: 7 }, confidence: 'high' as const }];
    const verdict = decideSnapVerdict({ kind: 'meal', title: 'Veggie burger', confidence: 'high', items, profile: { dietPattern: 'vegan' } });
    expect(verdict.headline).not.toMatch(/diet pattern/);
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

  it('warns when sugar is high for a diabetes profile', () => {
    const dessert = [
      {
        name: 'Chocolate cake',
        grams: 120,
        per100g: { kcal: 370, proteinG: 5, carbsG: 50, fatG: 16, sugarG: 32, saltG: 0.4 },
        confidence: 'high' as const,
      },
    ];
    const verdict = decideSnapVerdict({
      kind: 'meal',
      title: 'Chocolate cake',
      confidence: 'high',
      items: dessert,
      profile: { conditions: ['type2_diabetes'] },
    });
    expect(verdict.rating).toBe('caution');
    expect(verdict.reasons.some((r) => /sugar is high/i.test(r) && /diabetes/i.test(r))).toBe(true);
  });

  it('warns when salt is high for a blood pressure profile', () => {
    const salty = [
      {
        name: 'Instant noodles',
        grams: 180,
        per100g: { kcal: 190, proteinG: 5, carbsG: 27, fatG: 7, sugarG: 2, saltG: 1.6 },
        confidence: 'high' as const,
      },
    ];
    const verdict = decideSnapVerdict({
      kind: 'meal',
      title: 'Instant noodles',
      confidence: 'high',
      items: salty,
      profile: { conditions: ['hypertension'] },
    });
    expect(verdict.rating).toBe('caution');
    expect(verdict.reasons.some((r) => /salt is high/i.test(r) && /blood pressure/i.test(r))).toBe(true);
  });

  it('treats low sugar and low salt as a good thing', () => {
    const notes = snapSugarSaltNotes({ sugarG: 2, saltG: 0.3 }, ['type2_diabetes', 'hypertension']);
    expect(notes.some((n) => n.nutrient === 'sugar' && n.tone === 'good')).toBe(true);
    expect(notes.some((n) => n.nutrient === 'salt' && n.tone === 'good')).toBe(true);
    const out = refineSnap({
      kind: 'meal',
      title: 'Chicken and rice',
      confidence: 'high',
      items: [
        {
          name: 'Chicken breast, cooked',
          grams: 140,
          per100g: { kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, sugarG: 0, saltG: 0.18 },
          confidence: 'high',
        },
        {
          name: 'Cooked white rice',
          grams: 160,
          per100g: { kcal: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3, sugarG: 0.1, saltG: 0.05 },
          confidence: 'high',
        },
      ],
    });
    expect(out.items[0]?.per100g.sugarG).toBe(0);
    expect(out.coachRemark.toLowerCase()).toMatch(/sugar is low/);
    expect(out.coachRemark.toLowerCase()).toMatch(/salt is low/);
  });
});
