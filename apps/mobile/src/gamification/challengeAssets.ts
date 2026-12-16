import { achievementAssets, type AchievementId } from '../brand';
import type { ChallengeId } from './types';

/** Kit maps each challenge to a reward medal from the achievement set. */
export const CHALLENGE_REWARD: Record<
  ChallengeId,
  { achievementId: AchievementId; rewardTitle: string }
> = {
  'first-week': { achievementId: 'locked-in', rewardTitle: 'Locked In' },
  'two-week-rhythm': { achievementId: 'calendar-master', rewardTitle: 'Calendar Master' },
  'strength-consistency': { achievementId: 'iron-mode', rewardTitle: 'Iron Mode' },
  'mobility-week': { achievementId: 'move-freely', rewardTitle: 'Move Freely' },
  'meal-planning': { achievementId: 'meal-prep-master', rewardTitle: 'Meal Prep Master' },
  'recovery-week': { achievementId: 'recovery-first', rewardTitle: 'Recovery First' },
};

export function challengeRewardArt(challengeId: ChallengeId, completed: boolean) {
  const reward = CHALLENGE_REWARD[challengeId];
  const pair = achievementAssets[reward.achievementId];
  return {
    ...reward,
    source: completed ? pair.unlocked : pair.unlocked,
    /** Preview always shows the full medal so opt-in feels valuable; muted when not joined/completed. */
    muted: !completed,
  };
}
