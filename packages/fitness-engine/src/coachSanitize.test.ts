import { describe, expect, it } from 'vitest';
import { sanitizeCoachMessage } from './coach';

describe('sanitizeCoachMessage', () => {
  it('extracts message from valid JSON', () => {
    const raw = JSON.stringify({
      message: 'Hey Hassan — you look on track today.',
      proposedActions: [{ id: 'x', type: 'open-train', title: 'Train' }],
    });
    expect(sanitizeCoachMessage(raw)).toBe('Hey Hassan — you look on track today.');
  });

  it('strips leaked proposedActions tail from prose', () => {
    const raw =
      'Hey Hassan — you are at 877 kcal.","proposedActions":[{"id":"open-upper-b","type":"open-train","title":"Start Upper body B"}]';
    expect(sanitizeCoachMessage(raw)).toBe('Hey Hassan — you are at 877 kcal.');
  });

  it('handles truncated JSON with message key visible', () => {
    const raw =
      '{"message":"Shorten today to the main lifts.","proposedActions":[{"id":"a","type":"adjust-session"';
    expect(sanitizeCoachMessage(raw)).toBe('Shorten today to the main lifts.');
  });

  it('returns empty for schema-only junk', () => {
    expect(sanitizeCoachMessage('{"proposedActions":[]}')).toBe('');
  });

  it('keeps normal prose', () => {
    expect(sanitizeCoachMessage('Ask me about training or fuel.')).toBe('Ask me about training or fuel.');
  });
});
