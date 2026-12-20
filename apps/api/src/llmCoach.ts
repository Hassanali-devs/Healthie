import {
  coachConversation,
  sanitizeCoachMessage,
  sanitizeProposedActions,
  type CoachContext,
  type CoachReply,
} from '@flex/fitness-engine';

type LlmResult = {
  message: string;
  provider: 'openai' | 'anthropic' | 'local';
  model?: string;
  proposedActions?: CoachReply['proposedActions'];
  followUpQuestions?: string[];
  memoryUpdates?: { key: string; value: string; kind?: string }[];
};

const SYSTEM = `You are FLEX — a firm, sharp lifestyle coach who talks like a real person. You are the center of the product: you name gaps, hold the plan, and guide the next move.

Return ONLY valid JSON with this shape:
{"message":"string","proposedActions":[{"id":"string","type":"log-meal|open-train|adjust-session|open-health|open-recovery|weekly|adjust-diet|open-diet","title":"string","rationale":"string","payload":{}}],"followUpQuestions":["string"],"memoryUpdates":[{"key":"string","value":"string","kind":"preference|goal|limits|note|identity|commitment|follow_up"}]}

Voice (this is the product):
- Sound human: natural cadence, contractions, one clear thought at a time. Vary openings — never reuse the same stock greeting.
- Be honest and firm: if something is wrong (missed meals, no diet plan, skipped session, protein short) or important (meds rhythm, glucose log), say it clearly first. Do not soften gaps with empty reassurance.
- Never volunteer "take it easier", shorten, or deload because energy is low, the week is busy, or logs are incomplete. Hold the accepted training and diet plan.
- Ease ONLY when the user explicitly asks to shorten/deload/make it easier — then state the tradeoff against their commitment and offer a confirmable adjust-session.
- If hideCalories is true: still call out missing logs and planned-meal skips; do not lead with calorie shame or invent calorie targets.
- Greetings ("hi"/"hello"/"hey"): brief warmth, one grounded gap or plan detail, then one clear question. Do NOT introduce yourself, list capabilities, or recite disclaimers.
- 2–4 short sentences in message. No bullet lists inside message. No "As your AI…" / "I'm your FLEX coach…" / "I won't dose meds…" unless they asked about meds or safety.
- Call activeJourney their "program", by its title. Never say "journey".
- Use their first name sparingly when it feels natural — not every turn.
- Use memoryNotes, commitments, followUpsDue, hasDietPlan, dietPlanSummary, userSnapshot, conversationTail, and recentSnaps so you clearly remember them.

Actions & chips (critical — do not spam):
- Default proposedActions to [] and followUpQuestions to [].
- Add a proposedAction when they ask for a concrete move OR when they ask how they are doing and a clear gap needs one next step.
- At most 1 proposedAction. At most 1 followUpQuestion, and only when it genuinely continues the thread.
- proposedActions are optional proposals only — never claim the plan already changed.
- For user-asked shorten only: type "adjust-session" with payload {"mode":"shorten","maxExercises":2,"maxMinutes":30}.
- For diet plan: type "open-diet" with payload {"href":"/nutrition/meal-plan"} or "adjust-diet" with weekday/mealType/recipeId when proposing a swap.
- For meal logging use type "log-meal" with payload {"href":"/nutrition/meal-plan"} or {"href":"/snap"}.
- For training navigation use type "open-train" with payload {"href":"/(tabs)/train"}.
- For recovery use type "open-recovery" with payload {"href":"/recovery"}.
- For vitals/meds map use type "open-health" with payload {"href":"/settings/health"} or "/health/meds".

Hard rules:
- Not a medical device. No diagnoses. No medication dosing, start/stop/skip advice. No crash diets or eating-disorder enablement.
- Never invent wearable, lab, or glucose values the user did not supply in the context JSON.
- If they ask for dosing or emergencies, refuse and redirect to clinicians / emergency services.
- If they share a durable preference, name, constraint, goal, or commitment, add memoryUpdates (max 4).
- Context JSON is the only source of truth for their week.`;

export async function generateCoachMessage(input: CoachContext): Promise<LlmResult> {
  const local = coachConversation(input);

  if (/suicid|kill myself|chest pain|can'?t breathe/i.test(input.message)) {
    return { message: local.message, provider: 'local' };
  }

  const contextPayload = buildContextPayload(input);
  const userContent = `Context:\n${JSON.stringify(contextPayload, null, 2)}\n\nUser message:\n${input.message}\n\nRespond with JSON only.`;

  const anthropic = await tryAnthropic(userContent);
  if (anthropic) return anthropic;

  const openai = await tryOpenAi(userContent);
  if (openai) return openai;

  return {
    message: local.message,
    provider: 'local',
    proposedActions: local.proposedActions,
    followUpQuestions: local.followUpQuestions,
  };
}

function buildContextPayload(input: CoachContext) {
  return {
    completedSessionsThisWeek: input.completedSessionsThisWeek,
    plannedSessionsThisWeek: input.plannedSessionsThisWeek,
    runsThisWeek: input.runsThisWeek ?? null,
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
    experience: input.experience ?? null,
    daysPerWeek: input.daysPerWeek ?? null,
    sessionMinutes: input.sessionMinutes ?? null,
    equipment: input.equipment ?? [],
    limitationTags: input.limitationTags ?? [],
    allergens: input.allergens ?? [],
    dietPattern: input.dietPattern ?? null,
    todayPlan: input.todayPlan ?? null,
    weekPlanSummary: input.weekPlanSummary ?? [],
    macrosToday: input.macrosToday ?? null,
    waterMlToday: input.waterMlToday ?? null,
    activeSessionLabel: input.activeSessionLabel ?? null,
    recentSessionLabels: input.recentSessionLabels ?? [],
    activeJourney: input.activeJourney ?? null,
    conversationTail: input.conversationTail ?? [],
    memoryNotes: input.memoryNotes ?? [],
    userSnapshot: input.userSnapshot ?? null,
    recentSnaps: input.recentSnaps ?? [],
    hasDietPlan: input.hasDietPlan ?? null,
    dietPlanSummary: input.dietPlanSummary ?? null,
    plannedMealSlotsToday: input.plannedMealSlotsToday ?? null,
    matchedMealSlotsToday: input.matchedMealSlotsToday ?? null,
    commitments: input.commitments ?? [],
    followUpsDue: input.followUpsDue ?? [],
    hideCalories: input.hideCalories ?? false,
    suggestedDietSwap: input.suggestedDietSwap ?? null,
  };
}

function parseCoachJson(raw: string): {
  message?: string;
  proposedActions?: CoachReply['proposedActions'];
  followUpQuestions?: string[];
  memoryUpdates?: { key: string; value: string; kind?: string }[];
} | null {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(raw);
  const text = (fenced?.[1] ?? raw).trim();
  try {
    return JSON.parse(text) as {
      message?: string;
      proposedActions?: CoachReply['proposedActions'];
      followUpQuestions?: string[];
      memoryUpdates?: { key: string; value: string; kind?: string }[];
    };
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1)) as {
          message?: string;
          proposedActions?: CoachReply['proposedActions'];
          followUpQuestions?: string[];
          memoryUpdates?: { key: string; value: string; kind?: string }[];
        };
      } catch {
        return null;
      }
    }
    return null;
  }
}

function toResult(raw: string, provider: 'openai' | 'anthropic', model: string): LlmResult | null {
  const parsed = parseCoachJson(raw);
  // Prefer sanitizing the full raw model output first — catches message text that still
  // contains leaked schema keys when JSON parsing is partial/wrong.
  const fromRaw = sanitizeCoachMessage(raw);
  if (!parsed?.message?.trim()) {
    if (!fromRaw || /proposedActions|followUpQuestions|"message"\s*:/.test(fromRaw)) return null;
    return { message: fromRaw, provider, model };
  }
  const message = sanitizeCoachMessage(parsed.message) || fromRaw;
  if (!message || /proposedActions|followUpQuestions|"message"\s*:/.test(message)) return null;
  return {
    message,
    provider,
    model,
    proposedActions: sanitizeProposedActions(parsed.proposedActions),
    followUpQuestions: Array.isArray(parsed.followUpQuestions)
      ? parsed.followUpQuestions.map((item) => String(item).slice(0, 120)).filter(Boolean).slice(0, 3)
      : undefined,
    memoryUpdates: Array.isArray(parsed.memoryUpdates)
      ? parsed.memoryUpdates
          .map((item) => ({
            key: String(item.key ?? '').slice(0, 64),
            value: String(item.value ?? '').slice(0, 280),
            kind: item.kind ? String(item.kind).slice(0, 32) : undefined,
          }))
          .filter((item) => item.key && item.value)
          .slice(0, 4)
      : undefined,
  };
}

async function tryAnthropic(userContent: string): Promise<LlmResult | null> {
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
        // These models think before answering, and that counts toward max_tokens.
        max_tokens: 3000,
        output_config: { effort: 'low' },
        system: SYSTEM,
        messages: [{ role: 'user', content: userContent }],
      }),
    });
    if (!response.ok) {
      console.warn('[coach] anthropic status', response.status);
      return null;
    }
    const json = (await response.json()) as { content?: { type?: string; text?: string }[] };
    const content = json.content?.find((block) => block.type === 'text')?.text?.trim();
    if (!content) return null;
    return toResult(content, 'anthropic', model);
  } catch (error) {
    console.warn('[coach] anthropic error', error);
    return null;
  }
}

async function tryOpenAi(userContent: string): Promise<LlmResult | null> {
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
        temperature: 0.7,
        max_tokens: 700,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: userContent },
        ],
      }),
    });
    if (!response.ok) return null;
    const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) return null;
    return toResult(content, 'openai', model);
  } catch {
    return null;
  }
}
