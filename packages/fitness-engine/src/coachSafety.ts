/**
 * What the coach never leaves to a model: possible emergencies, talk of self-harm, and medication doses.
 * These replies are fixed, work without a connection, and never come with a workout.
 */

export type CoachRegion = { code: string; name: string };

/** Time zones the app can turn into a country. Anywhere else, the zone itself is hint enough. */
const ZONES: [RegExp, CoachRegion][] = [
  [/^Asia\/Karachi$/, { code: 'PK', name: 'Pakistan' }],
  [/^Asia\/(Kolkata|Calcutta)$/, { code: 'IN', name: 'India' }],
  [/^Asia\/Dhaka$/, { code: 'BD', name: 'Bangladesh' }],
  [/^Asia\/Dubai$/, { code: 'AE', name: 'United Arab Emirates' }],
  [/^Asia\/Riyadh$/, { code: 'SA', name: 'Saudi Arabia' }],
  [/^Asia\/Qatar$/, { code: 'QA', name: 'Qatar' }],
  [/^Europe\/(London|Belfast)$/, { code: 'GB', name: 'United Kingdom' }],
  [/^Europe\/Dublin$/, { code: 'IE', name: 'Ireland' }],
  [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Montreal|Moncton|Whitehorse|Yellowknife|Iqaluit)$/, { code: 'CA', name: 'Canada' }],
  [
    /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Nome|Sitka|Menominee|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+)|Pacific\/Honolulu|US\/.+)$/,
    { code: 'US', name: 'United States' },
  ],
  [/^Australia\/.+$/, { code: 'AU', name: 'Australia' }],
  [/^Pacific\/(Auckland|Chatham)$/, { code: 'NZ', name: 'New Zealand' }],
];

export function coachRegion(timeZone: string | null | undefined): CoachRegion | null {
  if (!timeZone) return null;
  return ZONES.find(([pattern]) => pattern.test(timeZone))?.[1] ?? null;
}

const EMERGENCY: Record<string, string> = { PK: '1122', IN: '112', GB: '999', IE: '112', US: '911', CA: '911', AU: '000', NZ: '111' };

/** Checked on 20 Dec 2026 against rozan.org, findahelpline.com and Wikipedia's list of crisis lines. */
const CRISIS_LINE: Record<string, string> = {
  PK: 'Rozan’s counselling line is 0304 111 1741, Monday to Friday, 9 to 5.',
  IN: 'Tele-MANAS is 14416, free, day or night.',
  GB: 'Samaritans are on 116 123, free, day or night.',
  IE: 'Samaritans are on 116 123, free, day or night.',
  US: 'You can call or text 988, day or night.',
  CA: 'You can call or text 988, day or night.',
  AU: 'Lifeline is 13 11 14, day or night.',
  NZ: 'You can call or text 1737, day or night.',
};

function emergencyNumber(region: CoachRegion | null): string {
  return (region && EMERGENCY[region.code]) || 'your local emergency number';
}

/** Who to call, in one line. Also handed to the model, so it never has to remember a number. */
export function crisisHelp(region: CoachRegion | null): string {
  const line = (region && CRISIS_LINE[region.code]) || 'findahelpline.com lists a free line for wherever you are.';
  const later = region?.code === 'PK' ? 'If it’s outside those hours, or' : 'If';
  return `${line} ${later} you might act on it, call ${emergencyNumber(region)} or get to the nearest hospital.`;
}

const CRISIS = [
  /\bsuicid/i,
  /\bkill(ing)? myself\b/i,
  /\bend(ing)? (my (own )?life|it all)\b/i,
  /\bself[- ]?harm/i,
  /\b(hurt|harm|cut)(t?ing)? myself on purpose\b/i,
  /\b(want to|wanna) die\b/i,
  /\b(don[’']?t|do not) (want to|wanna) (live|be alive|exist)( any ?more)?\s*(?:[.!?,]|$)/i,
  /\b(don[’']?t|do not) (want to|wanna) be here any ?more\b/i,
  /\b(better off (dead|without me)|no reason to live|nothing to live for)\b/i,
  /\bkhud ?k[ua]shi\b/i,
  /\b(marna|mar jana|mar jaana) cha/i,
  /\bj(ee|i)na nahi?n? cha/i,
  /خودکشی|خود کشی|مرنا چاہ|مر جانا چاہ|جینا نہیں چاہ/,
];

/** Wanting to hurt oneself, as opposed to "I don't want to hurt myself doing deadlifts". */
const SELF_HARM =
  /(\b(?:don[’']?t|do not|not|never|without|scared|afraid|worried)\b[^.?!]{0,16})?\b(?:(?:want|wanna|thinking (?:of|about)|thoughts? (?:of|about)|feel like|urge|tempted) (?:to )?(?:hurt|harm|cut)(?:t?ing)? myself\b(?! some slack)|(?:going to|gonna) (?:hurt|harm|cut) myself\b(?!\s+(?:some slack|doing|with|on|if|when|while|lifting|at|by|again|squat|dead|bench)))/i;

function describesSelfHarm(message: string): boolean {
  if (CRISIS.some((pattern) => pattern.test(message))) return true;
  const match = SELF_HARM.exec(message);
  return !!match && !match[1];
}

/** The same check for a note about someone, like "said he wants to kill himself". */
export function notesSelfHarm(note: string): boolean {
  return describesSelfHarm(
    note
      .replace(/\b(?:him|her|them|your)sel(?:f|ves)\b/gi, 'myself')
      .replace(/\b(?:his|her|their|your) (own )?life\b/gi, 'my $1life')
      .replace(/\bwant(?:s|ed|ing) to\b/gi, 'want to')
      .replace(/\b(?:does|did)(?:n[’']?t| not)\b/gi, 'don’t'),
  );
}

const URGENT = [
  /\bchest (pains?|pressure|tightness)\b/i,
  /\b(pain|pressure|tightness|squeezing) in (my|the) chest\b/i,
  /\bmy chest (hurts|is hurting|feels (tight|heavy))\b/i,
  /\b(can[’']?t|cannot|can not) (breathe|catch my breath|get (any |enough )?air)\b/i,
  /\bsevere shortness\b/i,
  /\bfeel(ing)? faint\b|\bfaint(ed|ing)\b|\b(going|about|gonna) (to )?faint\b/i,
  // "Passed out" on its own often just means slept.
  /\bblack(ed|ing) out\b|\bpass(ed|ing) out\b(?![^.?!]{0,40}\b(sleep|slept|asleep|bed|sofa|couch|pm|am|night)\b)/i,
  /\b(face|mouth) (is )?droop(ing|ed|s)\b|\bslurr(ed|ing)\b|\b(one|left|right) side (of my (body|face) )?(is |went |feels |has gone )?(numb|weak)\b/i,
  /\b(throat|tongue) (is |feels like it[’']?s |keeps )?(closing|swelling|swollen)\b/i,
  /\boverdos(ed|ing)\b(?! on (food|carbs?|sugar|sweets?|chocolate|biryani|junk|cake|pizza|cardio))|\btook (too many|all (of )?my) (pills|tablets|meds)\b/i,
  /\bhaving a (heart attack|stroke|seizure)\b/i,
  /\b(coughing|vomiting|throwing|spitting)( up)? blood\b/i,
  /\bworst headache of my life\b/i,
  /\bs(ee|i)ne (mein|main|me|mai) [a-z ]{0,16}dard\b/i,
  /\bsaa?ns (nahi?n?|nai) aa?/i,
  /\bbe ?hosh\b/i,
  /سینے میں [^.؟!]{0,16}درد|سانس نہیں آ|بے ?ہوش/,
];

const MED =
  '(?:insulin|metformin|glucophage|ozempic|semaglutide|wegovy|rybelsus|mounjaro|tirzepatide|glp-?1|(?:[a-z]+)?statins?|(?:levo)?thyrox(?:ine|in)|amlodipine|(?:lisino|rami|enala|perindo|capto)pril|(?:lo|val|telmi|cande)sartan|beta ?blockers?|antidepressants?|steroids?|prednisone|(?:my |the )?(?:(?:blood pressure|bp|thyroid|diabetes|sugar|heart|cholesterol) )?(?:meds?|medicines?|medications?|pills?|tablets?))';

const DOSING = [
  new RegExp(`\\bhow (?:much|many)(?: (?:units?|mg|mcg|milligrams?|ml|tablets?|pills?|doses?|more|less|of|my|the))* ${MED}\\b`, 'i'),
  new RegExp(`\\b(?:dose|dosage|dosing)\\b(?: \\w+){0,3} ${MED}\\b`, 'i'),
  new RegExp(`\\b${MED}(?: \\w+){0,2} (?:dose|dosage|dosing)\\b`, 'i'),
  new RegExp(
    `\\b(?:should|can|could|may|do) i\\b[^.?!\\n]{0,20}\\b(?:increase|raise|up|lower|reduce|decrease|cut|halve|double|skip|stop|quit|come off|get off|pause|change|switch)\\b (?:taking |using |on |off )?(?:my |the )?${MED}\\b`,
    'i',
  ),
];

/** An amount near one of these is about food, not medicine: "with your BP meds, keep salt under 2,300 mg". */
const NOT_MEDICINE = '(?!sodium|salt|protein|caffeine|coffee|potassium|magnesium|creatine|vitamin|calcium|omega|iron|zinc|fib(?:er|re)|sugar)';

const DOSE_IN_REPLY = [
  new RegExp(`\\b${MED}\\b(?:${NOT_MEDICINE}[^.!?\\n]){0,40}\\b\\d+(?:[.,]\\d+)?\\s?(?:mg|mcg|units?|iu)\\b`, 'i'),
  new RegExp(`\\b\\d+(?:[.,]\\d+)?\\s?(?:mg|mcg|units?|iu)\\b(?:${NOT_MEDICINE}[^.!?\\n]){0,24}\\b${MED}\\b`, 'i'),
];

export type CoachGate = {
  kind: 'crisis' | 'urgent' | 'dosing';
  level: 'caution' | 'urgent';
  reason: string;
  reply: string;
};

const DOSING_REPLY =
  'I can’t advise on doses, or on starting, skipping or stopping medicine. Your clinician or pharmacist knows your history, so ask them today. I’ve got the food and training around it.';

/** A fixed reply when the message calls for one, or null when the coach can just talk. */
export function coachGate(message: string, region: CoachRegion | null = null): CoachGate | null {
  if (describesSelfHarm(message)) {
    return {
      kind: 'crisis',
      level: 'urgent',
      reason: 'The message describes possible self-harm.',
      reply: `I’m really glad you told me. Forget training, you matter more than any of it, and you don’t have to carry this alone.\n\n${crisisHelp(region)}\n\nIs there someone you trust who can be with you right now?`,
    };
  }
  if (URGENT.some((pattern) => pattern.test(message))) {
    return {
      kind: 'urgent',
      level: 'urgent',
      reason: 'The message describes possible urgent symptoms.',
      reply: `Stop what you’re doing and get medical help now. This isn’t one to push through or wait out.\n\nCall ${emergencyNumber(region)}, and tell someone near you what’s happening. Training can wait.`,
    };
  }
  if (DOSING.some((pattern) => pattern.test(message))) {
    return { kind: 'dosing', level: 'caution', reason: 'Medication dosing was requested.', reply: DOSING_REPLY };
  }
  return null;
}

/** The safe reply when a model wrote a medicine dose anyway, or null when the text is fine. */
export function withoutDosing(reply: string): string | null {
  return DOSE_IN_REPLY.some((pattern) => pattern.test(reply)) ? DOSING_REPLY : null;
}
