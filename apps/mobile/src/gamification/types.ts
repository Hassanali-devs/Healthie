import type { AchievementId } from '../brand';

export type ChallengeId =
  | 'first-week'
  | 'two-week-rhythm'
  | 'strength-consistency'
  | 'mobility-week'
  | 'meal-planning'
  | 'recovery-week';

export type GamificationEventKind =
  | 'rest_day_confirmed'
  | 'movement_logged'
  | 'recipe_saved'
  | 'behavior_goal_completed'
  | 'program_completed'
  | 'week_plan_completed'
  | 'meal_plan_confirmed'
  | 'weekly_report_viewed'
  | 'challenge_completed';

export type AchievementProgressRow = {
  definitionId: AchievementId;
  current: number;
  target: number;
  evaluatedAt: string;
  unlocked: boolean;
  earnedAt: string | null;
  celebrated: boolean;
};

export type UnlockResult = {
  id: AchievementId;
  title: string;
  earnedAt: string;
};

export type StreakSnapshot = {
  current: number;
  longest: number;
  lastQualifyingDate: string | null;
  paused: boolean;
  xp: number;
  level: number;
};

export type ChallengeEnrollment = {
  challengeId: ChallengeId;
  startedAt: string;
  pausedAt: string | null;
  state: 'active' | 'paused' | 'completed' | 'left';
  progress: number;
  completedAt: string | null;
};

export type GamificationPrefs = {
  celebrations: boolean;
  streaksVisible: boolean;
  challengesEnabled: boolean;
};

export type AchievementView = {
  id: AchievementId;
  number: number;
  title: string;
  category: string;
  unlockRule: string;
  unit: string;
  target: number;
  current: number;
  unlocked: boolean;
  earnedAt: string | null;
  progressLabel: string;
  optional: boolean;
};

export const RULE_VERSION = 1;
