import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';

/*
 * Reads the numbers off a blood test report so the coach can explain them and fit the plan around them.
 * Nothing is kept: the file goes to the model and back, and is never written down or logged here.
 */

/** The markers FLEX understands. Anything else on the report is left out. */
export const LAB_MARKERS = [
  'vitamin_d',
  'b12',
  'ferritin',
  'iron',
  'hemoglobin',
  'hba1c',
  'fasting_glucose',
  'total_cholesterol',
  'ldl',
  'hdl',
  'triglycerides',
  'tsh',
  'creatinine',
  'egfr',
  'alt',
  'ast',
  'calcium',
] as const;

export type LabMarker = (typeof LAB_MARKERS)[number];

const DEADLINE_MS = 90_000;
/** Base64 of about 8 MB of file; the server refuses bodies over 12 MB. */
export const MAX_REPORT_BASE64 = 11_000_000;

export function reportModel(): string {
  return process.env.ANTHROPIC_REPORT_MODEL?.trim() || process.env.ANTHROPIC_MODEL?.trim() || 'claude-opus-5-5';
}

const SYSTEM = `You read blood test reports for a fitness coaching app, so a coach can explain the numbers in plain words.
Read only what is printed. Never guess a value, a unit or a range that isn't on the page.
For each of these markers that appears, give one entry: ${LAB_MARKERS.join(', ')}.
- value: the number as printed. unit: the unit as printed (e.g. ng/mL, nmol/L, %, mg/dL, mmol/L, pg/mL, mIU/L, U/L).
- ref_low / ref_high: the lab's own reference range for that line; null for a side the lab didn't print.
- flag: "low", "high" or "normal" only when the lab marked it or the value is clearly outside its printed range; otherwise null.
- "25-OH vitamin D" is vitamin_d. "Glycated haemoglobin" is hba1c. "Glucose, fasting" is fasting_glucose. "ALT/SGPT" is alt.
taken_on: the date the sample was collected, as YYYY-MM-DD, or null if not printed.
If the file is not a lab report, set is_lab_report to false and return no markers.
Do not include names, ID numbers, addresses or anything else that identifies the person.`;

const nullable = (type: 'number' | 'string') => ({ anyOf: [{ type }, { type: 'null' }] });

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['is_lab_report', 'taken_on', 'markers'],
  properties: {
    is_lab_report: { type: 'boolean' },
    taken_on: nullable('string'),
    markers: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['marker', 'value', 'unit', 'ref_low', 'ref_high', 'flag'],
        properties: {
          marker: { type: 'string', enum: [...LAB_MARKERS] },
          value: { type: 'number' },
          unit: { type: 'string' },
          ref_low: nullable('number'),
          ref_high: nullable('number'),
          flag: { anyOf: [{ type: 'string', enum: ['low', 'normal', 'high'] }, { type: 'null' }] },
        },
      },
    },
  },
} as const;

const replySchema = z.object({
  is_lab_report: z.boolean(),
  taken_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .catch(null),
  markers: z.array(z.unknown()).max(40),
});

const markerSchema = z.object({
  marker: z.enum(LAB_MARKERS),
  value: z.number().finite(),
  unit: z.string().max(20),
  ref_low: z.number().finite().nullable(),
  ref_high: z.number().finite().nullable(),
  flag: z.enum(['low', 'normal', 'high']).nullable(),
});

export type LabReading = { marker: LabMarker; value: number; unit: string; refLow: number | null; refHigh: number | null; flag: 'low' | 'normal' | 'high' | null };
export type LabReport = { isLabReport: boolean; takenOn: string | null; markers: LabReading[] };

export const labReportRequestSchema = z.object({
  fileBase64: z.string().min(16).max(MAX_REPORT_BASE64),
  mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif']),
});

export type LabReportRequest = z.infer<typeof labReportRequestSchema>;

type Outcome = { ok: true; report: LabReport } | { ok: false; status: number; error: string; message: string };

/** The markers on a report, or why they couldn't be read. */
export async function readLabReport(input: LabReportRequest): Promise<Outcome> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return { ok: false, status: 503, error: 'unavailable', message: 'Reading reports isn’t set up on this server.' };
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: DEADLINE_MS });
  const file: Anthropic.Beta.BetaContentBlockParam =
    input.mimeType === 'application/pdf'
      ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: input.fileBase64 } }
      : { type: 'image', source: { type: 'base64', media_type: input.mimeType, data: input.fileBase64 } };
  try {
    const response = await client.beta.messages.create({
      model: reportModel(),
      max_tokens: 16000,
      system: SYSTEM,
      messages: [{ role: 'user', content: [file, { type: 'text', text: 'Read the markers on this report.' }] }],
      // Reading numbers right matters more than speed here.
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      // If the model declines for policy reasons, the API retries on its own substitute.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
    if (response.stop_reason === 'refusal') return { ok: false, status: 422, error: 'declined', message: 'That file couldn’t be read. Try a clear photo of the results page.' };
    const text = response.content.find((block) => block.type === 'text');
    const parsed = text && text.type === 'text' ? replySchema.safeParse(safeJson(text.text)) : null;
    if (!parsed?.success) return { ok: false, status: 502, error: 'unreadable', message: 'The report couldn’t be read this time. Try again, or send a clearer photo.' };
    const { is_lab_report, taken_on, markers } = parsed.data;
    return {
      ok: true,
      report: {
        isLabReport: is_lab_report,
        takenOn: taken_on,
        // A line that isn't one of FLEX's markers, or doesn't read cleanly, is left out rather than failing the report.
        markers: is_lab_report
          ? markers
              .map((item) => markerSchema.safeParse(item))
              .flatMap((result) => (result.success ? [result.data] : []))
              .map((item) => ({ marker: item.marker, value: item.value, unit: item.unit, refLow: item.ref_low, refHigh: item.ref_high, flag: item.flag }))
          : [],
      },
    };
  } catch (error) {
    // Only the kind of failure is logged, never the file or what was read from it.
    console.warn('[report] anthropic error', error instanceof Anthropic.APIError ? error.status : error instanceof Error ? error.name : 'unknown');
    return { ok: false, status: 502, error: 'unavailable', message: 'The report couldn’t be read right now. Try again in a minute.' };
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
