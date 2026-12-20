import { macroEnergyKcal, type Nutrients } from './nutrition';
import { conditionCoachLines } from './health';

/** Meal-level sugar (g). A typical plate at or under this reads as low. */
export const SNAP_SUGAR_LOW_G = 5;
/** Meal-level sugar (g). At or above this is high for one sitting. */
export const SNAP_SUGAR_HIGH_G = 15;
/** Meal-level salt (g). A typical plate at or under this reads as low. */
export const SNAP_SALT_LOW_G = 0.6;
/** Meal-level salt (g). At or above this is high for one sitting. */
export const SNAP_SALT_HIGH_G = 1.5;

export type SnapNutrients = Nutrients & {
  sugarG?: number;
  saltG?: number;
};

export type SnapNutrientTotals = Nutrients & {
  sugarG: number;
  saltG: number;
};

export type SnapSugarSaltTone = 'warn' | 'good';

export type SnapSugarSaltNote = {
  nutrient: 'sugar' | 'salt';
  tone: SnapSugarSaltTone;
  message: string;
};

export type SnapKind =
  | 'meal'
  | 'drink'
  | 'packaged_product'
  | 'nutrition_label'
  | 'menu'
  | 'grocery_shelf'
  | 'not_food'
  | 'unclear';

export type SnapConfidence = 'low' | 'medium' | 'high';

export type SnapVerdictRating = 'great' | 'ok' | 'caution' | 'avoid';

export type SnapItemDraft = {
  name: string;
  grams: number;
  per100g: SnapNutrients;
  confidence: SnapConfidence;
  foodId?: string;
};

export type SnapVerdict = {
  rating: SnapVerdictRating;
  headline: string;
  reasons: string[];
};

export type SnapProfileInput = {
  conditions?: string[];
  allergens?: string[];
  dietPattern?: string;
  goalLabel?: string;
  loggedKcalToday?: number;
  targetKcal?: number | null;
  proteinGToday?: number;
  proteinTarget?: number | null;
  carbsGToday?: number;
};

export type SnapEngineInput = {
  kind: SnapKind;
  title: string;
  confidence: SnapConfidence;
  items: SnapItemDraft[];
  allergensLikely?: string[];
  profile?: SnapProfileInput;
  /** Optional model-written remark; engine may rewrite safety parts. */
  coachRemarkDraft?: string;
};

export type SnapEngineOutput = {
  kind: SnapKind;
  title: string;
  confidence: SnapConfidence;
  items: SnapItemDraft[];
  kcalRange: { low: number; high: number };
  allergensLikely: string[];
  verdict: SnapVerdict;
  coachRemark: string;
  clarifyingQuestion?: string;
  shouldAutoLog: boolean;
  requiresConfirm: boolean;
  logEligible: boolean;
};

export function nutrientsForItem(item: SnapItemDraft): SnapNutrientTotals {
  const filled = fillSnapSugarSalt(item);
  const factor = filled.grams / 100;
  return {
    kcal: Math.round(filled.per100g.kcal * factor),
    proteinG: round1(filled.per100g.proteinG * factor),
    carbsG: round1(filled.per100g.carbsG * factor),
    fatG: round1(filled.per100g.fatG * factor),
    sugarG: round1((filled.per100g.sugarG ?? 0) * factor),
    saltG: round2((filled.per100g.saltG ?? 0) * factor),
  };
}

export function sumSnapNutrients(items: SnapItemDraft[]): SnapNutrientTotals {
  return items.reduce(
    (total, item) => {
      const n = nutrientsForItem(item);
      return {
        kcal: total.kcal + n.kcal,
        proteinG: round1(total.proteinG + n.proteinG),
        carbsG: round1(total.carbsG + n.carbsG),
        fatG: round1(total.fatG + n.fatG),
        sugarG: round1(total.sugarG + n.sugarG),
        saltG: round2(total.saltG + n.saltG),
      };
    },
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, sugarG: 0, saltG: 0 },
  );
}

/** Name-based sugar/salt guess when a label or model value is missing. */
export function estimateSugarSaltPer100g(
  name: string,
  carbsG: number,
): { sugarG: number; saltG: number } {
  const n = name.toLowerCase();
  let sugarG = Math.min(Math.max(carbsG, 0) * 0.08, 4);
  let saltG = 0.25;

  if (/soda|cola|soft drink|energy drink|lemonade|sweet tea|juice|smoothie|milkshake/.test(n)) {
    sugarG = Math.max(sugarG, Math.min(Math.max(carbsG, 8), 12));
  } else if (/cake|cookie|biscuit|dessert|ice cream|chocolate|candy|donut|doughnut|pastry|syrup|jam|honey|frosting/.test(n)) {
    sugarG = Math.max(sugarG, Math.min(Math.max(carbsG, 18), 40));
  } else if (/banana|berry|berries|apple|mango|grape|orange|fruit|raisin|date/.test(n)) {
    sugarG = Math.max(sugarG, Math.min(Math.max(carbsG, 8), 16));
  } else if (/yogurt|yoghurt|ketchup|bbq|barbecue|sweet chili|teriyaki|chutney/.test(n)) {
    sugarG = Math.max(sugarG, 6);
  } else if (/rice|chicken|fish|egg|spinach|salad|cucumber|tomato|broccoli|\boil\b|ghee|butter|\bwater\b/.test(n)) {
    sugarG = Math.min(sugarG, 1);
  }

  if (/table salt|soy sauce|pickle|chips|crisp|instant noodle|ramen|sausage|bacon|\bham\b|salami|pepperoni|canned|bouillon|stock cube|seasoning/.test(n)) {
    saltG = 1.8;
  } else if (/curry|dal|daal|stew|soup|sauce|gravy|pizza|burger|fries|cheese|processed|ketchup/.test(n)) {
    saltG = 0.85;
  } else if (/\boil\b|ghee|butter|\bwater\b|plain rice|cucumber|tomato|spinach|salad|broccoli|fruit|banana|berry/.test(n)) {
    saltG = 0.05;
  } else if (/chicken|turkey|fish|salmon|egg|beef|lamb|meat|tofu|paneer/.test(n)) {
    saltG = 0.2;
  } else if (/rice|roti|bread|pasta|noodle/.test(n)) {
    saltG = 0.15;
  }

  return {
    sugarG: round1(clamp(sugarG, 0, 100)),
    saltG: round2(clamp(saltG, 0, 40)),
  };
}

export function fillSnapSugarSalt(item: SnapItemDraft): SnapItemDraft {
  const fallback = estimateSugarSaltPer100g(item.name, item.per100g.carbsG);
  const sugarG = Number.isFinite(item.per100g.sugarG) ? Number(item.per100g.sugarG) : fallback.sugarG;
  const saltG = Number.isFinite(item.per100g.saltG) ? Number(item.per100g.saltG) : fallback.saltG;
  return {
    ...item,
    per100g: {
      ...item.per100g,
      sugarG: clamp(sugarG, 0, 100),
      saltG: clamp(saltG, 0, 40),
    },
  };
}

export function snapSugarSaltNotes(
  totals: Pick<SnapNutrientTotals, 'sugarG' | 'saltG'>,
  conditions: string[] = [],
): SnapSugarSaltNote[] {
  const notes: SnapSugarSaltNote[] = [];
  const hasDiabetes = conditions.some((c) => c === 'type2_diabetes' || c === 'prediabetes');
  const hasHypertension = conditions.includes('hypertension');
  const sugar = Number.isFinite(totals.sugarG) ? totals.sugarG : 0;
  const salt = Number.isFinite(totals.saltG) ? totals.saltG : 0;
  const sugarLabel = formatSnapGrams(sugar);
  const saltLabel = formatSnapGrams(salt);

  if (sugar >= SNAP_SUGAR_HIGH_G) {
    notes.push({
      nutrient: 'sugar',
      tone: 'warn',
      message: hasDiabetes
        ? `Sugar is high (~${sugarLabel} g). Diabetes is on your profile, so this plate is worth a closer look.`
        : `Sugar is high (~${sugarLabel} g) for this plate.`,
    });
  } else if (sugar <= SNAP_SUGAR_LOW_G) {
    notes.push({
      nutrient: 'sugar',
      tone: 'good',
      message: hasDiabetes
        ? `Sugar is low (~${sugarLabel} g) — that's a good thing with diabetes on your profile.`
        : `Sugar is low (~${sugarLabel} g) — that's a good thing.`,
    });
  }

  if (salt >= SNAP_SALT_HIGH_G) {
    notes.push({
      nutrient: 'salt',
      tone: 'warn',
      message: hasHypertension
        ? `Salt is high (~${saltLabel} g). Blood pressure is on your profile, so this plate is worth a closer look.`
        : `Salt is high (~${saltLabel} g) for this plate.`,
    });
  } else if (salt <= SNAP_SALT_LOW_G) {
    notes.push({
      nutrient: 'salt',
      tone: 'good',
      message: hasHypertension
        ? `Salt is low (~${saltLabel} g) — that's a good thing with blood pressure on your profile.`
        : `Salt is low (~${saltLabel} g) — that's a good thing.`,
    });
  }

  return notes;
}

function formatSnapGrams(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** Clamp model nutrition so macros roughly match label calories. */
export function sanitizeItemNutrition(
  item: SnapItemDraft,
  options?: { userAdjusted?: boolean },
): SnapItemDraft {
  const stabilized = options?.userAdjusted
    ? { grams: clampUserGrams(item), forcedLowConfidence: false }
    : stabilizePortionGrams(item);
  const filled = fillSnapSugarSalt(item);
  const per100g = {
    kcal: clamp(filled.per100g.kcal, 0, 900),
    proteinG: clamp(filled.per100g.proteinG, 0, 100),
    carbsG: clamp(filled.per100g.carbsG, 0, 100),
    fatG: clamp(filled.per100g.fatG, 0, 100),
    sugarG: clamp(filled.per100g.sugarG ?? 0, 0, 100),
    saltG: clamp(filled.per100g.saltG ?? 0, 0, 40),
  };
  const fromMacros = macroEnergyKcal(per100g);
  if (fromMacros > 0 && Math.abs(per100g.kcal - fromMacros) > 80) {
    per100g.kcal = fromMacros;
  }
  return {
    ...item,
    name: item.name.trim().slice(0, 120) || 'Food',
    grams: stabilized.grams,
    per100g,
    confidence: downgradeConfidence(item.confidence ?? 'low', stabilized.forcedLowConfidence),
  };
}

/** Light clamp for user portion edits — does not pull toward "typical". */
function clampUserGrams(item: SnapItemDraft): number {
  const band = portionBandForName(item.name.toLowerCase());
  const step = band.step;
  const grams = Math.round(clamp(item.grams, Math.min(5, band.min), Math.max(800, band.max)) / step) * step;
  return Math.max(step, grams);
}

/**
 * Nudge wild vision grams toward typical cooked servings and round them.
 * Camera angle/zoom often inflates close-ups; category clamps keep logs usable.
 */
export function stabilizePortionGrams(item: SnapItemDraft): {
  grams: number;
  forcedLowConfidence: boolean;
} {
  const name = item.name.toLowerCase();
  const raw = Number.isFinite(item.grams) ? item.grams : 100;
  const band = portionBandForName(name);
  let grams = clamp(raw, band.min, band.max);
  let forcedLowConfidence = raw < band.min * 0.55 || raw > band.max * 1.35;

  // Soft-pull extreme values toward the typical center instead of hard-clip only.
  if (raw > band.typical * 2.2) {
    grams = Math.round((raw * 0.35 + band.typical * 0.65) / band.step) * band.step;
    grams = clamp(grams, band.min, band.max);
    forcedLowConfidence = true;
  } else if (raw < band.typical * 0.35 && raw > 0) {
    grams = Math.round((raw * 0.45 + band.typical * 0.55) / band.step) * band.step;
    grams = clamp(grams, band.min, band.max);
    forcedLowConfidence = true;
  } else {
    grams = Math.round(grams / band.step) * band.step;
    grams = clamp(grams, band.min, band.max);
  }

  if (grams < 5) grams = band.step;
  return { grams, forcedLowConfidence };
}

type PortionBand = { min: number; max: number; typical: number; step: number };

/** Whole words only: "boiled" is not oil, "veggie" is not egg, "steak" is not tea. Plurals count. */
function words(list: string): RegExp {
  return new RegExp(`\\b(${list})(s|es)?\\b`);
}

const FAT = words('oil|ghee|butter|mayo|mayonnaise|dressing|cream');
const NUTS = words('nut|peanut|walnut|hazelnut|pistachio|almond|cashew|pecan|seed|trail mix');
const BREAD = words('roti|chapati|paratha|tortilla|wrap|bread|flatbread|toast|naan|pita');
const RICE = words('rice|biryani|pilaf|pulao|quinoa|couscous');
const PASTA = words('pasta|noodle|macaroni|spaghetti');
const STEW = words('dal|daal|curry|curries|stew|soup|sambar|rasam|kadhi');
const EGG = words('egg|omelette|omelet');
const MEAT = words('chicken|turkey|beef|lamb|mutton|fish|salmon|tuna|shrimp|prawn|paneer|tofu|steak|meat|meatball|kebab');
const YOGURT = words('yogurt|yoghurt|raita|curd');
const VEG = words('salad|spinach|lettuce|cucumber|tomato|vegetable|veg|veggie|broccoli|cabbage|greens');
const DRINK = words('juice|smoothie|milk|milkshake|shake|soda|coffee|tea|chai|drink|water|latte|lassi');
const POTATO = words('fries|chip|potato');

function portionBandForName(name: string): PortionBand {
  // The food itself, without "(…)", "with butter" or "in oil".
  const food = name.replace(/\(.*?\)/g, ' ').split(/,| with | and | in | on /)[0]!.trim();
  const isFat = FAT.test(food.split(' ').pop()!) && !/\bice cream\b/.test(food);
  if (isFat && !NUTS.test(food)) return { min: 5, max: 40, typical: 10, step: 5 };
  if (NUTS.test(food)) return { min: 10, max: 80, typical: 30, step: 5 };
  if (BREAD.test(name)) return { min: 30, max: 160, typical: 50, step: 10 };
  if (RICE.test(name)) return { min: 80, max: 350, typical: 180, step: 10 };
  if (PASTA.test(name)) return { min: 100, max: 350, typical: 180, step: 10 };
  if (STEW.test(name)) return { min: 120, max: 400, typical: 240, step: 10 };
  // One egg is about 50 g, and a plate holds one to five.
  if (EGG.test(name)) return { min: 40, max: 300, typical: 100, step: 10 };
  if (MEAT.test(name)) return { min: 60, max: 280, typical: 140, step: 10 };
  if (YOGURT.test(name)) return { min: 60, max: 250, typical: 120, step: 10 };
  if (VEG.test(name)) return { min: 40, max: 250, typical: 100, step: 10 };
  if (DRINK.test(name)) return { min: 120, max: 500, typical: 250, step: 10 };
  if (POTATO.test(name)) return { min: 50, max: 250, typical: 120, step: 10 };
  return { min: 30, max: 450, typical: 150, step: 10 };
}

function downgradeConfidence(current: SnapConfidence, forceLow: boolean): SnapConfidence {
  if (!forceLow) return current;
  if (current === 'high') return 'medium';
  if (current === 'medium') return 'low';
  return 'low';
}

/** Overall plate confidence after item cleanup (extreme totals → lower trust). */
export function stabilizeSnapConfidence(
  confidence: SnapConfidence,
  items: SnapItemDraft[],
): SnapConfidence {
  if (!items.length) return confidence;
  const totals = sumSnapNutrients(items);
  const anyLow = items.some((item) => item.confidence === 'low');
  let next: SnapConfidence = confidence;
  if (anyLow && next === 'high') next = 'medium';
  // Single-person meal rarely exceeds these unless it's a feast / mis-scaled close-up.
  if (totals.kcal > 1400 && next === 'high') next = 'medium';
  if (totals.kcal > 1800) next = 'low';
  if (totals.kcal < 80 && items.length >= 2) next = downgradeConfidence(next, true);
  return next;
}

export function kcalRangeForItems(items: SnapItemDraft[], confidence: SnapConfidence): { low: number; high: number } {
  const total = sumSnapNutrients(items).kcal;
  // Wider bands: vision portions move with angle; UI should show a range, not a fake exact kcal.
  const spread = confidence === 'high' ? 0.15 : confidence === 'medium' ? 0.28 : 0.4;
  return {
    low: Math.max(0, Math.round(total * (1 - spread))),
    high: Math.round(total * (1 + spread)),
  };
}

/** Scale item grams (e.g. user picks Smaller / Looks right / Larger). */
export function scaleSnapItemGrams(item: SnapItemDraft, scale: number): SnapItemDraft {
  return sanitizeItemNutrition(
    {
      ...item,
      grams: item.grams * clamp(scale, 0.4, 2.5),
    },
    { userAdjusted: true },
  );
}

/** Nudge grams by a delta (portion stepper). */
export function nudgeSnapItemGrams(item: SnapItemDraft, deltaGrams: number): SnapItemDraft {
  return sanitizeItemNutrition(
    {
      ...item,
      grams: item.grams + deltaGrams,
    },
    { userAdjusted: true },
  );
}

function allergenHit(allergensLikely: string[], profileAllergens: string[]): string[] {
  const profile = new Set(profileAllergens.map((a) => a.toLowerCase().trim()).filter(Boolean));
  if (!profile.size) return [];
  return allergensLikely.filter((a) => {
    const needle = a.toLowerCase();
    for (const p of profile) {
      if (needle.includes(p) || p.includes(needle)) return true;
    }
    return false;
  });
}

function conditionFlags(input: SnapEngineInput, totals: SnapNutrientTotals): string[] {
  const flags: string[] = [];
  const conditions = input.profile?.conditions ?? [];
  const lines = conditionCoachLines(conditions);
  const hasDiabetes = conditions.some((c) => c === 'type2_diabetes' || c === 'prediabetes');
  const hasCholesterol = conditions.includes('high_cholesterol');

  if (hasDiabetes && totals.carbsG >= 45) {
    flags.push(`About ${Math.round(totals.carbsG)} g carbs — confirm carefully if you track glucose.`);
  }
  if (hasCholesterol && totals.fatG >= 25) {
    flags.push('Higher fat plate — keep an eye on saturated fat if that is part of your plan.');
  }
  if (lines[0] && flags.length === 0) {
    // Soft echo only when nothing stronger fired.
  }
  return flags;
}

function energyFlags(input: SnapEngineInput, totals: Nutrients): string[] {
  const flags: string[] = [];
  const target = input.profile?.targetKcal ?? null;
  const logged = input.profile?.loggedKcalToday ?? 0;
  if (target && target > 0) {
    const remaining = target - logged;
    if (totals.kcal > remaining + 150 && remaining >= 0) {
      flags.push(`This is ~${totals.kcal} kcal vs ~${Math.round(remaining)} left on today's target.`);
    } else if (remaining < 0 && totals.kcal > 200) {
      flags.push(`You are already past today's calorie target before this snap.`);
    }
  }
  const proteinTarget = input.profile?.proteinTarget ?? null;
  const proteinToday = input.profile?.proteinGToday ?? 0;
  if (proteinTarget && proteinTarget > 0) {
    const after = proteinToday + totals.proteinG;
    if (after < proteinTarget * 0.5 && totals.proteinG < 15) {
      flags.push('Low protein relative to your daily target.');
    } else if (totals.proteinG >= 30) {
      flags.push(`Solid protein (~${Math.round(totals.proteinG)} g).`);
    }
  }
  return flags;
}

export function decideSnapVerdict(input: SnapEngineInput): SnapVerdict {
  const items = input.items.map((item) => sanitizeItemNutrition(item));
  const totals = sumSnapNutrients(items);
  const allergensLikely = input.allergensLikely ?? [];
  const hits = allergenHit(allergensLikely, input.profile?.allergens ?? []);
  const reasons: string[] = [];

  if (input.kind === 'not_food') {
    return { rating: 'ok', headline: 'Not a food snap', reasons: ['No meal was logged.'] };
  }
  if (hits.length) {
    return {
      rating: 'avoid',
      headline: `Possible ${hits.join(', ')} — check before you eat`,
      reasons: [`Your profile lists ${hits.join(', ')} as an allergen to avoid.`],
    };
  }

  const sugarSalt = snapSugarSaltNotes(totals, input.profile?.conditions ?? []);
  const cFlags = conditionFlags({ ...input, items }, totals);
  const eFlags = energyFlags({ ...input, items }, totals);
  reasons.push(...sugarSalt.map((note) => note.message), ...cFlags, ...eFlags);

  const diet = (input.profile?.dietPattern ?? '').toLowerCase();
  if (diet.includes('vegan') && /\b(chicken|beef|fish|salmon|eggs?|omelette|yogurt|dairy|meat)\b/i.test([input.title, ...items.map((i) => i.name)].join(' '))) {
    reasons.push('This looks non-vegan relative to your diet pattern.');
    return { rating: 'caution', headline: 'May not match your diet pattern', reasons: reasons.slice(0, 6) };
  }

  if (sugarSalt.some((note) => note.tone === 'warn')) {
    const highSugar = sugarSalt.some((note) => note.nutrient === 'sugar' && note.tone === 'warn');
    const highSalt = sugarSalt.some((note) => note.nutrient === 'salt' && note.tone === 'warn');
    const headline =
      highSugar && highSalt
        ? 'High sugar and salt on this plate'
        : highSugar
          ? 'High sugar on this plate'
          : 'High salt on this plate';
    return { rating: 'caution', headline, reasons: reasons.slice(0, 6) };
  }

  if (cFlags.some((f) => /carbs|sodium|salt|sugar|fat/i.test(f)) && totals.carbsG >= 60) {
    return { rating: 'caution', headline: 'Worth a second look for your profile', reasons: reasons.slice(0, 6) };
  }

  if (eFlags.some((f) => /past today's|vs ~/i.test(f))) {
    return { rating: 'caution', headline: 'Heavy relative to today', reasons: reasons.slice(0, 6) };
  }

  if (totals.proteinG >= 25 && totals.kcal > 0 && totals.kcal < 800) {
    reasons.push('Balanced enough for a logged meal.');
    return { rating: 'great', headline: 'Fits well with your day', reasons: reasons.slice(0, 6) };
  }

  if (!reasons.length) reasons.push('Estimate only — portions and hidden oil can shift the total.');
  return { rating: 'ok', headline: 'Fine to log if this matches the plate', reasons: reasons.slice(0, 6) };
}

export function shouldAutoLogSnap(input: {
  kind: SnapKind;
  confidence: SnapConfidence;
  verdict: SnapVerdictRating;
  allergenHits: boolean;
  autoLogEnabled: boolean;
}): { shouldAutoLog: boolean; requiresConfirm: boolean; logEligible: boolean } {
  const edible = input.kind === 'meal' || input.kind === 'drink';
  const browsing =
    input.kind === 'packaged_product' ||
    input.kind === 'nutrition_label' ||
    input.kind === 'menu' ||
    input.kind === 'grocery_shelf';
  const logEligible = edible || browsing;

  if (!input.autoLogEnabled) {
    return { shouldAutoLog: false, requiresConfirm: edible, logEligible };
  }
  if (input.kind === 'not_food' || input.kind === 'unclear') {
    return { shouldAutoLog: false, requiresConfirm: false, logEligible: false };
  }
  if (browsing) {
    return { shouldAutoLog: false, requiresConfirm: false, logEligible: true };
  }
  if (input.verdict === 'avoid' || input.allergenHits) {
    return { shouldAutoLog: false, requiresConfirm: true, logEligible: true };
  }
  if (input.confidence === 'low') {
    return { shouldAutoLog: false, requiresConfirm: true, logEligible: true };
  }
  return { shouldAutoLog: true, requiresConfirm: false, logEligible: true };
}

export function buildCoachRemark(input: SnapEngineInput, verdict: SnapVerdict, totals: SnapNutrientTotals): string {
  const draft = (input.coachRemarkDraft ?? '').trim();
  const nameBit = input.title ? `“${input.title}”` : 'This snap';
  let remark: string;
  if (verdict.rating === 'avoid') {
    remark = `${nameBit} — ${verdict.headline}. ${verdict.reasons[0] ?? ''} Not logged until you confirm.`.trim();
  } else if (draft && draft.length > 20) {
    remark = draft.slice(0, 600);
  } else {
    const kcal = totals.kcal;
    if (input.kind === 'grocery_shelf' || input.kind === 'menu') {
      remark = `${nameBit}: shopping/menu context. Verdict: ${verdict.headline}. Not logged as eaten.`;
    } else if (input.kind === 'packaged_product' || input.kind === 'nutrition_label') {
      remark = `${nameBit}: product read. ~${kcal} kcal if you eat the estimated portion. ${verdict.headline}`;
    } else {
      remark = `${nameBit}: ~${kcal} kcal estimated. ${verdict.headline}`;
    }
  }
  return withSugarSaltRemark(remark, totals, input.profile?.conditions ?? []);
}

function withSugarSaltRemark(
  remark: string,
  totals: SnapNutrientTotals,
  conditions: string[],
): string {
  const notes = snapSugarSaltNotes(totals, conditions);
  const extra = notes
    .map((note) => note.message)
    .filter((message) => !remark.includes(message))
    .join(' ');
  if (!extra) return remark.slice(0, 600);
  const budget = Math.max(0, 600 - extra.length - 1);
  return `${remark.slice(0, budget)} ${extra}`.trim().slice(0, 600);
}

/** The model answers "boiled eggs"; a diary entry starts with a capital. */
function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Pure engine: sanitize items, compute range, verdict, auto-log policy. */
export function refineSnap(input: SnapEngineInput, autoLogEnabled = true): SnapEngineOutput {
  if (input.kind === 'not_food') {
    return {
      kind: 'not_food',
      title: input.title || 'Not food',
      confidence: input.confidence,
      items: [],
      kcalRange: { low: 0, high: 0 },
      allergensLikely: [],
      verdict: { rating: 'ok', headline: 'Not a food snap', reasons: ['No meal was logged.'] },
      coachRemark: 'That does not look like food. Nothing was logged.',
      shouldAutoLog: false,
      requiresConfirm: false,
      logEligible: false,
    };
  }

  const items = input.items.map((item) => sanitizeItemNutrition({ ...item, name: capitalize(item.name) })).slice(0, 12);
  const confidence = stabilizeSnapConfidence(input.confidence, items);
  const allergensLikely = [...new Set((input.allergensLikely ?? []).map((a) => a.trim()).filter(Boolean))].slice(0, 12);
  const totals = sumSnapNutrients(items);
  const verdict = decideSnapVerdict({ ...input, items, confidence, allergensLikely });
  const hits = allergenHit(allergensLikely, input.profile?.allergens ?? []);
  const policy = shouldAutoLogSnap({
    kind: input.kind,
    confidence,
    verdict: verdict.rating,
    allergenHits: hits.length > 0,
    autoLogEnabled,
  });

  let clarifyingQuestion: string | undefined;
  if (policy.requiresConfirm && !policy.shouldAutoLog) {
    clarifyingQuestion =
      verdict.rating === 'avoid'
        ? 'Did you eat this anyway? Confirm only if you did.'
        : confidence === 'low'
          ? 'Portions look uncertain — adjust size, then log.'
          : 'Log this to your diary?';
  } else if (
    input.kind === 'packaged_product' ||
    input.kind === 'nutrition_label' ||
    input.kind === 'menu' ||
    input.kind === 'grocery_shelf'
  ) {
    clarifyingQuestion = 'Are you eating this now?';
  } else if (confidence !== 'high') {
    clarifyingQuestion = clarifyingQuestion ?? 'Does the portion size look right?';
  }

  return {
    kind: input.kind,
    title: capitalize(input.title || 'Snap').slice(0, 160),
    confidence,
    items,
    kcalRange: kcalRangeForItems(items, confidence),
    allergensLikely,
    verdict,
    coachRemark: buildCoachRemark({ ...input, items, confidence }, verdict, totals),
    clarifyingQuestion,
    ...policy,
  };
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
