import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MILESTONE_COUNTS } from './streakMath';

const flexRoot = join(__dirname, '../../assets/flex');

describe('FLEX gamification catalog integrity', () => {
  it('has 36 achievements with locked and unlocked art', () => {
    const catalog = JSON.parse(readFileSync(join(flexRoot, 'gamification/achievement-catalog.json'), 'utf8')) as {
      id: string;
      number: number;
      unlocked: string;
      locked: string;
    }[];
    expect(catalog).toHaveLength(36);
    const ids = new Set(catalog.map((row) => row.id));
    expect(ids.size).toBe(36);
    for (const row of catalog) {
      expect(existsSync(join(flexRoot, row.unlocked.replace(/^gamification\//, 'gamification/')))).toBe(true);
      expect(existsSync(join(flexRoot, row.locked.replace(/^gamification\//, 'gamification/')))).toBe(true);
      // Paths in catalog are relative to assets/flex
      expect(existsSync(join(flexRoot, row.unlocked))).toBe(true);
      expect(existsSync(join(flexRoot, row.locked))).toBe(true);
    }
  });

  it('has milestone art for every lifetime count', () => {
    const catalog = JSON.parse(readFileSync(join(flexRoot, 'gamification/milestone-catalog.json'), 'utf8')) as {
      count: number;
      asset: string;
    }[];
    expect(catalog.map((row) => row.count).sort((a, b) => a - b)).toEqual([...MILESTONE_COUNTS]);
    for (const row of catalog) {
      expect(existsSync(join(flexRoot, row.asset))).toBe(true);
    }
  });

  it('has six opt-in challenges', () => {
    const catalog = JSON.parse(readFileSync(join(flexRoot, 'gamification/challenge-catalog.json'), 'utf8')) as unknown[];
    expect(catalog).toHaveLength(6);
  });
});
