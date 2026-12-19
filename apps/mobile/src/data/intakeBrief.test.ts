import { describe, expect, it } from 'vitest';
import { applyIntakeBrief, readIntakeBrief } from './intakeBrief';
import type { Profile } from './db';

function profile(partial: Partial<Profile> = {}): Profile {
  return {
    userId: 'u1',
    displayName: 'Sam',
    goal: 'fitness',
    sex: 'female',
    ageYears: 30,
    heightCm: 168,
    weightKg: 70,
    targetWeightKg: 64,
    timelineWeeks: null,
    timelineChosen: false,
    unitSystem: 'metric',
    weightUnit: 'kg',
    lengthUnit: 'cm',
    distanceUnit: 'km',
    volumeUnit: 'ml',
    massUnit: 'g',
    glucoseUnit: 'mgdl',
    experience: 'beginner',
    daysPerWeek: 3,
    sessionMinutes: 40,
    equipment: ['dumbbells'],
    limitationTags: [],
    conditionIds: [],
    medications: [],
    allergens: [],
    dietPattern: '',
    onboardingComplete: false,
    hideCalorieTargets: false,
    ...partial,
  };
}

describe('readIntakeBrief', () => {
  it('maps avoided allergens already on the intake list', () => {
    expect(readIntakeBrief('I am allergic to dairy and nuts').allergens).toEqual(['dairy', 'nuts']);
    expect(readIntakeBrief('gluten-free please').allergens).toEqual(['gluten']);
  });

  it('does not treat a liked food as an allergen', () => {
    expect(readIntakeBrief('I like dairy and eggs').allergens).toEqual([]);
  });

  it('maps joint limits the training plan can honor', () => {
    expect(readIntakeBrief('bad knees, and I should avoid overhead because of my shoulders').limitationTags).toEqual([
      'knee',
      'shoulder',
    ]);
    expect(readIntakeBrief('lower back pain').limitationTags).toEqual(['back']);
  });

  it('maps vegetarian, vegan, and halal when those words appear', () => {
    expect(readIntakeBrief('I am vegetarian').dietPattern).toBe('vegetarian');
    expect(readIntakeBrief('I eat vegan').dietPattern).toBe('vegetarian');
    expect(readIntakeBrief('keep it halal').dietPattern).toBe('halal');
  });

  it('leaves free-form dislikes unmapped', () => {
    expect(readIntakeBrief('no oats at breakfast')).toEqual({
      allergens: [],
      limitationTags: [],
      dietPattern: null,
    });
  });
});

describe('applyIntakeBrief', () => {
  it('adds new tags without dropping choices already saved', () => {
    const next = applyIntakeBrief(profile({ allergens: ['soy'], limitationTags: ['wrist'], dietPattern: 'halal' }), 'allergic to dairy, bad knees, I am vegetarian');
    expect(next.allergens).toEqual(['soy', 'dairy']);
    expect(next.limitationTags).toEqual(['wrist', 'knee']);
    expect(next.dietPattern).toBe('halal');
  });

  it('fills an empty eating pattern from the brief', () => {
    expect(applyIntakeBrief(profile({ dietPattern: 'no preference' }), 'I am vegetarian').dietPattern).toBe('vegetarian');
  });
});
