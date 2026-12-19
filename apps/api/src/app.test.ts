import { describe, expect, it } from 'vitest';
import { buildApp } from './app.js';

describe('api', () => {
  it('reports health and refuses imported health on the coach route', async () => {
    const app = buildApp();
    const health = await app.inject({ method: 'GET', url: '/health' });
    expect(health.statusCode).toBe(200);
    expect(health.json()).toMatchObject({ healthSync: 'not-accepted' });

    const blocked = await app.inject({
      method: 'POST',
      url: '/v1/coach/reply',
      payload: {
        message: 'How is my sleep?',
        completedSessionsThisWeek: 0,
        plannedSessionsThisWeek: 3,
        mealsLoggedToday: 0,
        latestCheckIn: null,
        importedHealth: { steps: 1000 },
      },
    });
    expect(blocked.statusCode).toBe(400);
    expect(blocked.json().error).toBe('imported_health_not_accepted');

    const allowed = await app.inject({
      method: 'POST',
      url: '/v1/coach/reply',
      payload: {
        message: 'What did I log?',
        completedSessionsThisWeek: 1,
        plannedSessionsThisWeek: 3,
        mealsLoggedToday: 2,
        latestCheckIn: null,
      },
    });
    expect(allowed.statusCode).toBe(200);
    expect(allowed.json().message).toContain('1 of 3');
    await app.close();
  });

  it('searches fixtures without pretending they are USDA records', async () => {
    const app = buildApp();
    const response = await app.inject({ method: 'GET', url: '/v1/foods/search?q=roti' });
    expect(response.statusCode).toBe(200);
    expect(response.json().source).toBe('fixture-approximate');
    expect(response.json().foods[0].name).toContain('roti');
    await app.close();
  });

  it('analyzes a sample snap without inventing a dead-end', async () => {
    const app = buildApp();
    const response = await app.inject({
      method: 'POST',
      url: '/v1/snap/analyze',
      payload: { source: 'sample' },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.kind).toBe('meal');
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items[0].per100g.sugarG).toBeGreaterThanOrEqual(0);
    expect(body.items[0].per100g.saltG).toBeGreaterThanOrEqual(0);
    expect(body.verdict?.rating).toBeTruthy();
    expect(body.coachRemark).toBeTruthy();
    expect(String(body.coachRemark).toLowerCase()).toMatch(/sugar/);
    expect(String(body.coachRemark).toLowerCase()).toMatch(/salt/);
    expect(typeof body.shouldAutoLog).toBe('boolean');
    await app.close();
  });

  it('rejects oversized snap payloads with a typed error', async () => {
    const app = buildApp();
    const response = await app.inject({
      method: 'POST',
      url: '/v1/snap/analyze',
      payload: { source: 'camera', imageBase64: 'A'.repeat(6_000_001) },
    });
    expect(response.statusCode).toBe(413);
    expect(response.json().error).toBe('too_large');
    await app.close();
  });

  it('still analyzes when profile context exceeds contract limits', async () => {
    const app = buildApp();
    const response = await app.inject({
      method: 'POST',
      url: '/v1/snap/analyze',
      payload: {
        source: 'sample',
        profile: {
          memoryNotes: ['x'.repeat(400), 'y'.repeat(400)],
          goalLabel: 'z'.repeat(80),
          conditions: Array.from({ length: 20 }, (_, i) => `c${i}`),
        },
      },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().kind).toBe('meal');
    await app.close();
  });
});
