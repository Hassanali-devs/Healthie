import { randomUUID } from 'node:crypto';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { isHighImpact, type WeeklyPlan } from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCoachSettings, listDecisions, setCoachSetting } from './coachCare';
import { undoCoachMove } from './coachMoves';
import { planRunWeek, startingWhy } from './coachSetup';
import { coachAfterSession, syncCoachNotes, weeklyReview } from './coachNotes';
import { coachKeepWatch } from './coachWatch';
import { bodyCareOf } from './bodyCare';
import { todayISO } from './dates';
import { acceptDietPlan, acceptPlan, addWeight, getCurrentPlan, listMessages, openDatabase, saveProfile, saveTargets, type Profile } from './db';
import { firstDietPlan, firstTrainingPlan } from './firstWeek';

vi.mock('expo-crypto', () => ({ randomUUID }));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => phoneDatabase() }));
vi.mock('expo-notifications', () => ({
  AndroidImportance: {},
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  setNotificationHandler: () => undefined,
  getPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
  scheduleNotificationAsync: async () => undefined,
  getAllScheduledNotificationsAsync: async () => [],
  cancelScheduledNotificationAsync: async () => undefined,
}));
vi.mock('./cloudSync', () => ({ pushProfile: async () => undefined, pushPlan: async () => undefined, pushDietPlan: async () => undefined }));
vi.mock('../ui/photos', () => ({ goalStillKey: () => '' }));
// No AI in these tests: the coach writes from its templates, as it does without consent.
vi.mock('./coachClient', () => ({ askCoach: async () => ({ texts: [], actions: [], quickReplies: [], memoryUpdates: [], forget: [], sources: [], onPhone: true }) }));
vi.mock('./coachConsent', () => ({ coachAiAllowed: async () => null }));
vi.mock('../gamification', () => ({
  ensureGamificationSchema: async () => undefined,
  refreshGamification: async () => undefined,
  getStreakSnapshot: async () => ({ current: 0, longest: 0 }),
  listChallengeViews: async () => [],
}));

function phoneDatabase() {
  const db = new DatabaseSync(':memory:');
  const bound = (params: unknown[]) => params.map((value) => (typeof value === 'boolean' ? Number(value) : (value ?? null))) as SQLInputValue[];
  return {
    execAsync: async (sql: string) => db.exec(sql),
    runAsync: async (sql: string, ...params: unknown[]) => db.prepare(sql).run(...bound(params)),
    getAllAsync: async (sql: string, ...params: unknown[]) => db.prepare(sql).all(...bound(params)),
    getFirstAsync: async (sql: string, ...params: unknown[]) => db.prepare(sql).get(...bound(params)) ?? null,
    withTransactionAsync: async (task: () => Promise<void>) => {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (cause) {
        db.exec('ROLLBACK');
        throw cause;
      }
    },
  };
}

const USER = 'u1';
const TODAY = todayISO();

const PERSON: Profile = {
  userId: USER,
  displayName: 'Alex',
  goal: 'composition',
  sex: 'male',
  ageYears: 34,
  heightCm: 175,
  weightKg: 88,
  targetWeightKg: 78,
  timelineWeeks: 20,
  timelineChosen: true,
  unitSystem: 'metric',
  weightUnit: 'kg',
  lengthUnit: 'cm',
  distanceUnit: 'km',
  volumeUnit: 'ml',
  massUnit: 'g',
  glucoseUnit: 'mgdl',
  experience: 'intermediate',
  daysPerWeek: 3,
  sessionMinutes: 45,
  equipment: ['bodyweight', 'dumbbells'],
  limitationTags: [],
  conditionIds: [],
  medications: [],
  allergens: [],
  dietPattern: '',
  onboardingComplete: true,
  hideCalorieTargets: false,
};

/** The first training day gets jumping jacks, so there's something to swap. */
function withJumps(plan: WeeklyPlan): WeeklyPlan {
  let done = false;
  return {
    ...plan,
    days: plan.days.map((day) => {
      if (done || day.kind !== 'training') return day;
      done = true;
      return { ...day, exerciseIds: ['jumping-jack', ...day.exerciseIds.filter((id) => id !== 'jumping-jack')] };
    }),
  };
}

let db: SQLite.SQLiteDatabase;

beforeEach(async () => {
  db = await openDatabase();
  await saveProfile(db, PERSON);
  const plan = firstTrainingPlan(PERSON);
  if (!plan || typeof plan === 'string') throw new Error('No plan');
  await saveTargets(db, USER, { kcal: 2200, proteinG: 150, carbsG: null, fatG: null, hideCalories: false, source: 'test' });
  await acceptPlan(db, USER, withJumps(plan), 'First week');
  await acceptDietPlan(db, USER, firstDietPlan(PERSON, plan, { kcal: 2200, proteinG: 150 }));
  await setCoachSetting(db, USER, 'fittedTo', { signature: 'standard:any', conditionIds: [] });
});

const jumpsIn = (plan: WeeklyPlan | undefined) => !!plan?.days.some((day) => day.exerciseIds.some(isHighImpact));

describe('coach keeps watch', () => {
  it('does nothing when nothing changed', async () => {
    expect(await coachKeepWatch(db, USER, 'weight')).toEqual([]);
    expect(await listMessages(db, USER)).toEqual([]);
  });

  it('swaps in low-impact moves when a weigh-in moves the body check, with Undo, and never redoes an undone change', async () => {
    await addWeight(db, USER, 93, new Date().toISOString(), TODAY);
    const made = await coachKeepWatch(db, USER, 'weight');
    expect(made.map((item) => item.rule)).toEqual(['body']);
    expect(jumpsIn((await getCurrentPlan(db, USER))?.plan)).toBe(false);

    const messages = await listMessages(db, USER);
    const last = messages.at(-1)!;
    expect(last.body).toMatch(/low-impact/);
    expect(last.body).not.toMatch(/weight/i);
    const card = last.meta!.cards![0]!;
    expect(card).toMatchObject({ status: 'done', type: 'coach-update' });
    expect(card.undo?.decisionId).toBeTruthy();

    expect(await undoCoachMove(db, USER, card.undo!)).toEqual({ ok: true });
    expect(jumpsIn((await getCurrentPlan(db, USER))?.plan)).toBe(true);
    expect((await listDecisions(db, USER)).at(-1)!.status).toBe('undone');

    // Even with the plan back to standard, the coach doesn't swap it again.
    await setCoachSetting(db, USER, 'fittedTo', { signature: 'standard:any', conditionIds: [] });
    expect(await coachKeepWatch(db, USER, 'weight')).toEqual([]);
  });

  it('offers the change instead when the person turned auto-updates off', async () => {
    await setCoachSetting(db, USER, 'autoApply', false);
    await saveTargets(db, USER, { kcal: 2500, proteinG: 150, carbsG: null, fatG: null, hideCalories: false, source: 'test' });
    const weights = [
      [21, 88],
      [10, 88.1],
      [0, 87.9],
    ] as const;
    for (const [daysAgo, kg] of weights) {
      const date = new Date(Date.now() - daysAgo * 86_400_000);
      await addWeight(db, USER, kg, date.toISOString(), todayISO(date));
    }
    const made = await coachKeepWatch(db, USER, 'weight');
    expect(made.map((item) => item.rule)).toContain('plateau');
    const card = (await listMessages(db, USER)).flatMap((row) => row.meta?.cards ?? []).find((item) => item.type === 'set-targets')!;
    expect(card.status).toBe('open');
    expect((await listDecisions(db, USER)).find((row) => row.rule === 'plateau')!.status).toBe('suggested');
  });

  it('adds walks instead of cutting calories at the floor', async () => {
    for (const [daysAgo, kg] of [[21, 88], [10, 88.1], [0, 87.9]] as const) {
      const date = new Date(Date.now() - daysAgo * 86_400_000);
      await addWeight(db, USER, kg, date.toISOString(), todayISO(date));
    }
    const made = await coachKeepWatch(db, USER, 'weight');
    expect(made.find((item) => item.rule === 'plateau')!.change).toMatchObject({ kind: 'runs', nudge: 'easier' });
    expect((await getCoachSettings(db, USER)).runNudge).toMatchObject({ nudge: 'easier' });
  });

  it('looks once a day on app open', async () => {
    await coachKeepWatch(db, USER, 'open');
    expect((await getCoachSettings(db, USER)).watchedOn).toBe(TODAY);
    await addWeight(db, USER, 93, new Date().toISOString(), TODAY);
    expect(await coachKeepWatch(db, USER, 'open')).toEqual([]);
    expect((await coachKeepWatch(db, USER, 'weight')).map((item) => item.rule)).toEqual(['body']);
  });
});

describe('starting package', () => {
  it('plans runs on rest days, spaced out, and walk-based for a gentle start', () => {
    const plan = firstTrainingPlan(PERSON) as WeeklyPlan;
    const runs = planRunWeek(PERSON, bodyCareOf(PERSON), plan, TODAY);
    expect(runs).toHaveLength(3);
    const training = new Set(plan.days.filter((day) => day.kind === 'training').map((day) => day.weekday));
    expect(runs.every((run) => !training.has((new Date(`${run.date}T12:00:00Z`).getUTCDay() + 6) % 7))).toBe(true);

    const heavy = { ...PERSON, weightKg: 112, experience: 'beginner' as const };
    const gentle = planRunWeek(heavy, bodyCareOf(heavy), plan, TODAY);
    expect(gentle).toHaveLength(2);
    expect(gentle.every((run) => ['walk-run', 'power-walk', 'incline-walk'].includes(run.runType))).toBe(true);
    expect(gentle.every((run) => run.km <= 3)).toBe(true);
    const why = startingWhy(heavy, bodyCareOf(heavy), plan, { kcal: 2100, proteinG: 160 }, gentle);
    expect([why.training, why.food, why.runs].join(' ')).not.toMatch(/weight|BMI/i);
  });
});

describe('the coach speaks first', () => {
  const at = (hour: number, minute = 0) => {
    const date = new Date();
    date.setHours(hour, minute, 0, 0);
    return date;
  };

  it('plans the morning message, then files it into the chat once it is due', async () => {
    await syncCoachNotes(db, USER, at(5));
    const planned = await db.getAllAsync<{ note_key: string; state: string }>('SELECT note_key, state FROM coach_notes WHERE user_id = ?', USER);
    expect(planned.some((row) => row.note_key === `morning:${TODAY}` && row.state === 'planned')).toBe(true);
    expect(await listMessages(db, USER)).toEqual([]);

    await syncCoachNotes(db, USER, at(8));
    const messages = await listMessages(db, USER);
    // The morning message, then the weigh-in reminder: there's a weight goal and no weigh-in yet.
    expect(messages.map((row) => row.body)).toEqual([expect.stringMatching(/^Morning Alex\./), expect.stringMatching(/^Same time, same scale/)]);
    // Filed once, however often the app opens.
    await syncCoachNotes(db, USER, at(8, 5));
    expect(await listMessages(db, USER)).toHaveLength(2);
  });

  it('turns a muted kind off', async () => {
    await setCoachSetting(db, USER, 'muted', ['morning']);
    await syncCoachNotes(db, USER, at(5));
    const planned = await db.getAllAsync<{ kind: string }>(`SELECT kind FROM coach_notes WHERE user_id = ? AND state = 'planned'`, USER);
    expect(planned.some((row) => row.kind === 'morning')).toBe(false);
  });

  it('counts after-session messages toward three a day', async () => {
    const { addCompletedSession } = await import('./db');
    for (let index = 0; index < 4; index += 1) {
      await addCompletedSession(db, USER, { label: `Session ${index}`, localDate: TODAY, at: new Date().toISOString(), exercises: [] });
      await coachAfterSession(db, USER, 'workout');
    }
    const said = (await listMessages(db, USER)).filter((row) => row.role === 'coach');
    expect(said).toHaveLength(3);
    expect(said[0]!.body).toMatch(/done\./);
  });

  it('writes the Sunday review from the week', async () => {
    const texts = await weeklyReview(db, USER, PERSON, TODAY);
    expect(texts[0]).toMatch(/^Alex, here’s your week:/);
  });
});
