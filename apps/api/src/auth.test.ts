import Fastify from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LIMITS, requireCaller, resetUsageForTests, type CallKind } from './auth.js';

function appFor(kind: CallKind) {
  const app = Fastify();
  app.get('/call', async (request, reply) => {
    const caller = await requireCaller(request, reply, kind);
    if (!caller) return;
    return { caller };
  });
  return app;
}

async function call(app: ReturnType<typeof appFor>, headers: Record<string, string> = {}) {
  return app.inject({ method: 'GET', url: '/call', headers });
}

beforeEach(() => {
  resetUsageForTests();
  vi.stubEnv('VERCEL', '');
  vi.stubEnv('ALLOW_ANON_SNAP', '');
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.test');
  vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('who may call the paid routes', () => {
  it('counts anonymous callers by address, so one busy address does not block another', async () => {
    const app = appFor('voice');
    for (let i = 0; i < LIMITS.voice.anonDaily; i += 1) {
      expect((await call(app, { 'x-real-ip': '203.0.113.7' })).statusCode).toBe(200);
    }
    const blocked = await call(app, { 'x-real-ip': '203.0.113.7' });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toMatchObject({ error: 'rate_limited' });
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect((await call(app, { 'x-real-ip': '198.51.100.4' })).statusCode).toBe(200);
  });

  it('gives a signed-in person more than an anonymous day, then a fresh burst after ten minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-21T09:00:00Z'));
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ id: 'person-1' }), { status: 200 }));
    const app = appFor('voice');
    const signedIn = { authorization: 'Bearer good-token', 'x-real-ip': '203.0.113.7' };
    for (let i = 0; i < LIMITS.voice.burst; i += 1) {
      const response = await call(app, signedIn);
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ caller: 'user:person-1' });
    }
    expect(LIMITS.voice.burst).toBeGreaterThan(LIMITS.voice.anonDaily);
    expect((await call(app, signedIn)).statusCode).toBe(429);
    vi.setSystemTime(new Date('2026-12-21T09:11:00Z'));
    expect((await call(app, signedIn)).statusCode).toBe(200);
  });

  it('turns away a session Supabase does not recognise', async () => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 401 }));
    const response = await call(appFor('coach'), { authorization: 'Bearer stale-token' });
    expect(response.statusCode).toBe(401);
  });

  it('refuses anonymous calls on Vercel unless they are switched on', async () => {
    vi.stubEnv('VERCEL', '1');
    expect((await call(appFor('coach'))).statusCode).toBe(401);
    vi.stubEnv('ALLOW_ANON_SNAP', '1');
    expect((await call(appFor('coach'))).statusCode).toBe(200);
  });
});
