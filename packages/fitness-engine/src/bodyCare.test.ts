import { describe, expect, it } from 'vitest';
import { adaptPlanForBody, buildWeeklyPlan, eligibleExercises, type WeeklyPlan } from './training';
import { bmiOf, bodyCare, easyRunKmCap, maxHeartRate } from './bodyCare';
import { lowImpactProgram, programsForBody, PROGRAMS } from './programs';
import { isHighImpact, lowImpactSwap } from './catalog';

const person = { weightKg: 70, heightCm: 175, ageYears: 35, conditionIds: [], medicationIds: [], limitationTags: [] };

describe('bodyCare', () => {
  it('works out BMI', () => {
    expect(bmiOf(70, 175)).toBe(22.9);
    expect(bmiOf(null, 175)).toBeNull();
  });

  it('is standard for most people', () => {
    const care = bodyCare(person);
    expect(care.level).toBe('standard');
    expect(care.lowImpact).toBe(false);
    expect(care.hrCapPct).toBe(0.9);
  });

  it('is gentle from BMI 30 and careful from 35', () => {
    expect(bodyCare({ ...person, weightKg: 95 }).level).toBe('gentle');
    expect(bodyCare({ ...person, weightKg: 110 }).level).toBe('careful');
    expect(bodyCare({ ...person, weightKg: 95 }).reasons).toEqual(['joints']);
  });

  it('is gentle at 65+ and with a joint limitation, careful with care conditions or medicines', () => {
    expect(bodyCare({ ...person, ageYears: 67 }).level).toBe('gentle');
    expect(bodyCare({ ...person, limitationTags: ['knee'] }).level).toBe('gentle');
    expect(bodyCare({ ...person, limitationTags: ['wrist'] }).level).toBe('standard');
    expect(bodyCare({ ...person, conditionIds: ['hypertension'] }).level).toBe('careful');
    expect(bodyCare({ ...person, medicationIds: ['insulin'] }).level).toBe('careful');
    expect(bodyCare({ ...person, weightKg: 95 }).hrCapPct).toBe(0.85);
  });

  it('never names weight in its notes', () => {
    const care = bodyCare({ ...person, weightKg: 120, ageYears: 70, conditionIds: ['asthma'], limitationTags: ['knee'] });
    for (const note of care.notes) expect(note).not.toMatch(/weight|bmi|heavy|obes/i);
  });

  it('predicts max heart rate and prefers what was actually seen', () => {
    expect(maxHeartRate(40)).toBe(180);
    expect(maxHeartRate(40, 192)).toBe(192);
    expect(maxHeartRate(40, 170)).toBe(180);
  });
});

describe('low impact', () => {
  it('swaps around flagged areas', () => {
    expect(lowImpactSwap('jumping-jack')).toBe('step-up');
    expect(lowImpactSwap('jumping-jack', ['knee'])).toBe('calf-raise');
    expect(lowImpactSwap('push-up')).toBeNull();
  });

  it('leaves high-impact moves out of new plans', () => {
    const pool = eligibleExercises({ equipment: ['bodyweight'], experience: 'beginner', limitationTags: [], lowImpact: true });
    expect(pool.some((exercise) => isHighImpact(exercise.id))).toBe(false);
    const plan = buildWeeklyPlan({ goal: 'composition', daysPerWeek: 3, equipment: ['bodyweight'], experience: 'beginner', sessionMinutes: 45, limitationTags: [], lowImpact: true });
    expect(plan.days.flatMap((day) => day.exerciseIds).some(isHighImpact)).toBe(false);
  });

  it('swaps a plan both ways', () => {
    const plan: WeeklyPlan = {
      version: 1,
      rationale: '',
      days: [
        { weekday: 0, label: 'Full body A', kind: 'training', minutes: 40, exerciseIds: ['jumping-jack', 'push-up', 'mountain-climber'] },
        { weekday: 1, label: 'Rest', kind: 'rest', minutes: 0, exerciseIds: [] },
      ],
    };
    const gentle = adaptPlanForBody(plan, true);
    expect(gentle.plan.days[0]!.exerciseIds).toEqual(['step-up', 'push-up', 'dead-bug']);
    expect(gentle.swaps).toHaveLength(2);
    expect(adaptPlanForBody(gentle.plan, true).swaps).toHaveLength(0);
    const back = adaptPlanForBody(gentle.plan, false);
    expect(back.plan.days[0]!.exerciseIds).toEqual(['jumping-jack', 'push-up', 'mountain-climber']);
    expect(back.plan.days[0]!.swappedFrom).toBeUndefined();
    expect(adaptPlanForBody(plan, false).plan).toBe(plan);
  });

  it('puts fitting programs first and offers low-impact versions', () => {
    const ordered = programsForBody(PROGRAMS, { lowImpact: true, beginner: true });
    const firstHiit = ordered.findIndex((program) => program.category === 'hiit' || program.intensity === 'Intense');
    const lastEasy = ordered.map((program) => program.intensity).lastIndexOf('Easy');
    expect(firstHiit).toBeGreaterThan(lastEasy);
    const jumpy = PROGRAMS.find((program) => program.exerciseIds.some(isHighImpact))!;
    const gentle = lowImpactProgram(jumpy);
    expect(gentle.swapped).toBe(true);
    expect(gentle.program.exerciseIds.some(isHighImpact)).toBe(false);
    expect(new Set(gentle.program.exerciseIds).size).toBe(gentle.program.exerciseIds.length);
  });
});

describe('easyRunKmCap', () => {
  it('only caps new runners in the gentle and careful groups', () => {
    expect(easyRunKmCap({ level: 'standard' }, true)).toBeNull();
    expect(easyRunKmCap({ level: 'gentle' }, false)).toBeNull();
    expect(easyRunKmCap({ level: 'gentle' }, true)).toBe(5);
    expect(easyRunKmCap({ level: 'careful' }, true)).toBe(3);
  });
});
