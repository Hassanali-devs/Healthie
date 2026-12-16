#!/usr/bin/env node
/**
 * Snap accuracy eval harness.
 *
 * Usage:
 *   node --env-file=../../.env apps/api/eval/run.mjs
 *   SNAP_EVAL_DIR=./photos node --env-file=../../.env apps/api/eval/run.mjs
 *
 * Place labelled JPEGs named after fixture ids in SNAP_EVAL_DIR (default: apps/api/eval/photos).
 * Reports identification hit-rate and kcal band coverage. Does not claim 100% accuracy.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixtures = JSON.parse(readFileSync(join(__dirname, 'fixtures.json'), 'utf8'));
const photoDir = process.env.SNAP_EVAL_DIR || join(__dirname, 'photos');
const apiUrl = (process.env.EXPO_PUBLIC_API_URL || process.env.API_URL || 'http://127.0.0.1:8787').replace(/\/$/, '');

function includesAny(text, hints) {
  if (!hints?.length) return true;
  const hay = text.toLowerCase();
  return hints.some((hint) => hay.includes(String(hint).toLowerCase()));
}

async function analyze(base64) {
  const response = await fetch(`${apiUrl}/v1/snap/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64: base64, mimeType: 'image/jpeg', source: 'camera' }),
  });
  const json = await response.json();
  return { status: response.status, json };
}

const results = [];
console.log(`Snap eval → ${apiUrl}`);
console.log(`Photos dir: ${photoDir}`);

if (!existsSync(photoDir)) {
  console.log('No photos directory yet. Create apps/api/eval/photos and add labelled JPEGs named after fixture ids.');
  console.log('Fixture ids:', fixtures.map((f) => f.id).join(', '));
  process.exit(0);
}

const files = readdirSync(photoDir).filter((f) => /\.(jpe?g|png)$/i.test(f));
for (const fixture of fixtures) {
  const match = files.find((f) => f.toLowerCase().startsWith(fixture.id.toLowerCase()));
  if (!match) {
    results.push({ id: fixture.id, skipped: true, reason: 'missing photo' });
    continue;
  }
  const bytes = readFileSync(join(photoDir, match));
  const base64 = bytes.toString('base64');
  const { status, json } = await analyze(base64);
  if (status !== 200 || !json?.kind) {
    results.push({ id: fixture.id, ok: false, status, error: json?.error || json?.message || 'failed' });
    continue;
  }

  const titleHit = includesAny(json.title || '', fixture.expectedTitleIncludes);
  const itemText = (json.items || []).map((i) => i.name).join(' ');
  const itemHit = includesAny(`${json.title} ${itemText}`, fixture.expectedItemHints);
  const midKcal = json.kcalRange ? (json.kcalRange.low + json.kcalRange.high) / 2 : 0;
  const kcalOk =
    fixture.kind === 'not_food' || fixture.kind === 'grocery_shelf'
      ? true
      : midKcal >= fixture.kcalBand.low && midKcal <= fixture.kcalBand.high;
  const kindOk = json.kind === fixture.kind || (fixture.kind === 'meal' && json.kind === 'drink');

  results.push({
    id: fixture.id,
    ok: kindOk && (titleHit || itemHit) && kcalOk,
    kindOk,
    titleHit,
    itemHit,
    kcalOk,
    kind: json.kind,
    title: json.title,
    midKcal: Math.round(midKcal),
    confidence: json.confidence,
  });
}

const scored = results.filter((r) => !r.skipped);
const hits = scored.filter((r) => r.ok).length;
console.log(JSON.stringify({ summary: { scored: scored.length, hits, accuracy: scored.length ? hits / scored.length : 0 }, results }, null, 2));
