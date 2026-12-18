#!/usr/bin/env node
/** Sync photos.ts exerciseVideos* requires from mp4 files on disk. */
import fs from 'node:fs';

const photosPath = new URL('../src/ui/photos.ts', import.meta.url);
const videosDir = new URL('../assets/photos/exercises/videos/', import.meta.url);
const femaleDir = new URL('../assets/photos/exercises/videos/female/', import.meta.url);

const ids = fs.readdirSync(videosDir).filter((f) => f.endsWith('.mp4')).map((f) => f.replace(/\.mp4$/, '')).sort();
const femaleIds = fs.readdirSync(femaleDir).filter((f) => f.endsWith('.mp4')).map((f) => f.replace(/\.mp4$/, '')).sort();
const line = (id, base) => `  '${id}': require('../../assets/photos/exercises/videos/${base}${id}.mp4'),`;

let text = fs.readFileSync(photosPath, 'utf8');
text = text.replace(
  /export const exerciseVideos = \{[\s\S]*?\} as const;/,
  `export const exerciseVideos = {\n${ids.map((id) => line(id, '')).join('\n')}\n} as const;`,
);
text = text.replace(
  /export const exerciseVideosFemale: Partial<Record<ExerciseVideoId, number>> = \{[\s\S]*?\};/,
  `export const exerciseVideosFemale: Partial<Record<ExerciseVideoId, number>> = {\n${femaleIds.map((id) => line(id, 'female/')).join('\n')}\n};`,
);
fs.writeFileSync(photosPath, text);
console.log(JSON.stringify({ male: ids.length, female: femaleIds.length, maleIds: ids, femaleIds }, null, 2));
