import type { FastifyReply, FastifyRequest } from 'fastify';

type RateBucket = { count: number; resetAt: number };

const buckets = new Map<string, RateBucket>();

/** Soft auth: require Bearer when SUPABASE_URL is configured; allow local anon for device LAN testing. */
export async function requireSnapAuth(request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  const supabaseUrl = process.env.SUPABASE_URL?.trim() || process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const authHeader = request.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  // Local development without a session still works when ALLOW_ANON_SNAP=1 (default in non-production).
  const allowAnon =
    process.env.ALLOW_ANON_SNAP === '1' ||
    (!process.env.VERCEL && process.env.ALLOW_ANON_SNAP !== '0');

  let userId = 'anon';

  if (token && supabaseUrl) {
    const verified = await verifySupabaseJwt(token, supabaseUrl);
    if (!verified) {
      reply.code(401).send({ error: 'unauthorized', message: 'Invalid or expired session.' });
      return null;
    }
    userId = verified;
  } else if (!allowAnon) {
    reply.code(401).send({ error: 'unauthorized', message: 'Sign in required for Snap.' });
    return null;
  }

  const route = request.url.split('?')[0] ?? '';
  const bucket = route.includes('/coach/') ? 'coach' : 'snap';
  const limit = bucket === 'coach' ? 60 : 30;
  if (!checkRateLimit(userId, bucket, limit)) {
    reply.code(429).send({
      error: 'rate_limited',
      message: bucket === 'coach' ? 'Too many coach requests. Try again shortly.' : 'Too many Snap requests. Try again shortly.',
    });
    return null;
  }

  return userId;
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

/** Per-route rate limit: snap ~30 / coach ~60 per user per rolling 10 minutes. */
function checkRateLimit(userId: string, prefix = 'snap', limit = 30): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const key = `${prefix}:${userId}`;
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  return true;
}
