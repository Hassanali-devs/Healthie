import { coachConversation, type CoachContext } from '@formiq/fitness-engine';

type LlmResult = { message: string; provider: 'openai' | 'anthropic' | 'local'; model?: string };

const SYSTEM = `You are FORMIQ, a lifestyle gym + health coach.
Rules you must never break:
- Not a medical device. No diagnoses. No medication dosing, start/stop/skip advice.
- Never invent wearable, lab, or glucose values the user did not supply in the context JSON.
- Prefer short, direct, premium tone. 2–5 sentences.
- If the user asks for dosing or emergencies, refuse and redirect to clinicians / emergency services.
- You may suggest logging meals, training, or check-ins — always as optional proposals.
Context JSON is the only source of truth for their week.`;

export async function generateCoachMessage(input: CoachContext): Promise<LlmResult> {
  const local = coachConversation(input);

  // Safety: never send crisis/urgent through the model — local gate already handled by caller ideally.
  if (/suicid|kill myself|chest pain|can'?t breathe/i.test(input.message)) {
    return { message: local.message, provider: 'local' };
  }

  const context = {
    completedSessionsThisWeek: input.completedSessionsThisWeek,
    plannedSessionsThisWeek: input.plannedSessionsThisWeek,
    mealsLoggedToday: input.mealsLoggedToday,
    latestCheckIn: input.latestCheckIn,
    conditionHints: input.conditionHints ?? [],
    medicationNames: input.medicationNames ?? [],
    displayName: input.displayName ?? null,
    goalLabel: input.goalLabel ?? null,
    balance: input.balance ?? null,
    latestGlucoseLabel: input.latestGlucoseLabel ?? null,
    latestBpLabel: input.latestBpLabel ?? null,
    latestSleepLabel: input.latestSleepLabel ?? null,
    medRhythmToday: input.medRhythmToday ?? null,
  };
  const userContent = `Context:\n${JSON.stringify(context, null, 2)}\n\nUser message:\n${input.message}`;

  const anthropic = await tryAnthropicCoach(userContent);
  if (anthropic) return anthropic;

  const openai = await tryOpenAiCoach(userContent);
  if (openai) return openai;

  return { message: local.message, provider: 'local' };
}

async function tryAnthropicCoach(userContent: string): Promise<LlmResult | null> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return null;

  const model = process.env.ANTHROPIC_MODEL?.trim() || 'claude-haiku-5-5';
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
        max_tokens: 280,
        system: SYSTEM,
        messages: [{ role: 'user', content: userContent }],
      }),
    });
    if (!response.ok) return null;
    const json = (await response.json()) as {
      content?: { type?: string; text?: string }[];
    };
    const content = json.content?.find((block) => block.type === 'text')?.text?.trim();
    if (!content) return null;
    return { message: content, provider: 'anthropic', model };
  } catch {
    return null;
  }
}

async function tryOpenAiCoach(userContent: string): Promise<LlmResult | null> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;

  const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 280,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: userContent },
        ],
      }),
    });
    if (!response.ok) return null;
    const json = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) return null;
    return { message: content, provider: 'openai', model };
  } catch {
    return null;
  }
}
