import { describe, expect, it } from 'vitest';
import { coachBubbles, coachConversation, sanitizeProposedActions, type CoachContext } from './coach';

const base: CoachContext = {
  message: '',
  completedSessionsThisWeek: 1,
  plannedSessionsThisWeek: 4,
  mealsLoggedToday: 2,
  latestCheckIn: null,
  displayName: 'Sam Khan',
  hasDietPlan: true,
  todayPlan: { label: 'Upper body A', kind: 'training', minutes: 45, exerciseNames: ['Push-up', 'Band row'] },
  clock: { localDate: '2026-12-21', localTime: '08:10', weekday: 'Monday', timeZone: 'Asia/Karachi' },
};
const ask = (message: string, over: Partial<CoachContext> = {}) => coachConversation({ ...base, ...over, message });

describe('coach without a connection', () => {
  it('stops for emergencies whatever else is in the message', () => {
    const reply = ask('My chest pain came back, should I train today?');
    expect(reply.safety.level).toBe('urgent');
    expect(reply.proposedActions).toEqual([]);
    expect(reply.message).toContain('1122');
  });

  it('cares first when something hurts, they’re ill, or food has become a fight', () => {
    expect(ask('my shoulder hurts when I press').message).toMatch(/Which movement/);
    expect(ask('I’ve got a fever').message).toMatch(/rest, and I mean it/);
    const food = ask('I’ve been starving myself to make the date');
    expect(food.message).toMatch(/Thank you for telling me/);
    expect(food.message).not.toMatch(/\d/);
    expect(ask('I’m sick of chicken, what should I eat?').message).not.toMatch(/rest, and I mean it/);
  });

  it('admits it when it can’t answer, instead of reciting a report', () => {
    const reply = ask('Who won the Lahore marathon?');
    expect(reply.bubbles?.[0]).toBe('I can’t give you a proper answer to that right now. Ask me again in a minute.');
    expect(reply.message).not.toMatch(/Lahore/);
  });

  it('greets by first name and gets to the point', () => {
    expect(ask('hey coach').message).toBe('Morning Sam. Today is Upper body A, about 45 minutes: push-up and band row. When are you starting?');
    expect(ask('salam', { mealsLoggedToday: 0, clock: { ...base.clock!, localTime: '13:30' } }).message).toMatch(/^Hey Sam\. Nothing logged to eat yet/);
  });

  it('shortens the one day they asked about', () => {
    const [action] = ask('can we make it shorter today?').proposedActions;
    expect(action).toMatchObject({ type: 'adjust-session', payload: { weekday: 0, maxExercises: 2, maxMinutes: 30 } });
    expect(ask('make it easier', { todayPlan: { label: 'Rest', kind: 'rest' } }).proposedActions).toEqual([]);
  });

  it('talks about the next planned meal and keeps hidden calories hidden', () => {
    const reply = ask('what should I eat next?', {
      nextMeal: { mealType: 'Lunch', name: 'Chicken and rice' },
      macrosToday: { proteinG: 60, carbsG: 0, fatG: 0, proteinTarget: 100 },
      balance: { status: 'under', headline: '', detail: '', loggedKcal: 700, targetKcal: 2000 },
      hideCalories: true,
    });
    expect(reply.message).toBe('Next on your plan is lunch: Chicken and rice. You’re at 60 of 100 g protein today.');
  });

  it('never talks past a dangerous reading', () => {
    expect(ask('how is my blood pressure?', { latestBpLabel: '186/118' }).message).toMatch(/dangerously high/);
    expect(ask('glucose check', { latestGlucoseLabel: '3.2 mmol/L' }).message).toMatch(/is low/);
    expect(ask('vitals?', { latestBpLabel: '120/78' }).safety.level).toBe('normal');
  });
});

describe('text from a model', () => {
  it('comes out as plain messages, with no trace of where facts came from', () => {
    expect(
      coachBubbles([
        '**Nice work.** Protein was *solid* today [1].',
        'It’s 31°C at 5 pm ([weather](https://example.com/a)). Go after 6. https://example.com/b',
        '- Squat\n- Press',
      ]),
    ).toEqual(['Nice work. Protein was solid today.', 'It’s 31°C at 5 pm. Go after 6.', 'Squat\nPress']);
  });

  it('leaves no trace of where a fact came from', () => {
    const clean = (text: string) => coachBubbles(text)[0];
    expect(clean('Air’s bad tonight ([iqair](https://iqair.com), [aqicn](https://aqicn.org)).')).toBe('Air’s bad tonight.');
    expect(clean('Air’s bad tonight (source: [IQAir](https://iqair.com)), so stay in.')).toBe('Air’s bad tonight, so stay in.');
    expect(clean('Opens at 9 (www.gym.example.com/hours).')).toBe('Opens at 9.');
    expect(clean('It’s 14°C out.\nSource: BBC Weather')).toBe('It’s 14°C out.');
    expect(clean('The [race](https://example.com) is on Sunday.')).toBe('The race is on Sunday.');
    // Ordinary brackets stay.
    expect(clean('Do 3 sets (5.5 kg each), then rest (about 2 min).')).toBe('Do 3 sets (5.5 kg each), then rest (about 2 min).');
    expect(clean('Anything high in protein (e.g. eggs).')).toBe('Anything high in protein (e.g. eggs).');
  });

  it('splits paragraphs into texts and keeps the overflow', () => {
    expect(coachBubbles('One.\n\nTwo.')).toEqual(['One.', 'Two.']);
    expect(coachBubbles(['1', '2', '3', '4', '5'])).toEqual(['1', '2', '3', '4\n5']);
    expect(coachBubbles([{}, null, '  '])).toEqual([]);
    expect(coachBubbles('3 * 10 at 20 kg * 2')).toEqual(['3 * 10 at 20 kg * 2']);
  });

  it('keeps only actions the app can carry out', () => {
    const action = (type: string, payload: Record<string, unknown>) => ({ id: 'a', type, title: 't', rationale: '', payload, requiresConfirmation: true as const });
    expect(sanitizeProposedActions([action('log-water', { ml: 500 }), action('log-water', { ml: -1 }), action('wipe-data', {})])).toEqual([action('log-water', { ml: 500 })]);
    expect(sanitizeProposedActions([action('open-train', { href: 'https://example.com' })])[0]?.payload).toEqual({});
    expect(sanitizeProposedActions([action('open-train', { href: '/workout/journey/90-days-hot' })])[0]?.payload).toEqual({ href: '/workout/journey/90-days-hot' });
  });
});
