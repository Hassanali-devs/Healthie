import type * as SQLite from 'expo-sqlite';
import type { ImageSourcePropType } from 'react-native';
import { challengeCatalog, type AchievementId } from '../brand';
import { todayISO } from '../data/dates';
import { CHALLENGE_REWARD, challengeRewardArt } from './challengeAssets';
import { collectQualifyingDates, computeAllMetrics } from './metrics';
import {
  getChallengeEnrollment,
  listChallengeEnrollments,
  recordGamificationEvent,
  upsertChallengeEnrollment,
} from './store';
import type { ChallengeEnrollment, ChallengeId } from './types';

type Db = SQLite.SQLiteDatabase;

type ChallengeDef = {
  id: ChallengeId;
  title: string;
  rule: string;
  target: number;
  unit: string;
  rewardAchievementId: AchievementId;
  rewardTitle: string;
};

export function listChallengeDefs(): ChallengeDef[] {
  return (challengeCatalog as { id: ChallengeId; title: string; rule: string; target: number; unit: string }[]).map(
    (row) => {
      const reward = CHALLENGE_REWARD[row.id];
      return {
        id: row.id,
        title: row.title,
        rule: row.rule,
        target: row.target,
        unit: row.unit,
        rewardAchievementId: reward.achievementId,
        rewardTitle: reward.rewardTitle,
      };
    },
  );
}

export function getChallengeDef(id: ChallengeId): ChallengeDef | null {
  return listChallengeDefs().find((row) => row.id === id) ?? null;
}

export async function enrollChallenge(db: Db, userId: string, challengeId: ChallengeId): Promise<ChallengeEnrollment> {
  const existing = await getChallengeEnrollment(db, userId, challengeId);
  if (existing && existing.state !== 'left') return existing;
  const enrollment: ChallengeEnrollment = {
    challengeId,
    startedAt: new Date().toISOString(),
    pausedAt: null,
    state: 'active',
    progress: 0,
    completedAt: null,
  };
  await upsertChallengeEnrollment(db, userId, enrollment);
  return enrollment;
}

export async function pauseChallenge(db: Db, userId: string, challengeId: ChallengeId): Promise<void> {
  const existing = await getChallengeEnrollment(db, userId, challengeId);
  if (!existing || existing.state !== 'active') return;
  await upsertChallengeEnrollment(db, userId, {
    ...existing,
    state: 'paused',
    pausedAt: new Date().toISOString(),
  });
}

export async function resumeChallenge(db: Db, userId: string, challengeId: ChallengeId): Promise<void> {
  const existing = await getChallengeEnrollment(db, userId, challengeId);
  if (!existing || existing.state !== 'paused') return;
  await upsertChallengeEnrollment(db, userId, {
    ...existing,
    state: 'active',
    pausedAt: null,
  });
}

export async function leaveChallenge(db: Db, userId: string, challengeId: ChallengeId): Promise<void> {
  const existing = await getChallengeEnrollment(db, userId, challengeId);
  if (!existing || existing.state === 'completed') return;
  await upsertChallengeEnrollment(db, userId, {
    ...existing,
    state: 'left',
    pausedAt: existing.pausedAt ?? new Date().toISOString(),
  });
}

async function progressForChallenge(db: Db, userId: string, challengeId: ChallengeId, since: string): Promise<number> {
  const metrics = await computeAllMetrics(db, userId);
  const dates = await collectQualifyingDates(db, userId);
  const sinceDates = [...dates].filter((date) => date >= since.slice(0, 10)).length;

  switch (challengeId) {
    case 'first-week':
      return Math.min(sinceDates, 7);
    case 'two-week-rhythm':
      return Math.min(sinceDates, 14);
    case 'strength-consistency':
      return Math.min(metrics['iron-mode'] ?? 0, 3);
    case 'mobility-week':
      return Math.min(metrics['move-freely'] ?? 0, 3);
    case 'meal-planning':
      return Math.min(metrics['meal-prep-master'] ?? 0, 1);
    case 'recovery-week':
      return Math.min(metrics['recovery-first'] ?? 0, 3);
    default:
      return 0;
  }
}

export async function syncChallengeProgress(db: Db, userId: string): Promise<ChallengeId[]> {
  const enrollments = await listChallengeEnrollments(db, userId);
  const completedNow: ChallengeId[] = [];

  for (const enrollment of enrollments) {
    if (enrollment.state !== 'active') continue;
    const def = getChallengeDef(enrollment.challengeId);
    if (!def) continue;
    const progress = await progressForChallenge(db, userId, enrollment.challengeId, enrollment.startedAt);
    const done = progress >= def.target;
    const next: ChallengeEnrollment = {
      ...enrollment,
      progress,
      state: done ? 'completed' : 'active',
      completedAt: done ? enrollment.completedAt ?? new Date().toISOString() : null,
    };
    await upsertChallengeEnrollment(db, userId, next);
    if (done && !enrollment.completedAt) {
      completedNow.push(enrollment.challengeId);
      await recordGamificationEvent(db, userId, {
        kind: 'challenge_completed',
        localDate: todayISO(),
        sourceId: `challenge:${enrollment.challengeId}`,
        payload: { challengeId: enrollment.challengeId },
      });
    }
  }

  return completedNow;
}

export type ChallengeView = ChallengeDef & {
  enrollment: ChallengeEnrollment | null;
  progressLabel: string;
  badgeSource: ImageSourcePropType;
  badgeMuted: boolean;
};

function toChallengeView(
  def: ChallengeDef,
  enrollment: ChallengeEnrollment | null,
): ChallengeView {
  const progress = enrollment?.progress ?? 0;
  const state = enrollment?.state;
  const completed = state === 'completed';
  const art = challengeRewardArt(def.id, completed);
  return {
    ...def,
    enrollment,
    badgeSource: art.source,
    badgeMuted: state === 'completed' ? false : true,
    progressLabel:
      state === 'completed'
        ? 'Completed'
        : state === 'paused'
          ? `Paused · ${progress} / ${def.target} ${def.unit}`
          : state === 'active'
            ? `${progress} / ${def.target} ${def.unit}`
            : `Opt in · ${def.target} ${def.unit}`,
  };
}

/** Catalog + badges with no DB — keeps the list meaningful while auth/db boots. */
export function listChallengeViewsOffline(): ChallengeView[] {
  return listChallengeDefs().map((def) => toChallengeView(def, null));
}

export async function listChallengeViews(db: Db, userId: string): Promise<ChallengeView[]> {
  // List stays lightweight; progress sync happens on enroll / detail / refreshGamification.
  const enrollments = await listChallengeEnrollments(db, userId);
  const map = new Map(enrollments.map((row) => [row.challengeId, row]));
  return listChallengeDefs().map((def) => toChallengeView(def, map.get(def.id) ?? null));
}
