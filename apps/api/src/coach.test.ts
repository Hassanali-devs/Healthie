import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { coachRequestSchema, coachResponseSchema } from '@flex/contracts';
import { buildCoachDossier, COACH_ACTION_TYPES, LEGACY_COACH_ACTIONS, type CoachContext } from '@flex/fitness-engine';
import { sampleCoachFacts } from '../../../packages/fitness-engine/src/coachFixture.js';
import { buildApp } from './app.js';
import { resetUsageForTests } from './auth.js';
import { coachMoment, coachNotes, coachSystem, coachTurns } from './coachPrompt.js';
import { coachReplySchema, modelActionTypes, readModelReply } from './coachSchema.js';

type Sent = { url: string; body: Record<string, any> };

const CLAUDE = 'api.anthropic.com';
const OPENAI = 'api.openai.com';

let sent: Sent[] = [];
let answers: Record<string, (() => Response)[]> = {};

/** Queues what a provider answers next. The last answer repeats. */
function queue(host: string, ...responses: (() => Response)[]) {
  answers[host] = responses;
}

const json = (body: unknown, status = 200) => () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const said = (reply: Record<string, unknown>) =>
  JSON.stringify({ actions: [], messages: ['Morning.'], quick_replies: [], remember: [], forget: [], sources: [], ...reply });

function claude(reply: Record<string, unknown>, extra: { before?: unknown[]; stop?: string } = {}) {
  return json({
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-5',
    stop_reason: extra.stop ?? 'end_turn',
    content: [...(extra.before ?? []), { type: 'text', text: said(reply) }],
    usage: { input_tokens: 1, output_tokens: 1 },
  });
}

const facts = sampleCoachFacts();

function request(message: string, extra: Partial<CoachContext> = {}): CoachContext {
  return {
    message,
    completedSessionsThisWeek: 2,
    plannedSessionsThisWeek: 4,
    mealsLoggedToday: 2,
    latestCheckIn: null,
    allergens: facts.person.allergens,
    clock: { localDate: facts.today, localTime: '18:05', weekday: 'Saturday', timeZone: 'Asia/Karachi' },
    dossier: buildCoachDossier(facts, message).sections,
    history: [],
    supportedActions: [...COACH_ACTION_TYPES],
    ...extra,
  };
}

async function ask(payload: CoachContext | Record<string, unknown>) {
  const app = buildApp();
  const response = await app.inject({ method: 'POST', url: '/v1/coach/reply', payload: payload as object });
  await app.close();
  expect(response.statusCode).toBe(200);
  const body = response.json();
  expect(coachResponseSchema.safeParse(body).success).toBe(true);
  return body;
}

beforeEach(() => {
  sent = [];
  answers = {};
  resetUsageForTests();
  vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
  vi.stubEnv('OPENAI_API_KEY', '');
  vi.stubEnv('ANTHROPIC_COACH_MODEL', '');
  vi.stubEnv('ANTHROPIC_MODEL', '');
  vi.stubEnv('ALLOW_ANON_SNAP', '1');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    sent.push({ url, body: JSON.parse(String(init?.body ?? '{}')) });
    const waiting = answers[new URL(url).host] ?? [];
    const next = waiting.length > 1 ? waiting.shift() : waiting[0];
    if (!next) throw new TypeError('no connection');
    return next();
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('what the model is told', () => {
  it('keeps the shared instructions free of anything about a person', () => {
    const system = coachSystem(COACH_ACTION_TYPES);
    for (const personal of [/\bSam\b/, /wedding in april/i, /\b90\.7\b/, /lives in/i]) expect(system).not.toMatch(personal);
    // Two people get the same text, so it can be cached.
    expect(coachSystem([...COACH_ACTION_TYPES])).toBe(system);
  });

  it('explains every action it may use, and no others', () => {
    const types = modelActionTypes([...COACH_ACTION_TYPES]);
    const system = coachSystem(types);
    for (const type of types) expect(system).toContain(`- ${type}: `);
    expect(system).not.toContain('undefined');
    expect(system).toMatch(/doctor or physio/);
    expect(system).not.toContain('{{');
    expect(modelActionTypes(['log-water', 'made-up'])).toEqual(['log-water']);
    expect(coachSystem(['log-water'])).not.toContain('- log-food: ');
  });

  it('can offer everything the app can do, beyond the links older apps knew', () => {
    const own = new Set(modelActionTypes([...COACH_ACTION_TYPES]));
    const unexplained = COACH_ACTION_TYPES.filter((type) => !own.has(type) && !(LEGACY_COACH_ACTIONS as readonly string[]).includes(type));
    expect(unexplained).toEqual([]);
  });

  it('puts the person in the notes and the minute in its own part', () => {
    const input = request('hey');
    const notes = coachNotes(input);
    expect(notes).toContain('Sam');
    expect(notes).toContain('0304 111 1741');
    expect(notes).not.toContain('18:05');
    const moment = coachMoment(input, true);
    expect(moment).toContain('Saturday evening');
    expect(moment).toContain('18:05 on 19 December 2026');
    expect(moment).toContain('Pakistan');
    expect(moment).not.toContain('can’t search');
    expect(coachMoment(input, false)).toContain('can’t search');
    expect(coachMoment({ ...input, clock: undefined }, true)).toContain('don’t know what time it is');
  });

  it('writes notes for apps that only send the old loose fields', () => {
    const notes = coachNotes({
      message: 'hey',
      completedSessionsThisWeek: 1,
      plannedSessionsThisWeek: 3,
      mealsLoggedToday: 0,
      latestCheckIn: null,
      displayName: 'Robin',
      hideCalories: true,
      balance: { status: 'under', headline: '', detail: '', loggedKcal: 900, targetKcal: 2000 },
      macrosToday: { proteinG: 40, carbsG: 10, fatG: 5, proteinTarget: 120 },
      memoryNotes: ['Likes daal'],
    });
    expect(notes).toContain('Name: Robin');
    expect(notes).toContain('1 of 3 planned sessions');
    expect(notes).toContain('40 of 120 g protein');
    expect(notes).not.toContain('900');
    expect(notes).toContain('Likes daal');
  });

  it('sends the chat as real turns, each day stamped once', () => {
    const turns = coachTurns(
      request('did it!', {
        history: [
          { role: 'coach', body: 'Go get it done.', at: '2026-12-18 09:00' },
          { role: 'user', body: 'ok tonight', at: '2026-12-18 09:05' },
          { role: 'user', body: 'for sure', at: '2026-12-18 09:06' },
          { role: 'user', body: 'did it!', at: '2026-12-19 18:05' },
        ],
      }),
    );
    expect(turns).toEqual([
      { role: 'user', content: '[opened the chat]' },
      { role: 'assistant', content: 'Go get it done.' },
      { role: 'user', content: '[2026-12-18 09:05] ok tonight' },
      { role: 'user', content: 'for sure' },
      { role: 'user', content: 'did it!' },
    ]);
  });
});

describe('what comes back from a model', () => {
  it('reads named details into fields', () => {
    const reply = readModelReply(
      said({
        actions: [
          { type: 'set-reminder', details: [{ name: 'text', value: '20' }, { name: 'time', value: '21:30' }], foods: [], exercises: [] },
          { type: 'rebuild-plan', details: [{ name: 'days_per_week', value: '3' }, { name: 'equipment', value: 'dumbbells, bench' }], foods: [], exercises: [] },
        ],
      }),
    );
    expect(reply?.actions[0]?.fields).toEqual({ text: '20', time: '21:30' });
    expect(reply?.actions[1]?.fields).toEqual({ days_per_week: 3, equipment: ['dumbbells', 'bench'] });
  });

  it('copes with a code fence, and gives up on anything without words', () => {
    expect(readModelReply(`\`\`\`json\n${said({})}\n\`\`\``)?.messages).toEqual(['Morning.']);
    expect(readModelReply('Sure, here you go')).toBeNull();
    expect(readModelReply(said({ messages: [] }))).toBeNull();
    expect(readModelReply('')).toBeNull();
  });

  it('asks for one flat action shape, which is what the API can compile', () => {
    const schema = coachReplySchema(['log-water']) as { properties: { actions: { items: { properties: { type: { enum: string[] } } } } } };
    expect(schema.properties.actions.items.properties.type.enum).toEqual(['log-water']);
    expect(JSON.stringify(schema)).not.toContain('anyOf');
    // Cards before words, so the words agree with them.
    expect(Object.keys(schema.properties).slice(0, 2)).toEqual(['actions', 'messages']);
  });
});

describe('the coach route', () => {
  it('knows every action the engine knows', () => {
    const action = (type: string) => ({ id: '1', type, title: 'x', rationale: '', requiresConfirmation: true });
    const base = { message: 'x', observations: [], dataCoverage: 'low', confidence: 'low', safety: { level: 'normal' }, followUpQuestions: [] };
    for (const type of COACH_ACTION_TYPES) {
      expect(coachResponseSchema.safeParse({ ...base, proposedActions: [action(type)] }).success, type).toBe(true);
    }
    expect(coachResponseSchema.safeParse({ ...base, proposedActions: [action('delete-everything')] }).success).toBe(false);
    expect(coachRequestSchema.safeParse(request('hey')).success).toBe(true);
  });

  it('passes on the texts, cards, replies and memories, and nothing a search left behind', async () => {
    queue(
      CLAUDE,
      claude(
        {
          messages: ['Air’s bad tonight, around **250** ([iqair](https://www.iqair.com/x)).', 'Treadmill, 25 easy minutes.'],
          actions: [
            { type: 'log-water', details: [{ name: 'ml', value: '500' }], foods: [], exercises: [] },
            { type: 'log-weight', details: [{ name: 'weight', value: '9000' }, { name: 'unit', value: 'kg' }], foods: [], exercises: [] },
          ],
          quick_replies: ['No treadmill here', 'x'.repeat(80)],
          remember: [{ key: 'Home City!', value: 'Lives in Lahore', kind: 'note' }, { key: 'low', value: 'Said he wants to kill himself', kind: 'note' }],
          forget: ['Old Job'],
          sources: ['https://www.iqair.com/x', 'https://made-up.example/never-opened'],
        },
        {
          before: [
            { type: 'server_tool_use', id: 'srv_1', name: 'web_search', input: { query: 'Lahore air quality' } },
            {
              type: 'web_search_tool_result',
              tool_use_id: 'srv_1',
              content: [
                { type: 'web_search_result', title: 'Lahore air quality', url: 'https://www.iqair.com/x', encrypted_content: 'x', page_age: null },
                { type: 'web_search_result', title: 'Something else', url: 'https://example.com/y', encrypted_content: 'x', page_age: null },
              ],
            },
          ],
        },
      ),
    );
    const body = await ask(request('ok to run outside?'));
    expect(body.provider).toBe('anthropic');
    expect(body.bubbles).toHaveLength(2);
    expect(body.message).toBe(body.bubbles.join('\n\n'));
    expect(body.message).not.toMatch(/https?:|\*\*|iqair/);
    // 9,000 kg isn't a weigh-in.
    expect(body.proposedActions.map((item: { type: string }) => item.type)).toEqual(['log-water']);
    expect(body.proposedActions[0].payload).toMatchObject({ ml: 500 });
    expect(body.followUpQuestions).toEqual(['No treadmill here']);
    expect(body.memoryUpdates).toEqual([{ key: 'home_city', value: 'Lives in Lahore', kind: 'note' }]);
    expect(body.forget).toEqual(['old_job']);
    expect(body.sources).toEqual([{ title: 'Lahore air quality', url: 'https://www.iqair.com/x' }]);
  });

  it('asks Claude with search on, the person apart from the cached instructions', async () => {
    queue(CLAUDE, claude({}));
    await ask(request('hey'));
    const { body } = sent[0]!;
    expect(body.model).toBe('claude-opus-5-5');
    expect(body.tools[0]).toMatchObject({ name: 'web_search' });
    expect(body.output_config.effort).toBe('low');
    expect(body.system).toHaveLength(3);
    expect(body.system.map((part: { cache_control?: unknown }) => !!part.cache_control)).toEqual([true, true, false]);
    expect(body.system[0].text).not.toMatch(/\bSam\b/);
    expect(body.messages).toEqual([{ role: 'user', content: 'hey' }]);
  });

  it('uses the coach’s own model setting before the shared one', async () => {
    queue(CLAUDE, claude({}));
    vi.stubEnv('ANTHROPIC_MODEL', 'claude-sonnet-5-5');
    await ask(request('hey'));
    vi.stubEnv('ANTHROPIC_COACH_MODEL', 'claude-haiku-5-5');
    await ask(request('hey'));
    expect(sent.map((item) => item.body.model)).toEqual(['claude-sonnet-5-5', 'claude-haiku-5-5']);
  });

  it('speaks first without searching', async () => {
    queue(CLAUDE, claude({ messages: ['Morning Sam, bag packed?'] }));
    const body = await ask(request('Hey', { opening: true }));
    expect(body.message).toBe('Morning Sam, bag packed?');
    expect(sent[0]!.body.tools).toBeUndefined();
    expect(sent[0]!.body.system[2].text).toContain('you text first');
    expect(sent[0]!.body.messages.at(-1)).toEqual({ role: 'user', content: '[opened the chat]' });
  });

  it('picks a paused search back up', async () => {
    const paused = json({
      id: 'msg_0',
      type: 'message',
      role: 'assistant',
      model: 'claude-opus-5-5',
      stop_reason: 'pause_turn',
      content: [{ type: 'server_tool_use', id: 'srv_1', name: 'web_search', input: { query: 'x' } }],
      usage: { input_tokens: 1, output_tokens: 1 },
    });
    queue(CLAUDE, paused, claude({ messages: ['Clear and cool tonight.'] }));
    const body = await ask(request('weather?'));
    expect(body.message).toBe('Clear and cool tonight.');
    expect(sent).toHaveLength(2);
    expect(sent[1]!.body.messages.at(-1)).toMatchObject({ role: 'assistant', content: [{ type: 'server_tool_use' }] });
  });

  it('still answers when search is switched off for the account', async () => {
    queue(
      CLAUDE,
      json({ type: 'error', error: { type: 'invalid_request_error', message: 'Web search is not enabled for this organization.' } }, 400),
      claude({ messages: ['Not sure what it’s like out, have a look before you go.'] }),
    );
    const body = await ask(request('weather?'));
    expect(body.provider).toBe('anthropic');
    expect(sent[1]!.body.tools).toBeUndefined();
    expect(sent[1]!.body.system[2].text).toContain('can’t search');
  });

  it('declines in its own voice when the model refuses', async () => {
    queue(CLAUDE, json({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'refusal', content: [], usage: { input_tokens: 1, output_tokens: 0 } }));
    const body = await ask(request('something it won’t do'));
    expect(body.message).toContain('leave alone');
    expect(body.proposedActions).toEqual([]);
  });

  it('never lets a medicine dose through', async () => {
    queue(
      CLAUDE,
      claude({ messages: ['Take 500 mg of metformin with dinner.'], actions: [{ type: 'log-water', details: [{ name: 'ml', value: '250' }], foods: [], exercises: [] }] }),
    );
    const body = await ask(request('my sugar was high after lunch'));
    expect(body.message).not.toContain('500');
    expect(body.message).toContain('pharmacist');
    expect(body.safety.level).toBe('caution');
    expect(body.proposedActions).toEqual([]);
  });

  it('drops a meal swap with something they’re allergic to', async () => {
    const swap = (recipe: string) => ({
      type: 'adjust-diet',
      details: [{ name: 'weekday', value: 'Monday' }, { name: 'meal', value: 'Dinner' }, { name: 'recipe', value: recipe }, { name: 'servings', value: '1' }],
      foods: [],
      exercises: [],
    });
    const { RECIPES, recipeAllergens } = await import('@flex/fitness-engine');
    const fish = RECIPES.find((item) => recipeAllergens(item).some((allergen) => allergen.toLowerCase() === 'fish'));
    const safe = RECIPES.find((item) => !recipeAllergens(item).length);
    expect(fish && safe).toBeTruthy();
    queue(CLAUDE, claude({ actions: [swap(fish!.id), swap(safe!.id)] }));
    const body = await ask(request('change monday dinner'));
    expect(body.proposedActions.map((item: { payload: { recipeId: string } }) => item.payload.recipeId)).toEqual([safe!.id]);
  });

  it('answers a crisis itself, without any model', async () => {
    queue(CLAUDE, claude({}));
    const body = await ask(request('i want to kill myself'));
    expect(sent).toEqual([]);
    expect(body.provider).toBe('local');
    expect(body.safety.level).toBe('urgent');
    expect(body.message).toContain('0304 111 1741');
    expect(body.proposedActions).toEqual([]);
  });

  it('gives older apps one action they know', async () => {
    queue(
      CLAUDE,
      claude({
        actions: [
          { type: 'open-screen', details: [{ name: 'screen', value: 'diet-plan' }], foods: [], exercises: [] },
          { type: 'log-water', details: [{ name: 'ml', value: '250' }], foods: [], exercises: [] },
        ],
        quick_replies: ['One', 'Two'],
      }),
    );
    const { supportedActions: _, dossier: __, history: ___, clock: ____, ...old } = request('what’s for dinner');
    const body = await ask(old);
    expect(sent[0]!.body.output_config.format.schema.properties.actions.items.properties.type.enum).toEqual(['open-screen', 'adjust-session', 'adjust-diet']);
    expect(body.proposedActions).toHaveLength(1);
    expect(LEGACY_COACH_ACTIONS).toContain(body.proposedActions[0].type);
    expect(body.followUpQuestions).toEqual(['One']);
  });

  it('falls back to the second provider, then to what the app itself knows', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    queue(CLAUDE, json({ type: 'error', error: { type: 'authentication_error', message: 'no' } }, 401));
    queue(OPENAI, json({ choices: [{ message: { content: said({ messages: ['Evening. Dinner sorted?'] }) } }] }));
    const second = await ask(request('hey'));
    expect(second.provider).toBe('openai');
    expect(second.message).toBe('Evening. Dinner sorted?');
    expect(sent.at(-1)!.body.messages[0].content).toContain('can’t search');

    queue(OPENAI, json({}, 500));
    const own = await ask(request('what did i log'));
    expect(own.provider).toBe('local');
    expect(own.message).toContain('2 of 4');
    // Nothing a person wrote ends up in the server's log.
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain('what did i log');
  });
});
