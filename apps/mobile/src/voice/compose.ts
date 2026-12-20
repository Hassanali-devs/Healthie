import { pickTemplate, type History, type VoiceContext, type VoiceEvent, type VoicePriority, type VoiceVars } from './lines';
import { EVENTS, LIMITS, POOLS, TAILS, hasClip } from './pack/spec';

/* ---------- Building blocks: any value becomes recorded clips ---------- */

export function numberClips(value: number): string[] {
  const n = Math.min(999, Math.max(0, Math.round(value)));
  if (n <= 100) return [`n.${n}`];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return rest ? [`n.h${hundreds}`, `n.${rest}`] : [`n.h${hundreds}`];
}

/** One decimal place at most ("62 point 5"). */
export function decimalClips(value: number): string[] {
  const rounded = Math.round(value * 10) / 10;
  const whole = Math.floor(rounded);
  const tenth = Math.round((rounded - whole) * 10);
  return tenth ? [...numberClips(whole), 'w.point', `n.${tenth}`] : numberClips(whole);
}

export function durationClips(ms: number): string[] {
  const total = Math.max(1, Math.round(ms / 60_000));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const out: string[] = [];
  if (hours) out.push(...numberClips(hours), hours === 1 ? 'w.hour' : 'w.hours');
  if (hours && minutes) out.push('w.and');
  if (minutes || !hours) out.push(...numberClips(minutes), minutes === 1 ? 'w.minute' : 'w.minutes');
  return out;
}

/** "45 seconds" / "4 minutes" / "1 minute 30 seconds". */
export function secondsClips(total: number): string[] {
  const whole = Math.round(total);
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  const out: string[] = [];
  if (minutes) out.push(...numberClips(minutes), minutes === 1 ? 'w.minute' : 'w.minutes');
  if (seconds) out.push(...numberClips(seconds), 'w.seconds');
  return out;
}

/** "5 12" / "5 oh 5" / "5 flat". */
export function paceClips(secPerKm: number | null | undefined, word: 'w.pace' | 'w.averagePace' = 'w.pace'): string[] {
  if (secPerKm == null || !Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600) return [];
  const whole = Math.round(secPerKm);
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  const tail = seconds === 0 ? ['w.flat'] : seconds < 10 ? ['w.oh', `n.${seconds}`] : [`n.${seconds}`];
  return [...numberClips(minutes), ...tail, word];
}

export function distanceClips(meters: number, unit: 'km' | 'mi' = 'km'): string[] {
  const value = unit === 'mi' ? meters / 1609.344 : meters / 1000;
  const rounded = Math.round(value * 10) / 10;
  if (unit === 'mi') return [...decimalClips(rounded), rounded === 1 ? 'w.mile' : 'w.miles'];
  return [...decimalClips(rounded), rounded === 1 ? 'w.kilometer' : 'w.kilometers'];
}

function setOfClips(set?: number, total?: number): string[] {
  if (!set) return [];
  if (total && total <= LIMITS.maxSets && set <= total) return [`setOf.${set}.${total}`];
  return total ? ['w.set', ...numberClips(set), 'w.of', ...numberClips(total)] : ['w.set', ...numberClips(set)];
}

function setsClips(total?: number): string[] {
  if (!total) return [];
  return total <= LIMITS.maxSets ? [`sets.${total}`] : [...numberClips(total), 'w.sets'];
}

function targetClips(vars: VoiceVars): string[] {
  if (vars.hold) {
    const rounded = Math.round(vars.hold / 5) * 5;
    if (rounded === vars.hold && hasClip(`hold.${rounded}`)) return [`hold.${rounded}`];
    return ['w.holdFor', ...numberClips(vars.hold), 'w.seconds'];
  }
  const { repLow: low, repHigh: high } = vars;
  if (!low || !high) return [];
  if (hasClip(`target.${low}.${high}`)) return [`target.${low}.${high}`];
  return low === high ? [...numberClips(low), 'w.reps'] : [...numberClips(low), 'w.to', ...numberClips(high), 'w.reps'];
}

function restClips(seconds?: number): string[] {
  if (!seconds || seconds <= 0) return [];
  const snapped = Math.round(seconds / 15) * 15;
  if (Math.abs(snapped - seconds) <= 3 && hasClip(`rest.${snapped}`)) return [`rest.${snapped}`];
  return ['w.rest', ...numberClips(seconds), 'w.seconds'];
}

function exerciseClips(id?: string, next = false): string[] {
  const clip = id ? `${next ? 'next' : 'ex'}.${id}` : '';
  if (clip && hasClip(clip)) return [clip];
  return [next ? 'w.nextExercise' : 'w.thisExercise'];
}

function weightClips(weight?: number, unit?: 'metric' | 'imperial'): string[] {
  if (!weight || weight <= 0) return [];
  return [...decimalClips(weight), unit === 'imperial' ? 'w.pounds' : 'w.kilos'];
}

function loggedClips(vars: VoiceVars): string[] {
  const reps = vars.reps;
  if (!reps || reps <= 0) return [];
  if (vars.measure === 'seconds') {
    return reps % 5 === 0 && hasClip(`secs.${reps}`) ? [`secs.${reps}`] : [...numberClips(reps), 'w.seconds'];
  }
  return hasClip(`reps.${reps}`) ? [`reps.${reps}`] : [...numberClips(reps), 'w.reps'];
}

/* ---------- Fact clips per event ---------- */

function facts(event: VoiceEvent, ctx: VoiceContext): string[] {
  const v = ctx.vars ?? {};
  const flags = ctx.flags ?? [];
  switch (event) {
    case 'sessionStart':
      return [...(v.exerciseId ? ['w.firstUp', ...exerciseClips(v.exerciseId)] : []), ...setsClips(v.total)];
    case 'resume':
      return [...(v.exerciseId ? exerciseClips(v.exerciseId) : []), ...setOfClips(v.set, v.total)];
    case 'setStart':
      return [...setOfClips(v.set, v.total), ...targetClips(v)];
    case 'setLogged': {
      const out = flags.includes('beatTarget') || flags.includes('hitTarget') ? loggedClips(v) : [];
      if (flags.includes('weightUp')) out.push(...weightClips(v.weight, v.unit));
      return out;
    }
    case 'restStart':
      return [...restClips(v.rest), ...(flags.includes('nextExercise') ? exerciseClips(v.nextExerciseId, true) : [])];
    case 'rest10s':
      return flags.includes('nextExercise') ? exerciseClips(v.nextExerciseId, true) : [];
    case 'restGo':
      return [...(flags.includes('firstSet') && v.exerciseId ? exerciseClips(v.exerciseId) : []), ...setOfClips(v.set, v.total)];
    case 'exerciseChange':
      return [...exerciseClips(v.exerciseId, true), ...setsClips(v.total)];
    case 'exerciseSwapped':
      return exerciseClips(v.exerciseId);
    case 'sessionFinish':
      return v.sets ? [...numberClips(v.sets), 'w.setsInBooks'] : [];
    case 'runStart':
      if (!v.goalKind || !v.goalValue) return [];
      return ['w.goal', ...(v.goalKind === 'distance' ? distanceClips(v.goalValue * 1000, v.distanceUnit ?? 'km') : durationClips(v.goalValue * 60_000))];
    case 'runResume':
      return v.distanceM && v.distanceM > 100 ? [...distanceClips(v.distanceM, v.distanceUnit ?? 'km'), 'w.soFar'] : [];
    case 'kmSplit':
      if (!v.km) return [];
      if ((v.distanceUnit ?? 'km') === 'mi') {
        return [...(v.km <= LIMITS.kmClips ? [`mi.${v.km}`] : ['w.mileWord', ...numberClips(v.km)]), ...paceClips(v.splitPace)];
      }
      return [...(v.km <= LIMITS.kmClips ? [`km.${v.km}`] : ['w.kilometerWord', ...numberClips(v.km)]), ...paceClips(v.splitPace)];
    case 'timeMilestone':
      return v.timeMs ? durationClips(v.timeMs) : [];
    case 'goalHalfway':
      if (v.leftM) return [...distanceClips(v.leftM, v.distanceUnit ?? 'km'), 'w.toGo'];
      if (v.leftMs) return [...durationClips(v.leftMs), 'w.toGo'];
      return [];
    case 'runPhase': {
      if (flags.includes('brief')) return [];
      const out = v.phaseSec ? secondsClips(v.phaseSec) : [];
      if (v.beltSpeed) out.push('w.speed', ...decimalClips(v.beltSpeed));
      if (v.beltSpeed && v.beltIncline != null) out.push('w.incline', ...decimalClips(v.beltIncline));
      return out;
    }
    case 'runFinish': {
      const out: string[] = [];
      if (v.distanceM && v.distanceM > 50) out.push(...distanceClips(v.distanceM, v.distanceUnit ?? 'km'), 'w.in');
      if (v.timeMs) out.push(...durationClips(v.timeMs));
      out.push(...paceClips(v.avgPace, 'w.averagePace'));
      return out;
    }
    default:
      return [];
  }
}

/* ---------- Composition ---------- */

export type Composed = { clips: string[]; priority: VoicePriority; used: { key: string; id: string; cap: number }[] };

/**
 * Builds the clip sequence for an event: recorded fact phrases plus one rotated sentence.
 * Returns null when the event is hype-only and hype is off, or there is nothing to say.
 */
export function composeClips(
  event: VoiceEvent,
  ctx: VoiceContext,
  history: History,
  opts: { hype: boolean; rand?: () => number; tailChance?: number } = { hype: true },
): Composed | null {
  const spec = EVENTS[event];
  if (!spec) return null;
  if (spec.kind === 'hype' && !opts.hype) return null;
  const rand = opts.rand ?? Math.random;
  const used: Composed['used'] = [];

  const templates = POOLS[event].filter((template) => opts.hype || spec.pool === 'essential' || template.if?.length);
  let sentence = pickTemplate(templates, ctx, history[event] ?? [], rand);
  // A generic hype sentence is optional on fact-led events; flagged ones always carry information.
  if (sentence && spec.order === 'factFirst' && spec.pool === 'hype' && !sentence.if?.length && rand() >= 0.6) sentence = null;
  if (sentence) used.push({ key: event, id: sentence.id, cap: POOLS[event].length });

  let tail: string | null = null;
  if (!sentence && spec.tails && opts.hype && rand() < (opts.tailChance ?? 0.5)) {
    const pick = pickTemplate(TAILS, ctx, history.tail ?? [], rand);
    if (pick) {
      tail = pick.id;
      used.push({ key: 'tail', id: pick.id, cap: TAILS.length });
    }
  }

  const fact = facts(event, ctx);
  const words = sentence ? [sentence.id] : [];
  const clips = spec.order === 'poolFirst' ? [...words, ...fact] : [...fact, ...words];
  if (tail) clips.push(tail);
  const playable = clips.filter(hasClip);
  if (!playable.length) return null;
  return { clips: playable, priority: spec.priority, used };
}
