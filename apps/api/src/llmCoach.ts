import Anthropic from '@anthropic-ai/sdk';
import {
  coachActionFrom,
  coachBubbles,
  notesSelfHarm,
  readCoachMove,
  recipeAllergens,
  recipeById,
  withoutDosing,
  withoutOffListSupplements,
  type CoachContext,
  type CoachMove,
  type CoachProposedAction,
  type CoachReply,
} from '@flex/fitness-engine';
import { coachMoment, coachNotes, coachSystem, coachTurns } from './coachPrompt.js';
import { coachReplySchema, modelActionTypes, readModelReply, type ModelReply } from './coachSchema.js';

export type CoachAnswer = {
  provider: 'anthropic' | 'openai';
  bubbles: string[];
  safety: CoachReply['safety'];
  proposedActions: CoachProposedAction[];
  followUpQuestions: string[];
  memoryUpdates: { key: string; value: string; kind: string }[];
  forget: string[];
  sources: { title: string; url: string }[];
};

type Page = { title: string; url: string };
type Written = { provider: CoachAnswer['provider']; reply: ModelReply; pages: Page[] };

/** The app gives up at 60 seconds, so this has to finish a little sooner. */
const DEADLINE_MS = 50_000;
const MAX_TOKENS = 6000;
/** A long search can pause the turn; this many times it gets picked up again. */
const MAX_RESUMES = 2;

const DECLINED = 'That’s one I’m going to leave alone. Anything on your training, food or recovery, I’m right here.';

/** Opus sounds the most human and gets the most right. eval/README.md has what each model costs per message. */
export function coachModel(): string {
  return process.env.ANTHROPIC_COACH_MODEL?.trim() || process.env.ANTHROPIC_MODEL?.trim() || 'claude-opus-5-5';
}

/** The coach's reply from a model, or null when none could be reached and the phone's own words have to do. */
export async function generateCoachReply(input: CoachContext): Promise<CoachAnswer | null> {
  const signal = AbortSignal.timeout(DEADLINE_MS);
  const written = (await askClaude(input, signal)) ?? (await askOpenAi(input, signal));
  return written ? finish(written, input) : null;
}

async function askClaude(input: CoachContext, signal: AbortSignal): Promise<Written | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return null;
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: DEADLINE_MS });
  const types = modelActionTypes(input.supportedActions);
  const messages: Anthropic.Beta.BetaMessageParam[] = coachTurns(input);
  const request = (search: boolean) =>
    client.beta.messages.create(
      {
        model: coachModel(),
        max_tokens: MAX_TOKENS,
        // Least likely to change first: each cached block is only reused if everything before it is identical.
        system: [
          { type: 'text', text: coachSystem(types), cache_control: { type: 'ephemeral' } },
          { type: 'text', text: coachNotes(input), cache_control: { type: 'ephemeral' } },
          { type: 'text', text: coachMoment(input, search) },
        ],
        messages,
        ...(search ? { tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 3, allowed_callers: ['direct'] }] } : {}),
        output_config: { effort: 'low', format: { type: 'json_schema', schema: coachReplySchema(types) } },
        // If the model declines for policy reasons, the API retries on its own substitute.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      },
      { signal },
    );

  try {
    // Saying hello first never needs the internet.
    let canSearch = !input.opening;
    const pages: Page[] = [];
    for (let resumes = 0; ; ) {
      let response: Anthropic.Beta.BetaMessage;
      try {
        response = await request(canSearch);
      } catch (error) {
        // An organisation can have web search switched off. Better an answer without it than none.
        if (!canSearch || !(error instanceof Anthropic.BadRequestError) || !/web.?search/i.test(error.message)) throw error;
        canSearch = false;
        continue;
      }
      for (const block of response.content) {
        if (block.type !== 'web_search_tool_result' || !Array.isArray(block.content)) continue;
        pages.push(...block.content.map((page) => ({ title: page.title, url: page.url })));
      }
      if (response.stop_reason === 'pause_turn' && resumes < MAX_RESUMES) {
        messages.push({ role: 'assistant', content: response.content as Anthropic.Beta.BetaContentBlockParam[] });
        resumes += 1;
        continue;
      }
      if (response.stop_reason === 'refusal') {
        return { provider: 'anthropic', pages: [], reply: { messages: [DECLINED], actions: [], quickReplies: [], remember: [], forget: [], sources: [] } };
      }
      const reply = readModelReply(response.content.map((block) => (block.type === 'text' ? block.text : '')).join(''));
      if (!reply) console.warn('[coach] anthropic unreadable reply', response.stop_reason);
      return reply ? { provider: 'anthropic', reply, pages } : null;
    }
  } catch (error) {
    // Status and type only: the message itself can hold what the person wrote.
    console.warn('[coach] anthropic error', error instanceof Anthropic.APIError ? error.status : error instanceof Error ? error.name : 'unknown');
    return null;
  }
}

async function askOpenAi(input: CoachContext, signal: AbortSignal): Promise<Written | null> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key || signal.aborted) return null;
  const types = modelActionTypes(input.supportedActions);
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
        temperature: 0.7,
        max_tokens: 1200,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `${coachSystem(types)}\n\n${coachNotes(input)}\n\n${coachMoment(input, false)}\n\nReply with one JSON object that matches this schema:\n${JSON.stringify(coachReplySchema(types))}`,
          },
          ...coachTurns(input),
        ],
      }),
    });
    if (!response.ok) {
      console.warn('[coach] openai status', response.status);
      return null;
    }
    const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const reply = readModelReply(json.choices?.[0]?.message?.content ?? '');
    return reply ? { provider: 'openai', reply, pages: [] } : null;
  } catch (error) {
    console.warn('[coach] openai error', error instanceof Error ? error.name : 'unknown');
    return null;
  }
}

/** Everything a model wrote passes through here before anyone sees it. */
function finish({ provider, reply, pages }: Written, input: CoachContext): CoachAnswer | null {
  const bubbles = coachBubbles(reply.messages);
  if (!bubbles.length) return null;
  const base = { provider, followUpQuestions: [], memoryUpdates: [], forget: [], sources: [], proposedActions: [] };
  const noDose = withoutDosing(bubbles.join('\n'));
  if (noDose) return { ...base, bubbles: [noDose], safety: { level: 'caution', reason: 'A reply about medicine doses was held back.' } };
  const offList = withoutOffListSupplements(bubbles.join('\n'));
  if (offList) return { ...base, bubbles: [offList], safety: { level: 'caution', reason: 'A supplement outside the checked list was held back.' } };

  const legacy = !input.supportedActions;
  const types = modelActionTypes(input.supportedActions);
  const actions = reply.actions
    .filter((action) => types.includes(action.type))
    .map((action) => readCoachMove(action.type, action.fields))
    .filter((move): move is CoachMove => move !== null && !hasTheirAllergen(move, input.allergens))
    .slice(0, legacy ? 1 : 3)
    .map((move, index) => (legacy ? forOldApp(move) : coachActionFrom(move, `${move.type}-${index + 1}`, { hideCalories: input.hideCalories })));

  const relied = new Map(pages.filter((page) => reply.sources.includes(page.url)).map((page) => [page.url, page]));
  const sources = relied.size ? [...relied.values()] : pages.slice(0, 2);
  return {
    provider,
    bubbles,
    safety: { level: 'normal' },
    proposedActions: actions,
    followUpQuestions: reply.quickReplies
      .map((item) => coachBubbles(item)[0] ?? '')
      .filter((item) => item && item.length <= 60)
      .slice(0, legacy ? 1 : 3),
    memoryUpdates: reply.remember
      .map((item) => ({ key: memoryKey(item.key), value: item.value.replace(/\s+/g, ' ').trim().slice(0, 280), kind: item.kind.slice(0, 32) }))
      // Someone's worst moment isn't a fact to keep on file.
      .filter((item) => item.key && item.value && !notesSelfHarm(item.value))
      .slice(0, 6),
    forget: reply.forget.map(memoryKey).filter(Boolean).slice(0, 6),
    sources: sources.map((page) => ({ title: page.title.slice(0, 200), url: page.url })).filter((page) => page.url.length <= 600).slice(0, 8),
  };
}

function memoryKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 64);
}

function hasTheirAllergen(move: CoachMove, allergens: string[] | undefined): boolean {
  const id = move.type === 'adjust-diet' ? move.recipeId : move.type === 'open-screen' ? (/^\/nutrition\/recipes\/(.+)$/.exec(move.href)?.[1] ?? '') : '';
  const recipe = recipeById(id);
  if (!recipe || !allergens?.length) return false;
  const avoid = allergens.map((item) => item.toLowerCase());
  return recipeAllergens(recipe).some((allergen) => avoid.includes(allergen.toLowerCase()));
}

/** App versions from before the new actions know links by area, and shorten every session or none. */
function forOldApp(move: CoachMove): CoachProposedAction {
  if (move.type === 'adjust-session') return coachActionFrom({ ...move, weekday: null }, 'adjust-session');
  if (move.type !== 'open-screen') return coachActionFrom(move, move.type);
  const type = /^\/(nutrition|snap)/.test(move.href)
    ? 'open-diet'
    : /^\/(health|settings\/health)/.test(move.href)
      ? 'open-health'
      : move.href.startsWith('/recovery')
        ? 'open-recovery'
        : 'open-train';
  return { ...coachActionFrom(move, type), type, payload: { href: move.href } };
}
