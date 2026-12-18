#!/usr/bin/env node
/**
 * Diff catalog exercise ids vs bundled stills/videos and print media-alias gaps.
 * Run: node apps/mobile/scripts/audit-exercise-media.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalogPath = path.resolve(root, '../../packages/fitness-engine/src/catalog.ts');
const photosPath = path.join(root, 'src/ui/photos.ts');
const stillDir = path.join(root, 'assets/photos/exercises');
const stillFemaleDir = path.join(stillDir, 'female');
const videoDir = path.join(stillDir, 'videos');
const videoFemaleDir = path.join(videoDir, 'female');

const catalogText = fs.readFileSync(catalogPath, 'utf8');
const ids = [...catalogText.matchAll(/ex\('([^']+)',\s*'([^']+)',\s*\[([^\]]*)\]/g)].map((m) => ({
  id: m[1],
  name: m[2],
  equipment: m[3].split(',').map((s) => s.trim().replace(/'/g, '')).filter(Boolean),
}));

const listIds = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => /\.(jpg|mp4)$/.test(f)).map((f) => f.replace(/\.(jpg|mp4)$/, ''))
    : [];

const stills = new Set(listIds(stillDir));
const stillsF = new Set(listIds(stillFemaleDir));
const videos = new Set(listIds(videoDir));
const videosF = new Set(listIds(videoFemaleDir));

const photosText = fs.readFileSync(photosPath, 'utf8');
const aliasBlock = photosText.match(/export const EXERCISE_MEDIA_ALIASES[\s\S]*?= \{([\s\S]*?)\};/)?.[1] ?? '';
const aliases = [...aliasBlock.matchAll(/'([^']+)':\s*'([^']+)'/g)].map((m) => ({ from: m[1], to: m[2] }));

const rows = ids.map((ex) => {
  const issues = [];
  if (!stills.has(ex.id)) issues.push('missing-male-still');
  if (!stillsF.has(ex.id)) issues.push('missing-female-still');
  if (!videos.has(ex.id)) issues.push('missing-male-video');
  if (!videosF.has(ex.id)) issues.push('missing-female-video');
  const alias = aliases.find((a) => a.from === ex.id);
  if (alias) issues.push(`aliased→${alias.to}`);
  return { ...ex, issues };
});

const withIssues = rows.filter((r) => r.issues.length);
const ok = rows.length - withIssues.length;

/** Human visual QA flags from spot-checks (not auto-detected). */
const visualReview = [
  {
    id: 'reverse-lunge',
    note: 'Static mid-lunge still cannot prove reverse vs forward/walking. Acceptable if name stays Reverse lunge; otherwise film a clear step-back.',
  },
  {
    id: 'chest-fly',
    note: 'Male still may read as incline fly (valid fly pattern). Prefer flat bench for exact catalog name if regenerating again.',
  },
];

console.log(
  JSON.stringify(
    {
      catalogCount: ids.length,
      mediaCounts: {
        maleStills: stills.size,
        femaleStills: stillsF.size,
        maleVideos: videos.size,
        femaleVideos: videosF.size,
        aliases: aliases.length,
      },
      coverageOk: ok,
      needsAttention: withIssues,
      visualReviewQueued: visualReview,
    },
    null,
    2,
  ),
);
