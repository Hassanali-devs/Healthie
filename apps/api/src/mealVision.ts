import {
  catalogFoodIdList,
  fallbackPlate,
  mapLabelsToCatalog,
  type MealVisionResult,
} from '@flex/fitness-engine';

type VisionBody = {
  imageBase64?: string;
  mimeType?: string;
  source?: 'sample' | 'camera' | 'library';
};

const SYSTEM = `You estimate plated foods for a fitness app.
Return ONLY JSON: {"items":[{"foodId":"...","grams":number,"confidence":"low"|"medium"|"high"}]}
Rules:
- foodId MUST be one of: {{ALLOWED}}
- Prefer the closest catalog match (e.g. chicken curry → chicken-breast, rice → rice).
- If unsure, omit the item. Never invent foodIds.
- grams is a rough edible-portion guess.
- This is not a lab measurement.`;

export async function analyzeMealPhoto(body: VisionBody): Promise<MealVisionResult> {
  const source = body.source ?? 'camera';
  if (source === 'sample' || !body.imageBase64) {
    return fallbackPlate(source === 'sample' ? 'sample' : 'camera');
  }

  const allowed = catalogFoodIdList();
  const system = SYSTEM.replace('{{ALLOWED}}', allowed.join(', '));
  const mime = body.mimeType?.startsWith('image/') ? body.mimeType : 'image/jpeg';

  const anthropic = await tryAnthropicVision(body.imageBase64, mime, system);
  if (anthropic) return anthropic;

  const openai = await tryOpenAiVision(body.imageBase64, mime, system);
  if (openai) return openai;

  // Prefer empty draft with an actionable notice over inventing foods.
  const empty = fallbackPlate(source);
  return {
    ...empty,
    notice:
      'Vision providers failed or are unreachable. Nothing was guessed — retry when online, or add foods from search.',
  };
}

async function tryAnthropicVision(
  imageBase64: string,
  mime: string,
  system: string,
): Promise<MealVisionResult | null> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return null;

  const model =
    process.env.ANTHROPIC_VISION_MODEL?.trim() ||
    process.env.ANTHROPIC_MODEL?.trim() ||
    'claude-haiku-5-5';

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
        max_tokens: 3000,
        output_config: { effort: 'low' },
        system,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: mime, data: imageBase64 },
              },
              { type: 'text', text: 'Identify foods on this plate. JSON only.' },
            ],
          },
        ],
      }),
    });
    if (!response.ok) {
      console.warn('[mealVision] anthropic status', response.status);
      return null;
    }
    const json = (await response.json()) as {
      content?: { type?: string; text?: string }[];
    };
    const content = json.content?.find((block) => block.type === 'text')?.text?.trim() ?? '';
    if (!content) return null;
    return mapVisionContent(content, 'anthropic');
  } catch (error) {
    console.warn('[mealVision] anthropic error', error);
    return null;
  }
}

async function tryOpenAiVision(
  imageBase64: string,
  mime: string,
  system: string,
): Promise<MealVisionResult | null> {
  const key = (process.env.OPENAI_API_KEY || process.env.AI_API_KEY)?.trim();
  if (!key) return null;

  const model =
    process.env.OPENAI_VISION_MODEL?.trim() ||
    process.env.OPENAI_MODEL?.trim() ||
    process.env.AI_MODEL?.trim() ||
    'gpt-4o-mini';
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
        max_tokens: 500,
        messages: [
          { role: 'system', content: system },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Identify foods on this plate. JSON only.' },
              { type: 'image_url', image_url: { url: `data:${mime};base64,${imageBase64}` } },
            ],
          },
        ],
      }),
    });
    if (!response.ok) {
      console.warn('[mealVision] openai status', response.status);
      return null;
    }
    const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content?.trim() ?? '';
    return mapVisionContent(content, 'openai');
  } catch (error) {
    console.warn('[mealVision] openai error', error);
    return null;
  }
}

function mapVisionContent(
  content: string,
  provider: 'openai' | 'anthropic',
): MealVisionResult | null {
  const parsed = extractJson(content) as {
    items?: {
      foodId?: string;
      label?: string;
      grams?: number;
      confidence?: 'low' | 'medium' | 'high';
    }[];
  } | null;
  const raw = parsed?.items ?? [];
  const mapped = mapLabelsToCatalog(
    raw.map((item) => ({
      label: item.foodId || item.label || '',
      grams: item.grams,
      confidence: item.confidence,
    })),
  );
  if (!mapped.length) return null;
  return {
    provider,
    notice:
      'Vision estimate matched to the FLEX food catalog. Confirm every item before logging — not a lab measurement.',
    items: mapped,
  };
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
