import type { Profile } from './db';

export const INTAKE_BRIEF_KEY = 'intake_brief';

const ALLERGENS = ['dairy', 'gluten', 'eggs', 'fish', 'nuts', 'soy'] as const;
const LIMITS = ['knee', 'back', 'shoulder', 'wrist'] as const;

const ALLERGEN_WORDS: Record<(typeof ALLERGENS)[number], RegExp> = {
  dairy: /\b(dairy|milk|lactose)\b/i,
  gluten: /\b(gluten|wheat)\b/i,
  eggs: /\b(eggs?)\b/i,
  fish: /\b(fish|seafood)\b/i,
  nuts: /\b(nuts?|peanuts?|tree nuts?)\b/i,
  soy: /\bsoy\b/i,
};

const ALLERGEN_FREE: Record<(typeof ALLERGENS)[number], RegExp> = {
  dairy: /\b(dairy|lactose)[- ]free\b/i,
  gluten: /\bgluten[- ]free\b/i,
  eggs: /\begg[- ]free\b/i,
  fish: /\bfish[- ]free\b/i,
  nuts: /\bnut[- ]free\b/i,
  soy: /\bsoy[- ]free\b/i,
};

const AVOID =
  /\b(allerg(?:y|ies|ic)|intoleran(?:t|ce)|avoid|cannot eat|can't eat|can not eat|don't eat|do not eat|no|without)\b/i;

const LIMIT_WORDS: Record<(typeof LIMITS)[number], RegExp> = {
  knee: /\bknees?\b/i,
  back: /\b(lower back|back pain|bad back|sore back)\b/i,
  shoulder: /\bshoulders?\b/i,
  wrist: /\bwrists?\b/i,
};

const LIMIT_CONTEXT = /\b(pain|hurt|injur(?:y|ed)|avoid|bad|issue|problem|sore|protect|careful|ache)\b/i;

export type IntakeBriefHints = {
  allergens: string[];
  limitationTags: string[];
  dietPattern: string | null;
};

function avoided(text: string, words: RegExp, free: RegExp): boolean {
  if (free.test(text)) return true;
  if (!words.test(text) || !AVOID.test(text)) return false;
  return true;
}

function limited(text: string, words: RegExp): boolean {
  if (!words.test(text)) return false;
  return LIMIT_CONTEXT.test(text) || /\b(bad|sore)\s+(knees?|shoulders?|wrists?)\b/i.test(text) || words === LIMIT_WORDS.back;
}

/** Map a free-form coach note onto constraints the plan engines already understand. */
export function readIntakeBrief(text: string): IntakeBriefHints {
  const note = text.trim();
  if (!note) return { allergens: [], limitationTags: [], dietPattern: null };

  const allergens = ALLERGENS.filter((id) => avoided(note, ALLERGEN_WORDS[id], ALLERGEN_FREE[id]));
  const limitationTags = LIMITS.filter((id) => limited(note, LIMIT_WORDS[id]));

  let dietPattern: string | null = null;
  if (/\bhalal\b/i.test(note)) dietPattern = 'halal';
  else if (/\b(vegetarian|vegan|veggie)\b/i.test(note)) dietPattern = 'vegetarian';

  return { allergens: [...allergens], limitationTags: [...limitationTags], dietPattern };
}

function unsetPattern(pattern: string): boolean {
  const value = pattern.trim().toLowerCase();
  return !value || value === 'no preference';
}

/** Add engine-supported hints from the brief. Existing choices stay in place. */
export function applyIntakeBrief(profile: Profile, text: string): Profile {
  const hints = readIntakeBrief(text);
  const allergens = [...profile.allergens];
  for (const item of hints.allergens) {
    if (!allergens.includes(item)) allergens.push(item);
  }
  const limitationTags = [...profile.limitationTags];
  for (const item of hints.limitationTags) {
    if (!limitationTags.includes(item)) limitationTags.push(item);
  }
  const dietPattern =
    hints.dietPattern && unsetPattern(profile.dietPattern) ? hints.dietPattern : profile.dietPattern;
  return { ...profile, allergens, limitationTags, dietPattern };
}
