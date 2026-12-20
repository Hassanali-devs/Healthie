import { randomUUID } from 'node:crypto';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type * as SQLite from 'expo-sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setCoachSetting } from './coachCare';
import { cardsFromReply } from './coachChat';
import { coachKeepWatch } from './coachWatch';
import { todayISO } from './dates';
import { acceptDietPlan, acceptPlan, getCurrentDietPlan, listMessages, openDatabase, saveProfile, saveTargets, type Profile } from './db';
import { firstDietPlan, firstTrainingPlan } from './firstWeek';
import type { ReadReport } from './labReportClient';
import {
  allowedSupplements,
  deleteLabReport,
  latestLabs,
  listLabReports,
  reportTexts,
  saveLabReport,
  saveSupplementAnswers,
  supplementCards,
  supplementFacts,
} from './labs';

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
let db: SQLite.SQLiteDatabase;

beforeEach(async () => {
  db = await openDatabase();
  await saveProfile(db, PERSON);
  const plan = firstTrainingPlan(PERSON);
  if (!plan || typeof plan === 'string') throw new Error('No plan');
  await saveTargets(db, USER, { kcal: 2200, proteinG: 150, carbsG: null, fatG: null, hideCalories: false, source: 'test' });
  await acceptPlan(db, USER, plan, 'First week');
  await acceptDietPlan(db, USER, firstDietPlan(PERSON, plan, { kcal: 2200, proteinG: 150 }));
  await setCoachSetting(db, USER, 'fittedTo', { signature: 'standard:any', conditionIds: [] });
});


const allNo = { pregnant: false, kidney: false, liver: false, bloodThinners: false, surgerySoon: false, fishAllergy: false, medsListed: true };

const REPORT: ReadReport = {
  isLabReport: true,
  takenOn: '2026-11-02',
  markers: [
    { marker: 'vitamin_d', value: 14, unit: 'ng/mL', refLow: 30, refHigh: 100, flag: 'low' },
    { marker: 'triglycerides', value: 210, unit: 'mg/dL', refLow: null, refHigh: 150, flag: null },
    { marker: 'ferritin', value: 9, unit: 'ng/mL', refLow: 15, refHigh: 150, flag: 'low' },
    { marker: 'ldl', value: 96, unit: 'mg/dL', refLow: null, refHigh: 130, flag: 'normal' },
  ],
};

describe('reports and supplements', () => {
  it('keeps the values on the phone, explains them, and deletes them on request', async () => {
    const id = await saveLabReport(db, USER, REPORT, 'pdf');
    const labs = await latestLabs(db, USER);
    expect(labs.vitamin_d).toMatchObject({ value: 14, flag: 'low' });
    expect(labs.triglycerides?.flag).toBeNull();

    const texts = reportTexts(REPORT);
    expect(texts.join(' ')).toMatch(/Ask your doctor about iron/);
    expect(texts.join(' ')).toMatch(/triglycerides reads high .*Show this to your doctor/);
    expect(texts.join(' ')).toMatch(/LDL cholesterol 96 mg\/dL/);
    expect(texts.join(' ')).not.toMatch(/iron (tablet|supplement)/i);

    expect(await listLabReports(db, USER)).toHaveLength(1);
    await deleteLabReport(db, USER, id);
    expect(await latestLabs(db, USER)).toEqual({});
  });

  it('suggests nothing until the health questions are answered, then only what the rules allow, once', async () => {
    await saveLabReport(db, USER, REPORT, 'photo');
    expect(await supplementCards(db, USER, PERSON)).toEqual([]);
    expect((await supplementFacts(db, USER, PERSON)).supplements).toEqual({ allowed: [], askFirst: true });

    await saveSupplementAnswers(db, USER, { ...allNo, bloodThinners: true });
    const cards = await supplementCards(db, USER, PERSON);
    const offered = cards.map((card) => card.payload.supplement);
    expect(offered).toContain('vitamin_d3');
    // Fish oil would help the triglycerides, but not with a blood thinner.
    expect(offered).not.toContain('omega3');
    expect(offered).not.toContain('iron');
    expect(cards[0]!.payload.decisionId).toBeTruthy();
    // Offered once; the coach doesn't repeat itself.
    expect(await supplementCards(db, USER, PERSON)).toEqual([]);
  });

  it('drops a chat card for a supplement the rules don’t allow', async () => {
    await saveLabReport(db, USER, REPORT, 'photo');
    await saveSupplementAnswers(db, USER, { ...allNo, bloodThinners: true });
    const allowed = await allowedSupplements(db, USER, PERSON);
    const action = (supplement: string) => ({ id: supplement, type: 'suggest-supplement', title: 'x', rationale: '', requiresConfirmation: true as const, payload: { supplement, hour: 9, minute: 0 } });
    const cards = cardsFromReply([action('omega3'), action('vitamin_d3')], null, TODAY, allowed);
    expect(cards.map((card) => card.payload.supplement)).toEqual(['vitamin_d3']);
    expect(cardsFromReply([action('vitamin_d3')], null, TODAY)).toEqual([]);
  });

  it('makes the meals carb-aware when a report shows a high HbA1c', async () => {
    const before = await getCurrentDietPlan(db, USER);
    await saveLabReport(db, USER, { isLabReport: true, takenOn: TODAY, markers: [{ marker: 'hba1c', value: 6.1, unit: '%', refLow: 4, refHigh: 5.6, flag: 'high' }] }, 'photo');
    const made = await coachKeepWatch(db, USER, 'profile');
    expect(made.map((item) => item.rule)).toEqual(['body']);
    const after = await getCurrentDietPlan(db, USER);
    expect(after?.id).not.toBe(before?.id);
    expect((await listMessages(db, USER)).at(-1)?.meta?.cards?.[0]?.undo?.change?.diet).toBeTruthy();
  });
});
