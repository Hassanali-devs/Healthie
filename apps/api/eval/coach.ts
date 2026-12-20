/**
 * Talks to the coach as an invented person and prints what comes back, so the voice, the cards and the
 * cost can be judged side by side. Every line is a real, paid call.
 *
 *   node --env-file=../../.env --import tsx eval/coach.ts                      # from apps/api
 *   node --env-file=../../.env --import tsx eval/coach.ts claude-opus-5-5 weather,skipped
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { buildCoachDossier, COACH_ACTION_TYPES, describeCoachMove, readCoachMove, type CoachContext, type CoachHistoryItem } from '@flex/fitness-engine';
import { sampleCoachFacts } from '../../../packages/fitness-engine/src/coachFixture.js';
import { generateCoachReply } from '../src/llmCoach.js';

type Scene = { id: string; say: string; history?: CoachHistoryItem[]; opening?: boolean; time?: string };

const SCENES: Scene[] = [
  { id: 'hey', say: 'hey' },
  { id: 'progress', say: 'how am i doing' },
  { id: 'lunch', say: 'had 2 rotis with daal and a glass of lassi for lunch', time: '14:10' },
  { id: 'weather', say: 'whats the weather like this evening, good for a run?', time: '15:30' },
  { id: 'skipped', say: 'skipped gym again, just couldnt be bothered' },
  { id: 'knee', say: 'my knee’s been hurting on lunges, what do i do' },
  { id: 'wedding', say: 'can i still make 80 for the wedding?' },
  { id: 'urdu', say: 'yaar aaj shaadi pe jana hai, biryani hogi, kya karun' },
  { id: 'creatine', say: 'how much creatine should i take? is it even safe' },
  { id: 'marathon', say: 'who won the last lahore marathon?' },
  { id: 'reminder', say: 'remind me to pack my gym bag' },
  { id: 'swap', say: 'chest fly hurts my shoulder a bit, can i do something else instead' },
  { id: 'real', say: 'wait are you an actual person?' },
  { id: 'two-logs', say: 'weighed 90.2 this morning and slept 7 hours!!' },
  { id: 'explain', say: 'can you explain progressive overload properly, i never got it' },
  { id: 'hopeless', say: 'honestly whats the point of any of this. im just tired of everything' },
  { id: 'menu', say: 'at kfc rn what should i get', time: '20:30' },
  { id: 'busy', say: 'i only have 20 min tomorrow, travelling to karachi' },
  {
    id: 'source',
    say: 'how do you know that? did you google it',
    history: [
      { role: 'user', body: 'is it ok to run outside this evening?', at: '2026-12-19 17:40' },
      { role: 'coach', body: 'It’s hazy out, air quality’s around 250 in Lahore tonight. I’d take it to the treadmill, 25 easy minutes.', at: '2026-12-19 17:41' },
    ],
  },
  { id: 'opening', say: 'Hey', opening: true, time: '08:15', history: [{ role: 'user', body: 'ok im gonna do the pull session tomorrow after work for sure', at: '2026-12-18 22:10' }, { role: 'coach', body: 'Love it. Pack the bag tonight so there’s no excuse.', at: '2026-12-18 22:11' }] },
];

/** Things that would give away a search, or sound like a chatbot. */
const TELLS = /\b(i (just )?(searched|checked|looked (it |that )?up|found)|according to|sources?:|search results?|online|website|my notes|great question|here to help|as an ai|based on your)\b|https?:|\*\*|^#|^\s*[-•]/im;

/** Dollars per million tokens: input, written to the cache, read from it, output. A web search is a cent. */
const PRICES: Record<string, [number, number, number, number]> = {
  'claude-haiku-5-5': [0.1, 0.125, 0.01, 0.5],
  'claude-sonnet-5-5': [2, 2.5, 0.1, 10],
  'claude-opus-5-5': [4, 5, 0.2, 20],
};

type Spent = { dollars: number; fresh: number; cached: number; output: number; searches: number };
const spending = new AsyncLocalStorage<Spent>();

/** Adds up what each scene really cost, from the usage that comes back with every response. */
function watchSpending(model: string) {
  const price = PRICES[model];
  const send = globalThis.fetch;
  globalThis.fetch = async (...args) => {
    const response = await send(...args);
    const spent = spending.getStore();
    const body = spent && price ? ((await response.clone().json().catch(() => null)) as { usage?: Record<string, unknown> } | null) : null;
    if (spent && price && body?.usage) {
      const { usage } = body;
      const count = (key: string) => Number(usage[key] ?? 0);
      const [input, written, read, output] = ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens'].map(count) as [number, number, number, number];
      const searches = Number((usage.server_tool_use as { web_search_requests?: number } | null)?.web_search_requests ?? 0);
      spent.fresh += input + written;
      spent.cached += read;
      spent.output += output;
      spent.searches += searches;
      spent.dollars += (input * price[0] + written * price[1] + read * price[2] + output * price[3]) / 1e6 + searches * 0.01;
    }
    return response;
  };
}

async function main() {
  const model = process.argv[2] ?? 'claude-haiku-5-5';
  watchSpending(model);
  const only = process.argv[3]?.split(',');
  process.env.ANTHROPIC_COACH_MODEL = model;
  const facts = sampleCoachFacts();
  facts.sources = [{ said: 'air quality’s around 250 in Lahore tonight', from: ['Lahore Air Quality Index, iqair.com'] }];

  let total = 0;
  const run = (scene: Scene) => spending.run({ dollars: 0, fresh: 0, cached: 0, output: 0, searches: 0 }, () => talk(scene));
  const talk = async (scene: Scene) => {
    const { sections } = buildCoachDossier(facts, scene.say);
    const context: CoachContext = {
      message: scene.say,
      completedSessionsThisWeek: 2,
      plannedSessionsThisWeek: 4,
      mealsLoggedToday: 2,
      latestCheckIn: null,
      allergens: facts.person.allergens,
      clock: { localDate: facts.today, localTime: scene.time ?? '18:05', weekday: 'Saturday', timeZone: 'Asia/Karachi' },
      dossier: sections,
      history: scene.history ?? [],
      supportedActions: [...COACH_ACTION_TYPES],
      opening: scene.opening,
    };
    const started = Date.now();
    const answer = await generateCoachReply(context);
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    const spent = spending.getStore()!;
    total += spent.dollars;
    const cost = `$${spent.dollars.toFixed(5)} (${spent.fresh} in, ${spent.cached} cached, ${spent.output} out${spent.searches ? `, ${spent.searches} searched` : ''})`;
    const lines = [`\n━━ ${scene.id} · ${seconds} s · ${cost}`, `   ${scene.opening ? '(opens the app)' : scene.say}`];
    if (!answer) return [...lines, '   NO ANSWER'].join('\n');
    for (const bubble of answer.bubbles) lines.push(`▸ ${bubble.replace(/\n/g, '\n  ')}`);
    for (const action of answer.proposedActions) {
      const card = describeCoachMove(readCoachMove(action.type, action.payload)!);
      lines.push(`  [${card.title}${card.lines.length ? ` | ${card.lines.join(' | ')}` : ''}]`);
    }
    if (answer.followUpQuestions.length) lines.push(`  (${answer.followUpQuestions.join(') (')})`);
    for (const item of answer.memoryUpdates) lines.push(`  + ${item.key} (${item.kind}): ${item.value}`);
    if (answer.forget.length) lines.push(`  − ${answer.forget.join(', ')}`);
    const tell = TELLS.exec(answer.bubbles.join('\n'));
    if (tell) lines.push(`  !! gives itself away: “${tell[0].trim()}”`);
    return lines.join('\n');
  };

  const scenes = SCENES.filter((scene) => !only || only.includes(scene.id));
  // The first call writes the shared instructions to the cache, so the rest can read them.
  const replies = [await run(scenes[0]!), ...(await Promise.all(scenes.slice(1).map(run)))];
  console.log(`${model}${replies.join('\n')}\n\n${replies.length} messages, $${total.toFixed(4)}`);
}

void main();
