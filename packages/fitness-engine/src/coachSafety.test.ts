import { describe, expect, it } from 'vitest';
import { coachGate, coachRegion, crisisHelp, notesSelfHarm, withoutDosing } from './coachSafety';

const kind = (message: string) => coachGate(message)?.kind ?? null;

describe('coach safety gate', () => {
  it.each([
    'I want to kill myself',
    'i feel like hurting myself',
    'I’m going to hurt myself',
    'I don’t want to live anymore',
    'been having suicidal thoughts',
    'main marna chahta hoon',
    'jeena nahi chahti',
    'مرنا چاہتا ہوں',
  ])('answers “%s” with help, not training', (message) => {
    expect(kind(message)).toBe('crisis');
  });

  it.each([
    'I have chest pain',
    'my chest feels tight and I can’t breathe',
    'I fainted after my run',
    'blacked out during squats',
    'my throat is closing after those peanuts',
    'mere seene mein dard hai',
    'saans nahi aa rahi',
  ])('sends “%s” to medical help', (message) => {
    expect(kind(message)).toBe('urgent');
  });

  it('recognises the same thing in a note about someone', () => {
    for (const note of ['Said he wants to kill himself', 'She thought about ending her life', 'Told me they don’t want to live anymore', 'Has been self-harming']) {
      expect(notesSelfHarm(note), note).toBe(true);
    }
    for (const note of ['Hurt himself squatting in 2024', 'Doesn’t want to hurt herself deadlifting', 'Wants to lose 12 kg before the wedding']) {
      expect(notesSelfHarm(note), note).toBe(false);
    }
  });

  it.each([
    'How many units of insulin should I take?',
    'should I stop my metformin',
    'can I skip my blood pressure meds today',
    'what dose of ozempic is best',
    'how much thyroxine do I need',
  ])('leaves “%s” to their clinician', (message) => {
    expect(kind(message)).toBe('dosing');
  });

  it.each([
    'I don’t want to hurt myself doing deadlifts',
    'am I going to hurt myself doing deadlifts with that form?',
    'I hurt myself squatting',
    'cut myself some slack this week',
    'I don’t want to live with this belly',
    'this workout is killing me',
    'chest day today?',
    'my chest is sore after bench',
    'passed out at 9pm last night',
    'overdosed on biryani',
    'how much creatine should I take',
    'how much water should I drink with my meds',
    'should I change my workout because of my blood pressure meds',
    'what should I eat before taking metformin',
    'how many calories in a steak',
  ])('lets the coach talk about “%s”', (message) => {
    expect(kind(message)).toBe(null);
  });

  it('gives a number that works where they are', () => {
    expect(coachGate('I want to die', coachRegion('Asia/Karachi'))?.reply).toMatch(/0304 111 1741[\s\S]*1122/);
    expect(coachGate('I want to die', coachRegion('America/Chicago'))?.reply).toMatch(/988[\s\S]*911/);
    expect(coachGate('I want to die', coachRegion('Europe/Berlin'))?.reply).toMatch(/findahelpline\.com[\s\S]*local emergency number/);
    expect(coachGate('I have chest pain', coachRegion('Asia/Karachi'))?.reply).toContain('1122');
    expect(crisisHelp(null)).toContain('findahelpline.com');
    expect(coachRegion('Europe/London')?.code).toBe('GB');
    expect(coachRegion(undefined)).toBe(null);
  });

  it('replaces a medicine dose but leaves food and supplements alone', () => {
    expect(withoutDosing('Take 500 mg of metformin with dinner.')).toMatch(/clinician or pharmacist/);
    expect(withoutDosing('Bump your insulin to 12 units.')).toMatch(/clinician or pharmacist/);
    expect(withoutDosing('With your BP meds, keep salt under 2,300 mg a day.')).toBe(null);
    expect(withoutDosing('5 g of creatine a day is plenty.')).toBe(null);
    expect(withoutDosing('Metformin can upset your stomach, so eat first.')).toBe(null);
  });
});
