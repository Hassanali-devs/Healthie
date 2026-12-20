import type { FastifyReply, FastifyRequest } from 'fastify';

/** What a call spends: a coach reply, a voice note to write out, a photo to read, or a barcode to look up. */
export type CallKind = 'coach' | 'voice' | 'snap' | 'lookup' | 'report';

/**
 * How many calls one caller gets. Signed-in people are counted by account, anyone else by IP address,
 * and anonymous callers get a much smaller day. `burst` is per 10 minutes, the others per 24 hours.
 * Counts live in memory, so each server instance keeps its own: a ceiling on abuse, not an exact meter.
 */
export const LIMITS: Record<CallKind, { burst: number; daily: number; anonDaily: number }> = {
  coach: { burst: 30, daily: 150, anonDaily: 30 },
  voice: { burst: 20, daily: 80, anonDaily: 15 },
  snap: { burst: 20, daily: 80, anonDaily: 15 },
  lookup: { burst: 60, daily: 400, anonDaily: 100 },
  // Reports are big and rare: a few a day is plenty.
  report: { burst: 5, daily: 10, anonDaily: 2 },
};

const BURST_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const BUSY: Record<CallKind, string> = {
  coach: 'That’s a lot of messages for now. Give it a little while.',
  voice: 'That’s a lot of voice notes for now. Type it, or try again later.',
  snap: 'That’s a lot of Snaps for now. Try again in a little while.',
  lookup: 'That’s a lot of lookups for now. Try again in a little while.',
  report: 'That’s a lot of reports for today. Try again tomorrow.',
};

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

/**
 * Who is calling, or null once a 401 or 429 has been sent. A Supabase session is checked when one is sent.
 * Without one, calls are allowed only when ALLOW_ANON_SNAP=1, or off Vercel (local and LAN testing)
 * unless ALLOW_ANON_SNAP=0.
 */
export async function requireCaller(request: FastifyRequest, reply: FastifyReply, kind: CallKind): Promise<string | null> {
  const supabaseUrl = process.env.SUPABASE_URL?.trim() || process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const authHeader = request.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const allowAnon = process.env.ALLOW_ANON_SNAP === '1' || (!process.env.VERCEL && process.env.ALLOW_ANON_SNAP !== '0');

  let caller: string;
  if (token && supabaseUrl) {
    const verified = await verifySupabaseJwt(token, supabaseUrl);
    if (!verified) {
      reply.code(401).send({ error: 'unauthorized', message: 'Invalid or expired session.' });
      return null;
    }
    caller = `user:${verified}`;
  } else if (allowAnon) {
    caller = `ip:${clientIp(request)}`;
  } else {
    reply.code(401).send({ error: 'unauthorized', message: 'Sign in to use this.' });
    return null;
  }

  const limits = LIMITS[kind];
  const now = Date.now();
  const windows = [
    { key: `${kind}:10m:${caller}`, limit: limits.burst, ms: BURST_MS },
    { key: `${kind}:day:${caller}`, limit: caller.startsWith('user:') ? limits.daily : limits.anonDaily, ms: DAY_MS },
  ];
  const full = windows.find((window) => !hasRoom(window.key, window.limit, now));
  if (full) {
    const resetAt = buckets.get(full.key)?.resetAt ?? now;
    reply
      .code(429)
      .header('retry-after', String(Math.max(1, Math.ceil((resetAt - now) / 1000))))
      .send({ error: 'rate_limited', message: BUSY[kind] });
    return null;
  }
  for (const window of windows) spend(window.key, window.ms, now);
  return caller;
}

/** On Vercel the edge sets these from the real connection, so a caller can't pick their own. */
function clientIp(request: FastifyRequest): string {
  const real = request.headers['x-real-ip'];
  const forwarded = request.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim();
  return (typeof real === 'string' && real.trim()) || first || request.ip || 'unknown';
}

function hasRoom(key: string, limit: number, now: number): boolean {
  const bucket = buckets.get(key);
  return !bucket || bucket.resetAt <= now || bucket.count < limit;
}

function spend(key: string, windowMs: number, now: number): void {
  const bucket = buckets.get(key);
  if (bucket && bucket.resetAt > now) {
    bucket.count += 1;
    return;
  }
  if (buckets.size > 20_000) {
    for (const [stale, old] of buckets) if (old.resetAt <= now) buckets.delete(stale);
  }
  buckets.set(key, { count: 1, resetAt: now + windowMs });
}

/** Only for tests: start every count again. */
export function resetUsageForTests(): void {
  buckets.clear();
}

async function verifySupabaseJwt(token: string, supabaseUrl: string): Promise<string | null> {
  try {
    const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: process.env.SUPABASE_ANON_KEY?.trim() || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() || '',
      },
    });
    if (!response.ok) return null;
    const json = (await response.json()) as { id?: string };
    return json.id ?? null;
  } catch {
    return null;
  }
}
