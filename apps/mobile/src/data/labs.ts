import {
  SUPPLEMENTS,
  addDays,
  doctorNotes,
  labFlag,
  labName,
  supplementAdvice,
  type LabMarkerId,
  type LabValue,
  type SupplementAnswers,
  type SupplementInput,
} from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { createId } from './auth';
import { addDecision, listDecisions } from './coachCare';
import type { CoachCard } from './coachChat';
import { todayISO } from './dates';
import { averageSleepHours, getTargets, listMeals, type Profile } from './db';
import type { ReadReport } from './labReportClient';

type Db = SQLite.SQLiteDatabase;
export type Labs = Partial<Record<LabMarkerId, LabValue>>;

/* Reports and results ------------------------------------------------------------------------ */

/** Keeps the values read off a report. The file itself stays where it was on the phone. */
export async function saveLabReport(db: Db, userId: string, report: ReadReport, kind: 'photo' | 'pdf'): Promise<string> {
  const id = createId();
  const takenOn = report.takenOn && /^\d{4}-\d{2}-\d{2}$/.test(report.takenOn) ? report.takenOn : todayISO();
  const now = new Date().toISOString();
  const summary = report.markers.map((item) => `${item.marker} ${item.value} ${item.unit}`).join(', ');
  await db.runAsync(
    'INSERT INTO lab_reports (id, user_id, local_uri, kind, taken_on, summary, created_at) VALUES (?, ?, NULL, ?, ?, ?, ?)',
    id,
    userId,
    kind,
    takenOn,
    summary,
    now,
  );
  for (const item of report.markers) {
    await db.runAsync(
      'INSERT INTO lab_results (id, user_id, report_id, marker, value, unit, ref_low, ref_high, flag, taken_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      createId(),
      userId,
      id,
      item.marker,
      item.value,
      item.unit,
      item.refLow,
      item.refHigh,
      item.flag,
      takenOn,
      now,
    );
  }
  return id;
}

/** The newest value of each marker. */
export async function latestLabs(db: Db, userId: string): Promise<Labs> {
  const rows = await db.getAllAsync<{ marker: string; value: number; unit: string; ref_low: number | null; ref_high: number | null; flag: string | null }>(
    'SELECT marker, value, unit, ref_low, ref_high, flag FROM lab_results WHERE user_id = ? ORDER BY taken_on DESC, created_at DESC',
    userId,
  );
  const labs: Labs = {};
  for (const row of rows) {
    const marker = row.marker as LabMarkerId;
    if (labs[marker]) continue;
    const flag = row.flag === 'low' || row.flag === 'high' || row.flag === 'normal' ? row.flag : null;
    labs[marker] = { value: row.value, unit: row.unit, refLow: row.ref_low, refHigh: row.ref_high, flag };
  }
  return labs;
}

export type LabReportRow = { id: string; kind: string; takenOn: string; markers: number; createdAt: string };

export async function listLabReports(db: Db, userId: string): Promise<LabReportRow[]> {
  const rows = await db.getAllAsync<{ id: string; kind: string; taken_on: string; created_at: string; markers: number }>(
    `SELECT r.id, r.kind, r.taken_on, r.created_at, (SELECT COUNT(*) FROM lab_results v WHERE v.report_id = r.id) AS markers
     FROM lab_reports r WHERE r.user_id = ? ORDER BY r.taken_on DESC, r.created_at DESC`,
    userId,
  );
  return rows.map((row) => ({ id: row.id, kind: row.kind, takenOn: row.taken_on, markers: row.markers, createdAt: row.created_at }));
}

export async function deleteLabReport(db: Db, userId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM lab_results WHERE user_id = ? AND report_id = ?', userId, id);
  await db.runAsync('DELETE FROM lab_reports WHERE user_id = ? AND id = ?', userId, id);
}

/* Health answers before supplements ---------------------------------------------------------- */

export async function getSupplementAnswers(db: Db, userId: string): Promise<SupplementAnswers> {
  const row = await db.getFirstAsync<{ answers_json: string }>('SELECT answers_json FROM supplement_answers WHERE user_id = ?', userId);
  try {
    return row ? (JSON.parse(row.answers_json) as SupplementAnswers) : {};
  } catch {
    return {};
  }
}

export async function saveSupplementAnswers(db: Db, userId: string, answers: SupplementAnswers): Promise<void> {
  await db.runAsync(
    `INSERT INTO supplement_answers (user_id, answers_json, answered_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET answers_json = excluded.answers_json, answered_at = excluded.answered_at`,
    userId,
    JSON.stringify(answers),
    new Date().toISOString(),
  );
}

/** Everything the supplement rules read, from the profile, the reports and the last two weeks of logs. */
export async function supplementInputFor(db: Db, userId: string, profile: Profile): Promise<SupplementInput> {
  const today = todayISO();
  const from = addDays(today, -13);
  const [answers, labs, targets, meals, sleep] = await Promise.all([
    getSupplementAnswers(db, userId),
    latestLabs(db, userId),
    getTargets(db, userId),
    listMeals(db, userId, from, today),
    averageSleepHours(db, userId, from, today),
  ]);
  const protein = new Map<string, number>();
  for (const meal of meals) protein.set(meal.localDate, (protein.get(meal.localDate) ?? 0) + meal.proteinG);
  const loggedDays = [...protein.values()];
  const proteinShortShare =
    targets?.proteinG && loggedDays.length >= 4 ? loggedDays.filter((grams) => grams < targets.proteinG! * 0.8).length / loggedDays.length : undefined;
  return {
    ageYears: profile.ageYears ?? null,
    answers,
    medications: profile.medications.flatMap((item) => [item.id, item.name]),
    allergens: profile.allergens,
    dietPattern: profile.dietPattern,
    goal: profile.goal,
    labs,
    habits: {
      proteinShortShare,
      lowCalorieTarget: targets?.kcal != null && targets.kcal < 1500,
      poorSleep: sleep !== null && sleep < 6,
    },
  };
}

/** The supplements this person may be offered right now. Anything else the coach proposes is dropped. */
export async function allowedSupplements(db: Db, userId: string, profile: Profile): Promise<string[]> {
  const advice = supplementAdvice(await supplementInputFor(db, userId, profile));
  const declined = await declinedSupplements(db, userId);
  return advice.picks.map((item) => item.id).filter((id) => !declined.has(id));
}

/* What the coach says about a report --------------------------------------------------------- */

function shown(lab: LabValue): string {
  const range = lab.refLow !== null && lab.refHigh !== null ? ` (lab range ${lab.refLow}–${lab.refHigh})` : '';
  return `${lab.value} ${lab.unit}${range}`;
}

/** Plain words for each value, out-of-range ones first, then what to take to the doctor. */
export function reportTexts(report: ReadReport): string[] {
  if (!report.isLabReport) return ['That doesn’t look like a blood test report to me. Send a photo or PDF of the page with the results.'];
  if (!report.markers.length) return ['I couldn’t find any of the values I know on that report. A clearer photo of the results page usually does it.'];
  const labs: Labs = {};
  for (const item of report.markers) labs[item.marker] = item;
  const entries = Object.entries(labs) as [LabMarkerId, LabValue][];
  const off = entries.filter(([, lab]) => labFlag(lab) === 'low' || labFlag(lab) === 'high');
  const fine = entries.filter(([, lab]) => !off.some(([, other]) => other === lab));
  const texts: string[] = [];
  const when = report.takenOn ? ` from ${report.takenOn}` : '';
  texts.push(`I’ve read your report${when}. I found ${entries.length} value${entries.length === 1 ? '' : 's'} I can use.`);
  if (fine.length) texts.push(`In range: ${fine.map(([marker, lab]) => `${labName(marker)} ${shown(lab)}`).join('; ')}.`);
  const notes = doctorNotes(labs);
  if (notes.length) texts.push(notes.join('\n\n'));
  if (off.some(([marker]) => marker === 'hba1c' || marker === 'fasting_glucose')) {
    texts.push('I’ve made your meals carb-aware, so your blood sugar gets steadier days. You can undo that in the chat.');
  }
  texts.push('I’m a coach, not a doctor, so I read these to fit your plan, never to diagnose anything.');
  return texts;
}

/* Supplement cards --------------------------------------------------------------------------- */

const SUPPLEMENT_RULE = 'supplement';

/** Suggestion cards for what the rules allow and the coach hasn't offered before. */
export async function supplementCards(db: Db, userId: string, profile: Profile): Promise<CoachCard[]> {
  const input = await supplementInputFor(db, userId, profile);
  const advice = supplementAdvice(input);
  const offered = await offeredSupplements(db, userId);
  const cards: CoachCard[] = [];
  for (const item of advice.picks.filter((pick) => !offered.has(pick.id)).slice(0, 3)) {
    const id = createId();
    await addDecision(db, userId, {
      id,
      rule: SUPPLEMENT_RULE,
      area: 'health',
      key: `supplement:${item.id}`,
      reason: item.why,
      seen: { supplement: item.id },
      change: null,
      status: 'suggested',
    });
    cards.push({
      id: createId(),
      type: 'suggest-supplement',
      title: `Add ${SUPPLEMENTS[item.id].name} to your day`,
      payload: { supplement: item.id, hour: 9, minute: 0, why: item.why, decisionId: id },
      status: 'open',
    });
  }
  return cards;
}

/** Once offered, a supplement isn't offered again; once declined, the model can't bring it back either. */
async function offeredSupplements(db: Db, userId: string): Promise<Set<string>> {
  const rows = await listDecisions(db, userId, 200);
  return new Set(rows.filter((row) => row.rule === SUPPLEMENT_RULE).map((row) => String(row.seen.supplement ?? '')));
}

async function declinedSupplements(db: Db, userId: string): Promise<Set<string>> {
  const rows = await listDecisions(db, userId, 200);
  return new Set(rows.filter((row) => row.rule === SUPPLEMENT_RULE && (row.status === 'declined' || row.status === 'undone')).map((row) => String(row.seen.supplement ?? '')));
}

/** What the chat coach is told: report values in plain words, and the supplements it may offer. */
export async function supplementFacts(
  db: Db,
  userId: string,
  profile: Profile | null,
): Promise<{ labs: string[]; supplements: { allowed: string[]; askFirst: boolean } | undefined }> {
  const labs = await latestLabs(db, userId);
  const lines = (Object.entries(labs) as [LabMarkerId, LabValue][]).map(([marker, lab]) => {
    const flag = labFlag(lab);
    return `${labName(marker)}: ${shown(lab)}${flag === 'low' || flag === 'high' ? `, ${flag}. They should show this to their doctor` : ''}`;
  });
  if (!profile) return { labs: lines, supplements: undefined };
  const input = await supplementInputFor(db, userId, profile);
  const advice = supplementAdvice(input);
  const declined = await declinedSupplements(db, userId);
  return {
    labs: lines,
    supplements: { allowed: advice.picks.map((item) => item.id).filter((id) => !declined.has(id)), askFirst: advice.ask.length > 0 },
  };
}
