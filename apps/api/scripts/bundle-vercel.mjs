#!/usr/bin/env node
/** Bundle the Fastify handler for Vercel. Writes api/index.js (the serverless entry). */
import * as esbuild from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const apiDir = join(root, '../../api');
const outFile = join(apiDir, 'index.js');
mkdirSync(apiDir, { recursive: true });

await esbuild.build({
  entryPoints: [join(root, 'src/vercelHandler.ts')],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  outfile: outFile,
  packages: 'bundle',
});

// Keep a tiny require shim available for local docs; primary entry is the bundle above.
writeFileSync(join(apiDir, 'handler.cjs'), "module.exports = require('./index.js');\n");

console.log('Bundled', outFile);
