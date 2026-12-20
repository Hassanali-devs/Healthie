import {
  snapResultSchema,
  type SnapAnalyzeRequest,
  type SnapProfileContext,
  type SnapResult,
} from '@flex/contracts';
import { refineSnap, type SnapKind, type SnapItemDraft } from '@flex/fitness-engine';

type VisionError = {
  error: 'too_large' | 'model_error' | 'not_food' | 'invalid_request';
  message: string;
};

const SYSTEM = `You are FLEX Snap, a vision system for a fitness and health coach app.
Analyze the photo and return ONLY JSON with this shape:
{
  "kind":"meal|drink|packaged_product|nutrition_label|menu|grocery_shelf|not_food|unclear",
  "title":"short name",
  "confidence":"low|medium|high",
  "items":[{"name":"string","grams":number,"per100g":{"kcal":number,"proteinG":number,"carbsG":number,"fatG":number,"sugarG":number,"saltG":number},"confidence":"low|medium|high"}],
  "allergensLikely":["string"],
  "coachRemark":"1-3 sentences for this person using their profile",
  "memoryUpdates":[{"key":"string","value":"string","kind":"preference|goal|limits|note"}]
}

Identity:
- Identify what is actually in the photo: plated meals, drinks, packaged products, nutrition labels, menus, grocery shelves, or not food.
- Prefer real dish names (e.g. "chicken curry") over generic labels.
- Split into edible components when a plate has distinct foods (protein, carb, veg, sauce).
- For packaged products / labels: read visible nutrition and serving size when possible, including sugar and salt (or sodium).
- For grocery shelves / menus: summarize notable items; items[] may be empty or a few highlights.
- If not food, kind=not_food and items=[].

Portion estimation (critical — be stable across camera angles):
- Grams are COOKED edible weight for what a person would eat from this plate/glass — not raw weight, not package weight unless it is a label/product snap.
- IGNORE camera zoom and how much of the frame the food fills. A close-up of a normal plate is still a normal plate — do NOT inflate grams because food looks large in-frame.
- Prefer a consistent mental scale: typical adult dinner plate (~26 cm) or bowl, viewed as one sitting. Use plate/bowl/utensil/hand cues when visible; otherwise assume standard single-serving adult portions for that cuisine.
- Same meal from a different angle should yield similar grams (±15%). When scale is ambiguous, choose the typical serving and set confidence to low or medium — never invent a huge or tiny portion.
- Round grams to the nearest 10 (nearest 5 for oils/butter/nuts under 40 g).
- Use these cooked anchors unless the photo clearly shows more/less:
  • cooked rice / pilaf / biryani base: ~150–200 g per cup-like mound; large mound ~250–300 g
  • roti / tortilla: ~40–50 g each
  • cooked pasta: ~140–200 g
  • cooked chicken / fish / meat piece: ~100–160 g (palm-size); large steak ~180–220 g
  • dal / curry / stew (with sauce): ~200–280 g per bowl
  • cooked vegetables / salad: ~80–150 g
  • egg: ~50 g each
  • yogurt / raita: ~100–150 g
  • cooking oil / ghee visible as gloss only: ~5–15 g (do not invent large oil portions)
  • drink glass: ~200–300 ml; bottle/can: labeled serving or ~330 ml
- Do NOT count the whole family platter as one person's meal unless it is clearly a single personal bowl/plate.
- Hidden oil/sauce: keep fat modest unless oil pooling is obvious; lower item confidence when grease is hard to see.
- per100g must be realistic for that cooked food (e.g. plain cooked rice ~130 kcal/100g, not 300+). Macros should roughly match calories (4P+4C+9F).
- Always estimate sugarG (total sugars, grams per 100g) and saltG (salt, grams per 100g — not sodium). If a label shows sodium, saltG ≈ sodium grams × 2.5 (sodium mg × 0.0025).
- Typical anchors per 100g cooked: plain rice/chicken/fish/veg sugar ~0–1 g and salt ~0–0.3 g; fruit sugar often 8–16 g; soda/juice sugar often 8–12 g; curry/dal/soup salt often 0.6–1.2 g; chips/soy/pickles/processed meat salt often 1.5–3 g. Sugar cannot reasonably exceed carbsG.

Confidence:
- high: clear food + readable scale cues (plate rim, hand, label text) and typical portion.
- medium: food clear but angle/zoom/depth makes amount fuzzy — still use typical servings.
- low: poor light, cluttered plate, extreme close-up/wide shot, or guessy components.
- Never use high confidence when the photo is an extreme close-up with no plate/bowl reference.

Safety & coach:
- Never invent wearable/lab values. Never give medication dosing advice.
- Use the profile (conditions, allergens, diet, today's totals) when writing coachRemark.
- Always mention estimated sugar and salt in coachRemark. If sugar or salt is high, warn clearly — especially when diabetes/prediabetes or high blood pressure is on the profile. If sugar or salt is low, say that is a good thing.
- Portions are estimates — say so briefly in coachRemark when confidence is not high.`;

export async function analyzeSnap(
  body: SnapAnalyzeRequest,
): Promise<{ ok: true; result: SnapResult } | { ok: false; error: VisionError }> {
  if (body.barcode && !body.imageBase64) {
    const product = await lookupBarcodeProduct(body.barcode, body.profile);
    if (!product.ok) return product;
    return { ok: true, result: product.result };
  }

  if (body.source === 'sample' && !body.imageBase64) {
    return { ok: true, result: sampleSnap(body.profile) };
  }

  if (!body.imageBase64) {
    return { ok: false, error: { error: 'invalid_request', message: 'Missing image.' } };
  }

  if (body.imageBase64.length > 6_000_000) {
    return {
      ok: false,
      error: { error: 'too_large', message: 'Image is too large. Retake closer or lower quality.' },
    };
  }

  const mime = body.mimeType?.startsWith('image/') ? body.mimeType : 'image/jpeg';
  const anthropic = await tryAnthropicSnap(body.imageBase64, mime, body.profile);
  if (anthropic) return anthropic;

  const openai = await tryOpenAiSnap(body.imageBase64, mime, body.profile);
  if (openai) return openai;

  return {
    ok: false,
    error: {
      error: 'model_error',
      message: 'Vision providers are unavailable. Check API keys and try again.',
    },
  };
}

function sampleSnap(profile?: SnapProfileContext): SnapResult {
  const items: SnapItemDraft[] = [
    {
      name: 'Chicken breast, cooked',
      grams: 140,
      per100g: { kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, sugarG: 0, saltG: 0.18 },
      confidence: 'medium',
    },
    {
      name: 'Cooked white rice',
      grams: 160,
      per100g: { kcal: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3, sugarG: 0.1, saltG: 0.05 },
      confidence: 'medium',
    },
  ];
  const refined = refineSnap({
    kind: 'meal',
    title: 'Chicken and rice (sample)',
    confidence: 'medium',
    items,
    allergensLikely: [],
    profile: toEngineProfile(profile),
    coachRemarkDraft: 'Sample plate for demos. Confirm before treating it as a real log.',
  });
  return toSnapResult(refined, 'local', 'Sample plate draft. Confirm before logging.');
}

async function tryAnthropicSnap(
  imageBase64: string,
  mime: string,
  profile?: SnapProfileContext,
): Promise<{ ok: true; result: SnapResult } | { ok: false; error: VisionError } | null> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return null;

  const model =
    process.env.ANTHROPIC_VISION_MODEL?.trim() ||
    process.env.ANTHROPIC_MODEL?.trim() ||
    'claude-sonnet-5-5';

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        // These models think before answering, and that counts toward max_tokens.
        max_tokens: 4000,
        output_config: { effort: 'low' },
        system: SYSTEM,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: mime, data: imageBase64 },
              },
              {
                type: 'text',
                text: snapUserPrompt(profile),
              },
            ],
          },
        ],
      }),
    });
    if (!response.ok) {
      console.warn('[snap] anthropic status', response.status);
      return null;
    }
    const json = (await response.json()) as { content?: { type?: string; text?: string }[] };
    const content = json.content?.find((block) => block.type === 'text')?.text?.trim() ?? '';
    if (!content) return null;
    return mapModelContent(content, 'anthropic', profile);
  } catch (error) {
    console.warn('[snap] anthropic error', error);
    return null;
  }
}

async function tryOpenAiSnap(
  imageBase64: string,
  mime: string,
  profile?: SnapProfileContext,
): Promise<{ ok: true; result: SnapResult } | { ok: false; error: VisionError } | null> {
  const key = (process.env.OPENAI_API_KEY || process.env.AI_API_KEY)?.trim();
  if (!key) return null;

  const model =
    process.env.OPENAI_VISION_MODEL?.trim() ||
    process.env.OPENAI_MODEL?.trim() ||
    process.env.AI_MODEL?.trim() ||
    'gpt-4o';
  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 1200,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: snapUserPrompt(profile),
              },
              { type: 'image_url', image_url: { url: `data:${mime};base64,${imageBase64}` } },
            ],
          },
        ],
      }),
    });
    if (!response.ok) {
      console.warn('[snap] openai status', response.status);
      return null;
    }
    const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content?.trim() ?? '';
    return mapModelContent(content, 'openai', profile);
  } catch (error) {
    console.warn('[snap] openai error', error);
    return null;
  }
}

function mapModelContent(
  content: string,
  provider: 'openai' | 'anthropic',
  profile?: SnapProfileContext,
): { ok: true; result: SnapResult } | { ok: false; error: VisionError } {
  const parsed = extractJson(content) as {
    kind?: string;
    title?: string;
    confidence?: string;
    items?: {
      name?: string;
      grams?: number;
      per100g?: {
        kcal?: number;
        proteinG?: number;
        carbsG?: number;
        fatG?: number;
        sugarG?: number;
        saltG?: number;
        sugarsG?: number;
        sodiumG?: number;
        sodiumMg?: number;
      };
      confidence?: string;
    }[];
    allergensLikely?: string[];
    coachRemark?: string;
    memoryUpdates?: { key?: string; value?: string; kind?: string }[];
  } | null;

  if (!parsed) {
    return { ok: false, error: { error: 'model_error', message: 'Vision returned unreadable JSON.' } };
  }

  const kind = normalizeKind(parsed.kind);
  if (kind === 'not_food') {
    const refined = refineSnap({
      kind: 'not_food',
      title: parsed.title || 'Not food',
      confidence: normalizeConfidence(parsed.confidence),
      items: [],
      profile: toEngineProfile(profile),
      coachRemarkDraft: parsed.coachRemark,
    });
    return {
      ok: true,
      result: {
        ...toSnapResult(refined, provider),
        memoryUpdates: mapMemory(parsed.memoryUpdates),
      },
    };
  }

  const items: SnapItemDraft[] = (parsed.items ?? [])
    .map((item) => ({
      name: String(item.name ?? '').trim(),
      grams: Number(item.grams ?? 100),
      per100g: {
        kcal: Number(item.per100g?.kcal ?? 0),
        proteinG: Number(item.per100g?.proteinG ?? 0),
        carbsG: Number(item.per100g?.carbsG ?? 0),
        fatG: Number(item.per100g?.fatG ?? 0),
        ...sugarSaltFromModel(item.per100g),
      },
      confidence: normalizeConfidence(item.confidence),
    }))
    .filter((item) => item.name);

  if (!items.length && (kind === 'meal' || kind === 'drink')) {
    return {
      ok: false,
      error: { error: 'model_error', message: 'Could not identify edible items in this photo.' },
    };
  }

  const refined = refineSnap({
    kind,
    title: parsed.title || 'Snap',
    confidence: normalizeConfidence(parsed.confidence),
    items,
    allergensLikely: Array.isArray(parsed.allergensLikely) ? parsed.allergensLikely.map(String) : [],
    profile: toEngineProfile(profile),
    coachRemarkDraft: parsed.coachRemark,
  });

  const result = {
    ...toSnapResult(
      refined,
      provider,
      'Vision estimate. Portions are approximate — not a lab measurement.',
    ),
    memoryUpdates: mapMemory(parsed.memoryUpdates),
  };

  const validated = snapResultSchema.safeParse(result);
  if (!validated.success) {
    return { ok: false, error: { error: 'model_error', message: 'Vision result failed validation.' } };
  }
  return { ok: true, result: validated.data };
}

export async function lookupBarcodeProduct(
  barcode: string,
  profile?: SnapProfileContext,
): Promise<{ ok: true; result: SnapResult } | { ok: false; error: VisionError }> {
  const code = barcode.trim();
  if (!code) {
    return { ok: false, error: { error: 'invalid_request', message: 'Missing barcode.' } };
  }

  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`, {
      headers: { 'User-Agent': 'FLEX-Snap/0.1 (fitness coach app)' },
    });
    if (!response.ok) {
      return {
        ok: false,
        error: { error: 'model_error', message: 'Product lookup failed. Try snapping the nutrition label.' },
      };
    }
    const json = (await response.json()) as {
      status?: number;
      product?: {
        product_name?: string;
        brands?: string;
        allergens_tags?: string[];
        nutriments?: Record<string, number | undefined>;
        serving_quantity?: number | string;
      };
    };
    if (json.status !== 1 || !json.product) {
      return {
        ok: false,
        error: {
          error: 'model_error',
          message: 'Barcode not found in Open Food Facts. Snap the nutrition label instead.',
        },
      };
    }

    const p = json.product;
    const name = [p.brands, p.product_name].filter(Boolean).join(' ') || `Product ${code}`;
    const n = p.nutriments ?? {};
    const saltFromSodium =
      optionalNumber(n.sodium_100g) != null ? Number(n.sodium_100g) * 2.5 : undefined;
    const per100g = {
      kcal: Number(n['energy-kcal_100g'] ?? n.energy_kcal_100g ?? 0),
      proteinG: Number(n.proteins_100g ?? 0),
      carbsG: Number(n.carbohydrates_100g ?? 0),
      fatG: Number(n.fat_100g ?? 0),
      sugarG: optionalNumber(n.sugars_100g),
      saltG: optionalNumber(n.salt_100g) ?? saltFromSodium,
    };
    const serving = Number(p.serving_quantity ?? 100) || 100;
    const allergens = (p.allergens_tags ?? []).map((tag) => tag.replace(/^en:/, '').replace(/-/g, ' '));

    const refined = refineSnap({
      kind: 'packaged_product',
      title: name.slice(0, 160),
      confidence: per100g.kcal > 0 ? 'high' : 'medium',
      items: [
        {
          name: name.slice(0, 120),
          grams: Math.min(500, Math.max(20, serving)),
          per100g,
          confidence: 'high',
        },
      ],
      allergensLikely: allergens,
      profile: toEngineProfile(profile),
      coachRemarkDraft: `Barcode match from Open Food Facts for ${name}. Confirm serving size before eating.`,
    });

    return {
      ok: true,
      result: toSnapResult(
        refined,
        'openfoodfacts',
        'Product data from Open Food Facts. Coverage varies by market — verify the label.',
      ),
    };
  } catch (error) {
    console.warn('[snap] barcode lookup error', error);
    return {
      ok: false,
      error: { error: 'model_error', message: 'Product lookup failed. Try snapping the nutrition label.' },
    };
  }
}

function snapUserPrompt(profile?: SnapProfileContext): string {
  return `Profile JSON:
${JSON.stringify(profile ?? {})}

Analyze this snap. JSON only.
Remember: estimate a normal single-person cooked portion; do not let camera distance or angle inflate or shrink grams.`;
}

function toEngineProfile(profile?: SnapProfileContext) {
  if (!profile) return undefined;
  return {
    conditions: profile.conditions,
    allergens: profile.allergens,
    dietPattern: profile.dietPattern,
    goalLabel: profile.goalLabel,
    loggedKcalToday: profile.loggedKcalToday,
    targetKcal: profile.targetKcal,
    proteinGToday: profile.proteinGToday,
    proteinTarget: profile.proteinTarget,
    carbsGToday: profile.carbsGToday,
  };
}

function toSnapResult(
  refined: ReturnType<typeof refineSnap>,
  provider: SnapResult['provider'],
  notice?: string,
): SnapResult {
  return snapResultSchema.parse({
    kind: refined.kind,
    title: refined.title,
    confidence: refined.confidence,
    items: refined.items,
    kcalRange: refined.kcalRange,
    allergensLikely: refined.allergensLikely,
    verdict: refined.verdict,
    coachRemark: refined.coachRemark,
    clarifyingQuestion: refined.clarifyingQuestion,
    memoryUpdates: [],
    provider,
    notice,
    shouldAutoLog: refined.shouldAutoLog,
    requiresConfirm: refined.requiresConfirm,
    logEligible: refined.logEligible,
  });
}

function normalizeKind(value?: string): SnapKind {
  const allowed: SnapKind[] = [
    'meal',
    'drink',
    'packaged_product',
    'nutrition_label',
    'menu',
    'grocery_shelf',
    'not_food',
    'unclear',
  ];
  if (value && allowed.includes(value as SnapKind)) return value as SnapKind;
  return 'unclear';
}

function normalizeConfidence(value?: string): 'low' | 'medium' | 'high' {
  if (value === 'high' || value === 'medium' || value === 'low') return value;
  return 'low';
}

function optionalNumber(value: unknown): number | undefined {
  if (value == null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function sugarSaltFromModel(per100g?: {
  sugarG?: number;
  saltG?: number;
  sugarsG?: number;
  sodiumG?: number;
  sodiumMg?: number;
}): { sugarG?: number; saltG?: number } {
  const sugarG = optionalNumber(per100g?.sugarG) ?? optionalNumber(per100g?.sugarsG);
  const saltDirect = optionalNumber(per100g?.saltG);
  const sodiumG = optionalNumber(per100g?.sodiumG);
  const sodiumMg = optionalNumber(per100g?.sodiumMg);
  const saltG =
    saltDirect ??
    (sodiumG != null ? sodiumG * 2.5 : undefined) ??
    (sodiumMg != null ? sodiumMg * 0.0025 : undefined);
  return {
    ...(sugarG != null ? { sugarG } : {}),
    ...(saltG != null ? { saltG } : {}),
  };
}

function mapMemory(updates?: { key?: string; value?: string; kind?: string }[]) {
  if (!Array.isArray(updates)) return [];
  return updates
    .map((item) => ({
      key: String(item.key ?? '').slice(0, 64),
      value: String(item.value ?? '').slice(0, 280),
      kind: item.kind ? String(item.kind).slice(0, 32) : undefined,
    }))
    .filter((item) => item.key && item.value)
    .slice(0, 4);
}

function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const raw = (fenced?.[1] ?? text).trim();
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}
