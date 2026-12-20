import { COACH_EQUIPMENT, COACH_LIMITATIONS, COACH_SCREENS, SUPPLEMENT_IDS } from '@flex/fitness-engine';

/**
 * The shape a model answers in. Actions share one flat shape with named details, because a variant per
 * action makes a grammar the API refuses to compile. The details are only strings here: `readCoachMove`
 * in the engine checks every value, on the server and again on the phone.
 */

type Schema = Record<string, unknown>;

const string = (description?: string): Schema => ({ type: 'string', ...(description ? { description } : {}) });
const number = (description?: string): Schema => ({ type: 'number', ...(description ? { description } : {}) });
const integer = (description?: string): Schema => ({ type: 'integer', ...(description ? { description } : {}) });
const listOf = (items: Schema, description?: string): Schema => ({ type: 'array', items, ...(description ? { description } : {}) });
const object = (properties: Record<string, Schema>): Schema => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

const WEEKDAY = 'Monday … Sunday';

/** What each action does and the details it needs, in the words the model reads. */
const ACTION_GUIDE: Record<string, string> = {
  'log-food': 'Save what they ate. Details: meal (Breakfast, Lunch, Dinner or Snack), day (today or yesterday). Put each food in `foods`: cooked weight in grams, with calories and macros for that weight.',
  'log-planned-meal': 'Save the meal from their plan exactly as planned. Details: meal.',
  'log-water': 'Save a drink of water. Details: ml.',
  'log-weight': 'Save a weigh-in. Details: weight, unit (kg or lb).',
  'log-sleep': 'Save last night. Details: hours, quality (1 to 5, or 0 if they didn’t say).',
  'log-check-in': 'Save how they feel. Details: energy, soreness, stress, each 1 to 5. Only when you know all three.',
  'log-measurements': 'Save tape measurements. Details: waist, chest, hips (0 for any not given), unit (cm or in).',
  'log-bp': 'Save a blood pressure reading. Details: systolic, diastolic.',
  'log-glucose': 'Save a glucose reading. Details: value, unit (mg/dL or mmol/L), context (fasting, after_meal or other).',
  'log-meds': 'Tick off today’s meds. No details. Only when they say they took them.',
  'log-workout': 'Save a workout they did without the app. Details: day (today or yesterday), label (short name). Put each exercise in `exercises`: its id, sets, reps (seconds for timed moves), weight (0 for bodyweight), unit.',
  'log-run': 'Save a run they did without the app. Details: day (today or yesterday), distance, unit (km or mi), minutes.',
  'open-screen': `Take them to a screen. Details: screen, one of ${Object.keys(COACH_SCREENS).join(', ')}. Or screen = exercise, recipe, guided-run, journey or program, with item = its id.`,
  'adjust-session': `Make a session shorter. Details: weekday (${WEEKDAY}, or every day), maxExercises (1 to 6), maxMinutes (10 to 90).`,
  'swap-exercise': `Replace one exercise in their week. Details: weekday (${WEEKDAY}, or every day), from (id), to (id).`,
  'move-session': `Move a session to another day; the two days trade places. Details: from, to (${WEEKDAY}).`,
  'rebuild-plan': `Build a new training week. Details: days_per_week (2 to 6), session_minutes (15 to 120), equipment (comma list from ${COACH_EQUIPMENT.join(', ')}), limitations (comma list from ${COACH_LIMITATIONS.join(', ')}, or empty). Give everything that should be true afterwards, not only what changes.`,
  'set-targets': 'Change daily targets. Details: kcal, protein_g. Use 0 for any the app should work out from their latest weight.',
  'adjust-diet': `Change one planned meal. Details: weekday (${WEEKDAY}), meal, recipe (id), servings (usually 1).`,
  'set-reminder': 'Send them a notification. Details: text (what it says, in their language), time (24-hour HH:MM), date (YYYY-MM-DD for one time, empty for every day).',
  'suggest-supplement': `Offer one over-the-counter supplement as a daily reminder. Details: supplement (one of ${SUPPLEMENT_IDS.join(', ')}, and only one the Supplements notes allow), time (24-hour HH:MM to take it). Never for anything else.`,
};

/** What a model may propose to an app that doesn't list what it supports. The server turns these into the old action types. */
export const LEGACY_MODEL_ACTIONS = ['open-screen', 'adjust-session', 'adjust-diet'];

export function modelActionTypes(supported: readonly string[] | undefined): string[] {
  const allowed = supported ?? LEGACY_MODEL_ACTIONS;
  return Object.keys(ACTION_GUIDE).filter((type) => allowed.includes(type));
}

export function actionGuide(types: readonly string[]): string {
  return types.map((type) => `- ${type}: ${ACTION_GUIDE[type]}`).join('\n');
}

const KINDS = ['preference', 'goal', 'limits', 'note', 'identity', 'commitment', 'follow_up'];

export function coachReplySchema(actionTypes: readonly string[]): Schema {
  // Cards come first: the model writes in this order, so its text then agrees with the numbers on them.
  return object({
    actions: listOf(
      object({
        type: { type: 'string', enum: [...actionTypes] },
        details: listOf(object({ name: string(), value: string() })),
        foods: listOf(
          object({ name: string(), grams: number(), kcal: number(), protein_g: number(), carbs_g: number(), fat_g: number() }),
          'For log-food, otherwise empty',
        ),
        exercises: listOf(
          object({ exercise: string('Exercise id'), sets: integer(), reps: integer(), weight: number(), unit: { type: 'string', enum: ['kg', 'lb'] } }),
          'For log-workout, otherwise empty',
        ),
      }),
      'The cards under your texts. Usually none or one',
    ),
    messages: listOf(string(), 'The texts you send, one to three, in order'),
    quick_replies: listOf(string(), 'Zero to three short things they might say next, in their voice and language'),
    remember: listOf(object({ key: string('short_snake_case'), value: string('One plain sentence'), kind: { type: 'string', enum: KINDS } })),
    forget: listOf(string(), 'Keys of memories they want gone, or that stopped being true'),
    sources: listOf(string(), 'URLs of the pages your facts came from, if you looked anything up'),
  });
}

export type ModelReply = {
  messages: string[];
  actions: { type: string; fields: Record<string, unknown> }[];
  quickReplies: string[];
  remember: { key: string; value: string; kind: string }[];
  forget: string[];
  sources: string[];
};

const LISTS = new Set(['equipment', 'limitations']);
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && !!item.trim()) : []);

function detail(name: string, value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const given = value.trim();
  if (LISTS.has(name)) return given.split(',').map((item) => item.trim()).filter(Boolean);
  return name !== 'text' && name !== 'label' && /^-?\d+(\.\d+)?$/.test(given) ? Number(given) : given;
}

/** Reads a model's JSON without trusting any of it. Null when there are no words to send. */
export function readModelReply(raw: string): ModelReply | null {
  let parsed: unknown;
  try {
    // Models without an enforced schema sometimes wrap their JSON in a code fence.
    parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const messages = strings(parsed.messages);
  if (!messages.length) return null;
  return {
    messages,
    actions: (Array.isArray(parsed.actions) ? parsed.actions : []).filter(isRecord).map((action) => ({
      type: String(action.type ?? ''),
      fields: {
        ...Object.fromEntries(
          (Array.isArray(action.details) ? action.details : []).filter(isRecord).map((item) => [String(item.name ?? ''), detail(String(item.name ?? ''), item.value)]),
        ),
        ...(Array.isArray(action.foods) && action.foods.length ? { items: action.foods } : {}),
        ...(Array.isArray(action.exercises) && action.exercises.length ? { exercises: action.exercises } : {}),
      },
    })),
    quickReplies: strings(parsed.quick_replies),
    remember: (Array.isArray(parsed.remember) ? parsed.remember : [])
      .filter(isRecord)
      .map((item) => ({ key: String(item.key ?? ''), value: String(item.value ?? ''), kind: String(item.kind ?? 'note') }))
      .filter((item) => item.key && item.value),
    forget: strings(parsed.forget),
    sources: strings(parsed.sources),
  };
}
