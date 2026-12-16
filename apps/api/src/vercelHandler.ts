import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildApp } from './app.js';

type App = ReturnType<typeof buildApp>;
let app: App | null = null;

async function getApp(): Promise<App> {
  if (!app) {
    app = buildApp();
    await app.ready();
  }
  return app;
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/** Vercel / Node serverless adapter using Fastify inject (reliable on serverless). */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const instance = await getApp();
  const url = req.url || '/';
  const method = (req.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers[key] = value;
    else if (Array.isArray(value)) headers[key] = value.join(',');
  }

  const raw = method === 'GET' || method === 'HEAD' ? undefined : await readBody(req);
  const response = await instance.inject({
    method: method as 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS',
    url,
    headers,
    payload: raw,
  });

  res.statusCode = response.statusCode;
  for (const [key, value] of Object.entries(response.headers)) {
    if (value === undefined) continue;
    res.setHeader(key, Array.isArray(value) ? value.map(String) : String(value));
  }
  res.end(response.body);
}
