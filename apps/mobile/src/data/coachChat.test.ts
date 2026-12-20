import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COACH_RUNS, COACH_SCREENS, METRIC_PREFS, coachConversation, type CoachContext, type CoachProposedAction } from '@flex/fitness-engine';
import { describe, expect, it } from 'vitest';
import { sampleCoachFacts } from '../../../../packages/fitness-engine/src/coachFixture';
import { RUN_TYPES } from '../run/workouts/catalog';
import {
  cardsFromReply,
  chatHistory,
  chatStarters,
  coachSpeaksFirst,
  layoutChat,
  localStamp,
  recentCards,
  recentSources,
  reminderWhen,
  replyTexts,
  settleCards,
  viewCard,
  welcomeTexts,
  type CoachCard,
} from './coachChat';
import type { CoachMessageRow } from './db';

const TODAY = '2026-12-19';
let count = 0;

/** A message sent at a local time on this machine, wherever the tests run. */
function said(role: 'user' | 'coach', body: string, at: string, extra: Partial<CoachMessageRow> = {}): CoachMessageRow {
  const [date, time] = at.split(' ') as [string, string];
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const [hour, minute, second = 0] = time.split(':').map(Number) as [number, number, number?];
  count += 1;
  return {
    id: `m${count}`,
    role,
    body,
    kind: 'text',
    audioUri: null,
    durationMs: null,
    createdAt: new Date(year, month - 1, day, hour, minute, second).toISOString(),
    meta: null,
    ...extra,
  };
}

const card = (extra: Partial<CoachCard> = {}): CoachCard => ({ id: 'c1', type: 'log-water', title: 'Log water', payload: { ml: 500 }, status: 'open', ...extra });

describe('cards', () => {
  const action = (type: string, payload: Record<string, unknown>): CoachProposedAction => ({ id: type, type, title: 'Whatever the model said', rationale: '', payload, requiresConfirmation: true });

  it('keeps what the app can do and puts the dish on a planned meal', () => {
    const { diet } = sampleCoachFacts(TODAY);
    const cards = cardsFromReply([action('log-planned-meal', { mealType: 'Lunch' }), action('log-weight', { kg: 4 }), action('set-reminder', { text: 'Walk', time: '19:00' })], diet, TODAY);
    expect(cards.map((item) => item.type)).toEqual(['log-planned-meal', 'set-reminder']);
    const view = viewCard(cards[0]!, { units: METRIC_PREFS });
    expect(view?.title).toBe('Log your planned lunch');
    expect(view?.lines[1]).toMatch(/\d+ kcal, \d+ g protein/);
  });

  it('writes the card from its numbers, in their units', () => {
    const weighIn = card({ type: 'log-weight', title: 'Log 999 kg', payload: { kg: 90 } });
    expect(viewCard(weighIn)?.title).toBe('Log 90 kg');
    expect(viewCard(weighIn, { units: { ...METRIC_PREFS, weightUnit: 'lb' } })?.title).toMatch(/^Log 198\.4 lb$/);
    expect(viewCard(card({ type: 'log-weight', payload: { kg: 4000 } }))).toBeNull();
  });

  it('follows a plan change that was decided on its own screen', () => {
    const rows = [said('coach', 'Want me to move it?', `${TODAY} 09:00`, { meta: { cards: [card({ type: 'move-session', payload: { from: 0, to: 1 }, proposalId: 'p1' }), card({ id: 'c2' })] } })];
    const undo = { change: { plan: { was: 'a', now: 'b' } } };
    const [settled] = settleCards(rows, [{ id: 'p1', status: 'accepted', payload: { from: 0, to: 1, undo } }]);
    expect(settled?.meta?.cards?.map((item) => [item.status, item.undo])).toEqual([['done', undo], ['open', undefined]]);
    expect(settleCards(rows, [{ id: 'p1', status: 'rejected', payload: {} }])[0]?.meta?.cards?.[0]?.status).toBe('declined');
    expect(settleCards(rows, [{ id: 'p1', status: 'open', payload: {} }])[0]).toBe(rows[0]);
  });

  it('tells the coach which ones were tapped, newest first', () => {
    const rows = [
      said('coach', 'a', '2026-12-10 09:00', { meta: { cards: [card()] } }),
      said('coach', 'b', '2026-12-18 09:00', { meta: { cards: [card({ status: 'done' })] } }),
      said('coach', 'c', `${TODAY} 09:00`, { meta: { cards: [card({ payload: { ml: 750 } }), card({ type: 'open-train', title: 'Open Train', payload: {} })] } }),
    ];
    expect(recentCards(rows, TODAY)).toEqual([
      { localDate: TODAY, title: 'Log 750 ml of water', tapped: false },
      { localDate: '2026-12-18', title: 'Log 500 ml of water', tapped: true },
    ]);
  });
});

describe('the conversation', () => {
  it('reads several texts in a row as one turn, with the local time', () => {
    const rows = [
      said('user', 'had biryani', `${TODAY} 13:00:00`),
      said('coach', 'Nice.', `${TODAY} 13:00:20`),
      said('coach', 'How much of it?', `${TODAY} 13:00:21`),
      said('user', 'Voice note', `${TODAY} 13:02:00`, { kind: 'voice' }),
      said('user', 'one plate', `${TODAY} 13:03:00`),
    ];
    expect(chatHistory(rows)).toEqual([
      { role: 'user', body: 'had biryani', at: `${TODAY} 13:00` },
      { role: 'coach', body: 'Nice.\n\nHow much of it?', at: `${TODAY} 13:00` },
      { role: 'user', body: 'one plate', at: `${TODAY} 13:03` },
    ]);
  });

  it('puts the time on the last of a run, and a heading on each day', () => {
    const rows = [said('coach', 'a', '2026-12-18 21:00:00'), said('coach', 'b', '2026-12-18 21:00:01'), said('user', 'c', `${TODAY} 08:30`)];
    const layout = layoutChat(rows, TODAY);
    expect(layout.map((row) => row.last)).toEqual([false, true, true]);
    expect(layout.map((row) => row.day)).toEqual(['Yesterday', null, 'Today']);
    expect(layout[2]?.time).toBe('8:30 am');
  });

  it('lets the coach speak first once a day', () => {
    expect(coachSpeaksFirst([], TODAY)).toBe(true);
    expect(coachSpeaksFirst([said('user', 'hi', '2026-12-18 23:50')], TODAY)).toBe(true);
    expect(coachSpeaksFirst([said('user', 'hi', `${TODAY} 00:10`)], TODAY)).toBe(false);
  });

  it('keeps where a fact came from, for when they ask', () => {
    const rows = [said('coach', 'Rain from six.', `${TODAY} 16:00`, { meta: { sources: [{ title: 'Lahore weather', url: 'https://www.weather.example/lahore?x=1' }] } })];
    expect(recentSources(rows)).toEqual([{ said: 'Rain from six.', from: ['Lahore weather (weather.example)'] }]);
  });

  it('splits a reply into texts, also from a server that sends one block', () => {
    expect(replyTexts({ bubbles: ['One.', 'Two.'] })).toEqual(['One.', 'Two.']);
    expect(replyTexts({ message: 'One.\n\nTwo.' })).toEqual(['One.', 'Two.']);
    expect(replyTexts({ message: '{"proposedActions": []}' })).toEqual([]);
  });
});

describe('the coach’s own words', () => {
  it('says when a reminder goes off', () => {
    expect(reminderWhen({ hour: 21, minute: 30, date: null }, TODAY)).toBe('Every day at 9:30 pm');
    expect(reminderWhen({ hour: 7, minute: 0, date: '2026-12-20' }, TODAY)).toBe('Tomorrow at 7:00 am');
  });

  it('welcomes someone in plain words, with their own plan', () => {
    const texts = welcomeTexts({ name: 'Sara', days: 4, minutes: 45, first: { when: 'tomorrow', label: 'Upper body A' }, target: '60 kg', weeks: 16, wroteNote: false, askAllergies: true });
    expect(texts).toHaveLength(3);
    expect(texts[1]).toBe('Your week’s ready: 4 sessions, about 45 minutes each, with meals to match. Upper body A is up first, tomorrow. We’ve got 16 weeks to get you to 60 kg.');
    expect(texts.join(' ')).not.toMatch(/undefined|null|accountab|commit/i);
  });

  it('offers openers that fit the hour', () => {
    expect(chatStarters({ hour: 8, today: 'training', target: '80 kg', goal: 'composition' })).toContain('What should I have for breakfast?');
    expect(chatStarters({ hour: 23, today: null, target: null, goal: null })).toContain('I’m hungry and it’s late');
  });

  it('still has something to say without a connection', () => {
    const context: CoachContext = { message: 'Hey', opening: true, completedSessionsThisWeek: 0, plannedSessionsThisWeek: 0, mealsLoggedToday: 0, latestCheckIn: null };
    expect(replyTexts(coachConversation(context)).length).toBeGreaterThan(0);
  });
});

describe('what the coach can point at', () => {
  const app = join(fileURLToPath(new URL('.', import.meta.url)), '../../app');
  const folders = ['', '(tabs)', '(onboarding)'];

  it('opens only screens that exist', () => {
    const missing = Object.values(COACH_SCREENS)
      .map((screen) => screen.href.replace(/^\//, ''))
      .filter((path) => !existsSync(join(app, `${path}.tsx`)) && !existsSync(join(app, path, 'index.tsx')));
    expect(readdirSync(app)).toEqual(expect.arrayContaining(folders.filter(Boolean)));
    expect(missing).toEqual([]);
  });

  it('knows exactly the guided runs the app has', () => {
    expect(Object.keys(COACH_RUNS).sort()).toEqual(RUN_TYPES.map((run) => run.id).sort());
  });

  it('stamps local time, not UTC', () => {
    expect(localStamp(new Date(2026, 11, 19, 7, 5))).toBe('2026-12-19 07:05');
  });
});
