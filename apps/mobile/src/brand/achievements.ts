/**
 * Static Metro registry for FLEX achievements (locked + unlocked).
 * Catalog rules live in assets/flex/gamification/*-catalog.json.
 */
import achievementCatalogJson from '../../assets/flex/gamification/achievement-catalog.json';
import challengeCatalogJson from '../../assets/flex/gamification/challenge-catalog.json';
import milestoneCatalogJson from '../../assets/flex/gamification/milestone-catalog.json';

export const achievementAssets = {
  'first-spark': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/01-first-spark.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/01-first-spark.png'),
  },
  'on-fire': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/02-on-fire.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/02-on-fire.png'),
  },
  unstoppable: {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/03-unstoppable.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/03-unstoppable.png'),
  },
  'early-rise': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/04-early-rise.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/04-early-rise.png'),
  },
  'iron-mode': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/05-iron-mode.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/05-iron-mode.png'),
  },
  'barbell-club': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/06-barbell-club.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/06-barbell-club.png'),
  },
  'kettlebell-club': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/07-kettlebell-club.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/07-kettlebell-club.png'),
  },
  'personal-best': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/08-personal-best.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/08-personal-best.png'),
  },
  'power-session': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/09-power-session.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/09-power-session.png'),
  },
  'peak-performer': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/10-peak-performer.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/10-peak-performer.png'),
  },
  'goal-crusher': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/11-goal-crusher.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/11-goal-crusher.png'),
  },
  'locked-in': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/12-locked-in.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/12-locked-in.png'),
  },
  'hydration-habit': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/13-hydration-habit.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/13-hydration-habit.png'),
  },
  'protein-aware': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/14-protein-aware.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/14-protein-aware.png'),
  },
  'food-journal': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/15-food-journal.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/15-food-journal.png'),
  },
  'balanced-plate': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/16-balanced-plate.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/16-balanced-plate.png'),
  },
  'sleep-awareness': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/17-sleep-awareness.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/17-sleep-awareness.png'),
  },
  'recovery-first': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/18-recovery-first.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/18-recovery-first.png'),
  },
  'move-freely': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/19-move-freely.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/19-move-freely.png'),
  },
  'run-club': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/20-run-club.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/20-run-club.png'),
  },
  'step-by-step': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/21-step-by-step.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/21-step-by-step.png'),
  },
  'week-planner': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/22-week-planner.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/22-week-planner.png'),
  },
  'sync-ready': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/23-sync-ready.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/23-sync-ready.png'),
  },
  elite: {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/24-elite.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/24-elite.png'),
  },
  'challenge-spark': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/25-challenge-spark.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/25-challenge-spark.png'),
  },
  'iron-chain': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/26-iron-chain.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/26-iron-chain.png'),
  },
  'calendar-master': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/27-calendar-master.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/27-calendar-master.png'),
  },
  'target-master': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/28-target-master.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/28-target-master.png'),
  },
  momentum: {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/29-momentum.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/29-momentum.png'),
  },
  legend: {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/30-legend.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/30-legend.png'),
  },
  summit: {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/31-summit.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/31-summit.png'),
  },
  'time-well-spent': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/32-time-well-spent.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/32-time-well-spent.png'),
  },
  'monthly-momentum': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/33-monthly-momentum.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/33-monthly-momentum.png'),
  },
  'growth-mindset': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/34-growth-mindset.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/34-growth-mindset.png'),
  },
  'rest-and-reset': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/35-rest-and-reset.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/35-rest-and-reset.png'),
  },
  'meal-prep-master': {
    unlocked: require('../../assets/flex/gamification/achievements/unlocked/36-meal-prep-master.png'),
    locked: require('../../assets/flex/gamification/achievements/locked/36-meal-prep-master.png'),
  },
} as const;

export type AchievementId = keyof typeof achievementAssets;

export const milestoneAssets = {
  10: require('../../assets/flex/gamification/milestones/workouts-10.png'),
  25: require('../../assets/flex/gamification/milestones/workouts-25.png'),
  50: require('../../assets/flex/gamification/milestones/workouts-50.png'),
  100: require('../../assets/flex/gamification/milestones/workouts-100.png'),
  250: require('../../assets/flex/gamification/milestones/workouts-250.png'),
  500: require('../../assets/flex/gamification/milestones/workouts-500.png'),
} as const;

export type MilestoneCount = keyof typeof milestoneAssets;

export const achievementCatalog = achievementCatalogJson;
export const challengeCatalog = challengeCatalogJson;
export const milestoneCatalog = milestoneCatalogJson;
