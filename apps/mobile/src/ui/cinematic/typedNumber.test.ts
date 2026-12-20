import { describe, expect, it } from 'vitest';
import { parseTypedClock, parseTypedFeetInches, parseTypedNumber, snapTyped } from './typedNumber';

describe('parseTypedNumber', () => {
  it('reads plain and comma decimals', () => {
    expect(parseTypedNumber('92.2')).toBe(92.2);
    expect(parseTypedNumber('92,2')).toBe(92.2);
    expect(parseTypedNumber('2,000')).toBe(2000);
    expect(parseTypedNumber('2,000.5')).toBe(2000.5);
  });

  it('rejects empty and junk', () => {
    expect(parseTypedNumber('')).toBeNull();
    expect(parseTypedNumber('kg')).toBeNull();
  });
});

describe('parseTypedClock', () => {
  it('reads colon, packed, and hour-only times', () => {
    expect(parseTypedClock('22:00')).toBe(22 * 60);
    expect(parseTypedClock('7:30')).toBe(7 * 60 + 30);
    expect(parseTypedClock('2200')).toBe(22 * 60);
    expect(parseTypedClock('730')).toBe(7 * 60 + 30);
    expect(parseTypedClock('22')).toBe(22 * 60);
  });
});

describe('parseTypedFeetInches', () => {
  it('reads inches and feet-and-inches', () => {
    expect(parseTypedFeetInches('70')).toBe(70);
    expect(parseTypedFeetInches("5'10")).toBe(70);
    expect(parseTypedFeetInches('5′10″')).toBe(70);
    expect(parseTypedFeetInches('5 10')).toBe(70);
    expect(parseTypedFeetInches('5')).toBe(60);
  });
});

describe('snapTyped', () => {
  it('clamps and lands on the dial step', () => {
    expect(snapTyped(92.24, 30, 250, 0.1)).toBe(92.2);
    expect(snapTyped(12, 30, 250, 0.1)).toBe(30);
    expect(snapTyped(400, 30, 250, 0.1)).toBe(250);
  });
});
