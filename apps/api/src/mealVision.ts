import {
  catalogFoodIdList,
  fallbackPlate,
  mapLabelsToCatalog,
  type MealVisionResult,
} from '@formiq/fitness-engine';

type VisionBody = {
  imageBase64?: string;
  mimeType?: string;
  source?: 'sample' | 'camera' | 'library';
};

export async function analyzeMealPhoto(body: VisionBody): Promise<MealVisionResult> {
  const source = body.source ?? 'camera';
  if (source === 'sample' || !body.imageBase64) {
    return fallbackPlate(source === 'sample' ? 'sample' : 'camera');
  }

  const key = (process.env.OPENAI_API_KEY || process.env.AI_API_KEY)?.trim();
  if (!key) return fallbackPlate(source);

  const allowed = catalogFoodIdList();
  const model =
    process.env.OPENAI_VISION_MODEL?.trim() ||
    process.env.OPENAI_MODEL?.trim() ||
    process.env.AI_MODEL?.trim() ||
    'gpt-4o-mini';
  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const mime = body.mimeType?.startsWith('image/') ? body.mimeType : 'image/jpeg';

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
        max_tokens: 500,
        messages: [
          {
            role: 'system',
            content: `You estimate plated foods for a fitness app.
Return ONLY JSON: {"items":[{"foodId":"...","grams":number,"confidence":"low"|"medium"|"high"}]}
Rules:
- foodId MUST be one of: ${allowed.join(', ')}
- Prefer the closest catalog match (e.g. chicken curry → chicken-breast, rice → rice).
- If unsure, omit the item. Never invent foodIds.
- grams is a rough edible-portion guess.
- This is not a lab measurement.`,
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Identify foods on this plate. JSON only.' },
              { type: 'image_url', image_url: { url: `data:${mime};base64,${body.imageBase64}` } },
            ],
          },
        ],
      }),
    });
    if (!response.ok) return fallbackPlate(source);
    const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content?.trim() ?? '';
    const parsed = extractJson(content) as {
      items?: { foodId?: string; label?: string; grams?: number; confidence?: 'low' | 'medium' | 'high' }[];
    } | null;
    const raw = parsed?.items ?? [];
    const mapped = mapLabelsToCatalog(
      raw.map((item) => ({
        label: item.foodId || item.label || '',
        grams: item.grams,
        confidence: item.confidence,
      })),
    );
    if (!mapped.length) return fallbackPlate(source);
    return {
      provider: 'openai',
      notice: 'Vision estimate matched to the FORMIQ food catalog. Confirm every item before logging — not a lab measurement.',
      items: mapped,
    };
  } catch {
    return fallbackPlate(source);
  }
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
