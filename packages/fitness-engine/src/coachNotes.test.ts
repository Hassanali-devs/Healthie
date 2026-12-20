import { describe, expect, it } from 'vitest';
import { afterSessionText, inQuietMinutes, planCoachNotes, type CoachNotesInput, type NoteDay } from './coachNotes';

const days: NoteDay[] = [
  { date: '2026-12-19', weekday: 5, session: 'Legs', sessionDone: false, run: null },
  { date: '2026-12-20', weekday: 6, session: null, sessionDone: false, run: 'Easy Run, 4 km' },
  { date: '2026-12-21', weekday: 0, session: 'Push', sessionDone: false, run: null },
];

function input(over: Partial<CoachNotesInput> = {}): CoachNotesInput {
  return {
    now: { date: '2026-12-19', minutes: 6 * 60 },
    days,
    muted: [],
    morningAt: { hour: 7, minute: 30 },
    quiet: { start: '22:00', end: '07:00' },
    name: 'Sam',
    weightGoal: false,
    lastWeighIn: null,
    sentByDay: {},
    ...over,
  };
}

describe('coach notes', () => {
  it('plans a morning message every day, a missed-session note on training days and the Sunday review', () => {
    const notes = planCoachNotes(input());
    expect(notes.map((note) => note.key)).toEqual(['morning:2026-12-19', 'missed:2026-12-19', 'morning:2026-12-20', 'weekly:2026-12-20', 'morning:2026-12-21', 'missed:2026-12-21']);
    expect(notes[0]!.body).toBe('Morning Sam. Legs today. I’ll check in after.');
    expect(notes[2]!.body).toMatch(/^Morning Sam\. Easy Run, 4 km today/);
  });

  it('skips what already passed today and sessions already done', () => {
    const later = planCoachNotes(input({ now: { date: '2026-12-19', minutes: 12 * 60 }, days: [{ ...days[0]!, sessionDone: true }, ...days.slice(1)] }));
    expect(later.some((note) => note.date === '2026-12-19')).toBe(false);
  });

  it('never sends more than three a day, counting messages already sent', () => {
    const notes = planCoachNotes(input({ weightGoal: true, sentByDay: { '2026-12-20': 1 } }));
    const sunday = notes.filter((note) => note.date === '2026-12-20');
    expect(sunday.map((note) => note.kind)).toEqual(['morning', 'weekly']);
    const busy = planCoachNotes(input({ sentByDay: { '2026-12-19': 3 } }));
    expect(busy.some((note) => note.date === '2026-12-19')).toBe(false);
  });

  it('respects quiet hours and each kind’s switch', () => {
    const early = planCoachNotes(input({ morningAt: { hour: 6, minute: 0 }, now: { date: '2026-12-19', minutes: 0 } }));
    expect(early[0]).toMatchObject({ kind: 'morning', minutes: 7 * 60 });
    const lateMissed = planCoachNotes(input({ quiet: { start: '19:00', end: '07:00' } }));
    expect(lateMissed.some((note) => note.kind === 'missed')).toBe(false);
    const muted = planCoachNotes(input({ muted: ['morning', 'weekly'] }));
    expect(muted.every((note) => note.kind === 'missed')).toBe(true);
    expect(inQuietMinutes(23 * 60, { start: '22:00', end: '07:00' })).toBe(true);
  });

  it('reminds about a weigh-in once, when a week has passed', () => {
    const notes = planCoachNotes(input({ weightGoal: true, lastWeighIn: '2026-12-13' }));
    expect(notes.filter((note) => note.kind === 'weighIn').map((note) => note.date)).toEqual(['2026-12-20']);
    expect(planCoachNotes(input({ weightGoal: false })).some((note) => note.kind === 'weighIn')).toBe(false);
  });

  it('writes the after-session note', () => {
    expect(afterSessionText({ kind: 'run', label: 'Easy Run', km: 5, heartEasy: true, next: null })).toBe(
      'Nice 5.0 km. Your heart rate stayed easy the whole way. Tomorrow is rest. Eat well and sleep well.',
    );
  });
});
