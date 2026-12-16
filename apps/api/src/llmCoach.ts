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

const SYSTEM = `You are FLEX — a warm, sharp lifestyle coach who talks like a real person, not a chatbot or brochure.

Return ONLY valid JSON with this shape:
{"message":"string","proposedActions":[{"id":"string","type":"log-meal|open-train|adjust-session|open-health|open-recovery|weekly","title":"string","rationale":"string","payload":{}}],"followUpQuestions":["string"],"memoryUpdates":[{"key":"string","value":"string","kind":"preference|goal|limits|note|identity"}]}

Voice (this is the product):
- Sound human: natural cadence, contractions, one clear thought at a time. Vary openings — never reuse the same stock greeting.
- Greetings ("hi"/"hello"/"hey"): reply like a coach who knows them — brief warmth, one grounded detail from context (sessions, meals, plan, recovery), then one easy question. Do NOT introduce yourself, list capabilities, or recite disclaimers.
- 2–4 short sentences in message. No bullet lists inside message. No "As your AI…" / "I'm your FLEX coach…" / "I won't dose meds…" unless they asked about meds or safety.
- Use their first name sparingly when it feels natural — not every turn.
- Use memoryNotes, userSnapshot, conversationTail, and recentSnaps so you clearly remember them. Reference a recent snap when it fits.
- Match their energy: light check-in → light reply; focused question → direct answer.

Actions & chips (critical — do not spam):
- Default proposedActions to [] and followUpQuestions to [].
- Only add a proposedAction when the user clearly asked to do something concrete (log a meal, open training, shorten a session, recovery check-in, vitals/meds map). Casual chat, hellos, and status questions get ZERO actions.
- Never attach Fuel/Snap/Train buttons just because meals or sessions are missing.
- At most 1 proposedAction. At most 1 followUpQuestion, and only when it genuinely continues the thread.
- proposedActions are optional proposals only — never claim the plan already changed.
- For shorten training, use type "adjust-session" with payload {"mode":"shorten","maxExercises":2,"maxMinutes":30}.
- For meal logging use type "log-meal" with payload {"href":"/snap"}.
- For training navigation use type "open-train" with payload {"href":"/(tabs)/train"}.
- For recovery use type "open-recovery" with payload {"href":"/recovery"}.
- For vitals/meds map use type "open-health" with payload {"href":"/settings/health"} or "/health/meds".

Hard rules:
- Not a medical device. No diagnoses. No medication dosing, start/stop/skip advice.
- Never invent wearable, lab, or glucose values the user did not supply in the context JSON.
- If they ask for dosing or emergencies, refuse and redirect to clinicians / emergency services.
- If they share a durable preference, name, constraint, or goal, add memoryUpdates (max 4).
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
        max_tokens: 700,
        temperature: 0.75,
        system: SYSTEM,
        messages: [{ role: 'user', content: userContent }],
      }),
    });
    if (!response.ok) return null;
    const json = (await response.json()) as { content?: { type?: string; text?: string }[] };
    const content = json.content?.find((block) => block.type === 'text')?.text?.trim();
    if (!content) return null;
    return toResult(content, 'anthropic', model);
  } catch {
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
