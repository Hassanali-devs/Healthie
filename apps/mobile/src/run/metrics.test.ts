import { describe, expect, it } from 'vitest';
import { estimateCalories, indoorTitleFrom, runTitleFrom } from './metrics';

describe('free run titles', () => {
  it('never claims a run type from distance alone', () => {
    for (const km of [0.5, 3, 6, 9]) {
      expect(runTitleFrom(km * 1000, '2026-12-20')).toBe('Outdoor run');
      expect(indoorTitleFrom(km * 1000)).toBe('Indoor run');
    }
    expect(runTitleFrom(12_000, '2026-12-20')).toBe('Long run');
  });
});

describe('calories', () => {
  it('counts walking lower than running', () => {
    expect(Math.round(estimateCalories(5000, 80))).toBe(414);
    expect(Math.round(estimateCalories(5000, 80, true))).toBe(280);
  });
});
