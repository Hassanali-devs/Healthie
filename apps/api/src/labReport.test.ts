import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from './app.js';
import { resetUsageForTests } from './auth.js';

type Sent = { url: string; body: Record<string, any> };
let sent: Sent[] = [];
let answer: () => Response;

const claude = (text: string, stop = 'end_turn') => () =>
  new Response(
    JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: stop, content: [{ type: 'text', text }], usage: { input_tokens: 1, output_tokens: 1 } }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );

/** A made-up report: low vitamin D, normal B12. */
const READ = {
  is_lab_report: true,
  taken_on: '2026-12-01',
  markers: [
    { marker: 'vitamin_d', value: 14, unit: 'ng/mL', ref_low: 30, ref_high: 100, flag: 'low' },
    { marker: 'b12', value: 420, unit: 'pg/mL', ref_low: 200, ref_high: 900, flag: 'normal' },
  ],
};

async function send(payload: Record<string, unknown>) {
  const app = buildApp();
  const response = await app.inject({ method: 'POST', url: '/v1/coach/report', payload });
  await app.close();
  return response;
}

beforeEach(() => {
  sent = [];
  answer = claude(JSON.stringify(READ));
  resetUsageForTests();
  vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
  vi.stubEnv('ANTHROPIC_REPORT_MODEL', '');
  vi.stubEnv('ANTHROPIC_MODEL', '');
  vi.stubEnv('ALLOW_ANON_SNAP', '1');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(input instanceof Request ? input.url : input), body: JSON.parse(String(init?.body ?? '{}')) });
    return answer();
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('POST /v1/coach/report', () => {
  it('reads the markers and ranges from a PDF', async () => {
    const response = await send({ fileBase64: 'JVBERi0xLjQKJcfsj6IK', mimeType: 'application/pdf' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      isLabReport: true,
      takenOn: '2026-12-01',
      markers: [
        { marker: 'vitamin_d', value: 14, unit: 'ng/mL', refLow: 30, refHigh: 100, flag: 'low' },
        { marker: 'b12', value: 420, unit: 'pg/mL', refLow: 200, refHigh: 900, flag: 'normal' },
      ],
    });
    const body = sent[0]!.body;
    expect(body.model).toBe('claude-opus-5-5');
    expect(body.messages[0].content[0]).toMatchObject({ type: 'document', source: { type: 'base64', media_type: 'application/pdf' } });
    expect(body.output_config.format.type).toBe('json_schema');
  });

  it('sends photos as images', async () => {
    await send({ fileBase64: 'iVBORw0KGgoAAAANSUhEUg', mimeType: 'image/png' });
    expect(sent[0]!.body.messages[0].content[0]).toMatchObject({ type: 'image', source: { media_type: 'image/png' } });
  });

  it('returns no markers for something that is not a report', async () => {
    answer = claude(JSON.stringify({ is_lab_report: false, taken_on: null, markers: [] }));
    const response = await send({ fileBase64: 'iVBORw0KGgoAAAANSUhEUg', mimeType: 'image/jpeg' });
    expect(response.json()).toEqual({ isLabReport: false, takenOn: null, markers: [] });
  });

  it('drops markers outside the list and refuses unknown file types', async () => {
    answer = claude(JSON.stringify({ ...READ, markers: [...READ.markers, { marker: 'psa', value: 1, unit: 'ng/mL', ref_low: null, ref_high: 4, flag: null }] }));
    const read = (await send({ fileBase64: 'iVBORw0KGgoAAAANSUhEUg', mimeType: 'image/png' })).json();
    expect(read.markers.map((item: { marker: string }) => item.marker)).toEqual(['vitamin_d', 'b12']);
    expect((await send({ fileBase64: 'iVBORw0KGgoAAAANSUhEUg', mimeType: 'text/html' })).statusCode).toBe(400);
  });

  it('keeps nothing: no file, no values in the logs', async () => {
    answer = () => new Response('{}', { status: 500 });
    const response = await send({ fileBase64: 'JVBERi0xLjQKJcfsj6IK', mimeType: 'application/pdf' });
    expect(response.statusCode).toBe(502);
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain('JVBERi0');
  });
});
