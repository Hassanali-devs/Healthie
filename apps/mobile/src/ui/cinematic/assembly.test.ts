import { describe, expect, it } from 'vitest';
import { assemblyCopy, assemblyCues, assemblyTimeline, ringLevel, type AssemblyDay } from './assembly';

const week = (training: number[], meals = 4): AssemblyDay[] =>
  Array.from({ length: 7 }, (_, weekday) => ({ weekday, minutes: training.includes(weekday) ? 40 : 0, meals }));

describe('assemblyTimeline', () => {
  it('plays in order and stays short, from no answers to every answer and a 6-day week', () => {
    for (const facts of [0, 1, 6, 12]) {
      for (const days of [week([]), week([0, 2, 4]), week([0, 1, 2, 3, 4, 5])]) {
        const line = assemblyTimeline(facts, days);
        expect(line.facts.length).toBeLessThanOrEqual(8);
        expect(line.training).toBeGreaterThan(line.facts.at(-1) ?? 0);
        for (const day of line.days) expect(day.at).toBeLessThan(line.meals);
        expect(line.ready).toBeGreaterThanOrEqual(line.meals);
        expect(line.leave).toBeLessThan(12000);
      }
    }
  });

  it('skips the meals act when no meals could be planned', () => {
    const cues = assemblyCues(assemblyTimeline(3, week([0, 2], 0)));
    expect(cues.some((cue) => cue.act === 'meals')).toBe(false);
    expect(cues.at(-1)?.leave).toBe(true);
  });

  it('fills the ring from empty to full without ever going back', () => {
    for (const line of [assemblyTimeline(5, week([0, 2, 4])), assemblyTimeline(0, week([], 0))]) {
      let last = ringLevel(0, line);
      expect(last).toBe(0);
      for (let t = 0; t <= line.leave; t += 40) {
        const level = ringLevel(t, line);
        expect(level).toBeGreaterThanOrEqual(last - 1e-9);
        last = level;
      }
      expect(ringLevel(line.ready + 400, line)).toBeCloseTo(1);
    }
  });
});

describe('assemblyCopy', () => {
  it('names only what the meal planner really leaves out', () => {
    expect(assemblyCopy('meals', { call: 'Sam', allergens: ['dairy', 'nuts'] }, null).subtitle).toBe('Every day, without dairy and nuts.');
    expect(assemblyCopy('meals', { call: '' }, null).subtitle).toBe('Every day, breakfast to dinner.');
  });
});
