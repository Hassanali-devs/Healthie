export { refreshGamification, listAchievementViews, getAchievementView, nextAttainable, consumeCelebrations } from './evaluate';
export {
  confirmRestDay,
  isRestDayConfirmed,
  logMovementDay,
  saveRecipeEvent,
  completeBehaviorGoal,
  isBehaviorGoalDone,
  confirmMealPlanWeek,
  markWeeklyReportViewed,
  markWeekPlanCompleted,
  markProgramCompleted,
  trackGamificationEvent,
} from './events';
export {
  enrollChallenge,
  pauseChallenge,
  resumeChallenge,
  leaveChallenge,
  listChallengeViews,
  listChallengeViewsOffline,
  listChallengeDefs,
  getChallengeDef,
  syncChallengeProgress,
  type ChallengeView,
} from './challenges';
export {
  ensureGamificationSchema,
  getGamificationPrefs,
  saveGamificationPrefs,
  getStreakSnapshot,
  setStreakPaused,
  clearGamificationForUser,
  markUnlocksCelebrated,
  listUncelebratedUnlocks,
} from './store';
export { UnlockCelebration } from './UnlockCelebration';
export { StreakCard } from './StreakCard';
export { listMilestoneViews, getMilestoneSummary, countLifetimeWorkouts, type MilestoneView } from './milestones';
export {
  consecutiveStreak,
  longestRun,
  xpFromQualifyingDays,
  milestonesReached,
  nextMilestone,
  MILESTONE_COUNTS,
} from './streakMath';
export type {
  AchievementView,
  ChallengeId,
  ChallengeEnrollment,
  GamificationPrefs,
  StreakSnapshot,
  UnlockResult,
} from './types';
