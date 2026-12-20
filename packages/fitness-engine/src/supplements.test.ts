import { describe, expect, it } from 'vitest';
import {
  checkSupplement,
  doctorNotes,
  supplementAdvice,
  withoutOffListSupplements,
  type SupplementAnswers,
  type SupplementInput,
} from './supplements';

const allNo: SupplementAnswers = {
  pregnant: false,
  kidney: false,
  liver: false,
  bloodThinners: false,
  surgerySoon: false,
  fishAllergy: false,
  medsListed: true,
};

const lowD = { value: 14, unit: 'ng/mL', refLow: 30, refHigh: 100, flag: null };

function person(over: Partial<SupplementInput> = {}): SupplementInput {
  return { ageYears: 34, answers: allNo, medications: [], allergens: [], dietPattern: '', goal: 'fitness', labs: {}, ...over };
}

describe('supplements', () => {
  it('asks the safety questions before suggesting anything', () => {
    const advice = supplementAdvice(person({ answers: {}, labs: { vitamin_d: lowD } }));
    expect(advice.ask).toContain('pregnant');
    expect(advice.ask).toContain('bloodThinners');
    expect(advice.picks).toEqual([]);
    expect(checkSupplement('vitamin_d3', person({ answers: {}, labs: { vitamin_d: lowD } })).ok).toBe(false);
  });

  it('suggests vitamin D from a low report value, with the reason and a caution', () => {
    const advice = supplementAdvice(person({ labs: { vitamin_d: lowD } }));
    const d = advice.picks.find((item) => item.id === 'vitamin_d3');
    expect(d?.why).toContain('14 ng/mL');
    expect(d?.caution).toMatch(/pharmacist or doctor/);
  });

  it('blocks vitamin D when calcium reads high', () => {
    const input = person({ labs: { vitamin_d: lowD, calcium: { value: 11.2, unit: 'mg/dL', refLow: 8.5, refHigh: 10.5, flag: null } } });
    expect(checkSupplement('vitamin_d3', input)).toMatchObject({ ok: false });
  });

  it('skips fish oil with a blood thinner, a fish allergy or surgery soon', () => {
    const habits = { rarelyOilyFish: true };
    expect(checkSupplement('omega3', person({ habits })).ok).toBe(true);
    expect(checkSupplement('omega3', person({ habits, answers: { ...allNo, bloodThinners: true } })).ok).toBe(false);
    expect(checkSupplement('omega3', person({ habits, answers: { ...allNo, surgerySoon: true } })).ok).toBe(false);
    expect(checkSupplement('omega3', person({ habits, allergens: ['Fish'] })).ok).toBe(false);
  });

  it('keeps creatine from under-18s, pregnancy and kidney problems', () => {
    expect(checkSupplement('creatine', person({ goal: 'strength' })).ok).toBe(true);
    expect(checkSupplement('creatine', person({ goal: 'strength', ageYears: 16 })).ok).toBe(false);
    expect(checkSupplement('creatine', person({ goal: 'strength', answers: { ...allNo, pregnant: true } })).ok).toBe(false);
    const lowEgfr = { value: 48, unit: 'mL/min', refLow: 60, refHigh: null, flag: 'low' as const };
    expect(checkSupplement('creatine', person({ goal: 'strength', labs: { egfr: lowEgfr } })).ok).toBe(false);
    expect(checkSupplement('magnesium', person({ habits: { poorSleep: true }, answers: { ...allNo, kidney: true } })).ok).toBe(false);
    expect(checkSupplement('protein', person({ habits: { proteinShortShare: 0.7 }, answers: { ...allNo, kidney: true } })).ok).toBe(false);
  });

  it('points plant-based eaters and metformin users to B12', () => {
    expect(checkSupplement('b12', person({ dietPattern: 'Vegetarian' })).ok).toBe(true);
    expect(checkSupplement('b12', person({ medications: ['metformin'] })).ok).toBe(true);
    expect(checkSupplement('b12', person()).ok).toBe(false);
  });

  it('steers dairy-free people to plant protein', () => {
    const result = checkSupplement('protein', person({ habits: { proteinShortShare: 0.6 }, allergens: ['Dairy'] }));
    expect(result.ok && result.pick.amount).toMatch(/plant-based/);
  });

  it('never suggests iron: low ferritin goes to the doctor', () => {
    const labs = { ferritin: { value: 8, unit: 'ng/mL', refLow: 15, refHigh: 150, flag: 'low' as const } };
    expect(checkSupplement('iron', person({ labs }))).toMatchObject({ ok: false });
    const notes = doctorNotes(labs);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/Ask your doctor about iron/);
    expect(supplementAdvice(person({ labs })).picks.map((item) => item.id)).not.toContain('iron');
  });

  it('marks out-of-range values for the doctor', () => {
    const notes = doctorNotes({ hba1c: { value: 6.1, unit: '%', refLow: 4, refHigh: 5.6, flag: null } });
    expect(notes[0]).toMatch(/HbA1c.*high.*Show this to your doctor/);
  });

  it('holds every suggestion until all their medicines are listed', () => {
    const input = person({ labs: { vitamin_d: lowD }, answers: { ...allNo, medsListed: false } });
    expect(supplementAdvice(input).picks).toEqual([]);
    expect(checkSupplement('vitamin_d3', input)).toMatchObject({ ok: false, reason: expect.stringMatching(/medicine/) });
  });

  it('rejects proposals outside the list', () => {
    expect(checkSupplement('ashwagandha', person())).toEqual({ ok: false, reason: 'That isn’t on the list I can suggest.' });
    expect(checkSupplement('creatine', person())).toMatchObject({ ok: false });
  });

  it('holds back a reply that recommends something off the list', () => {
    expect(withoutOffListSupplements('You could try ashwagandha for stress.')).toMatch(/pharmacist or doctor/);
    expect(withoutOffListSupplements('Start an iron supplement tonight.')).not.toBeNull();
    expect(withoutOffListSupplements('Vitamin D3 with breakfast is a good habit.')).toBeNull();
    expect(withoutOffListSupplements('Zinc is found in pumpkin seeds.')).toBeNull();
  });
});
