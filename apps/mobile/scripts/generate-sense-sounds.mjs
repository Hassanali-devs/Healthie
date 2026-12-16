#!/usr/bin/env node
/**
 * Synthesizes original FLEX Sense UI WAV clips (16-bit mono PCM).
 * Run: node scripts/generate-sense-sounds.mjs
 */
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../assets/sounds');

function clamp(n) {
  return Math.max(-1, Math.min(1, n));
}

function envelope(t, attack, release, duration) {
  if (t < attack) return t / attack;
  if (t > duration - release) return Math.max(0, (duration - t) / release);
  return 1;
}

function tone(freq, duration, { attack = 0.002, release = 0.04, gain = 0.18, type = 'sine' } = {}) {
  const n = Math.floor(RATE * duration);
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE;
    const phase = 2 * Math.PI * freq * t;
    let wave = Math.sin(phase);
    if (type === 'triangle') wave = (2 / Math.PI) * Math.asin(Math.sin(phase));
    if (type === 'noise') wave = Math.random() * 2 - 1;
    samples[i] = wave * gain * envelope(t, attack, release, duration);
  }
  return samples;
}

function mix(...parts) {
  const len = Math.max(...parts.map((p) => p.length));
  const out = new Float32Array(len);
  for (const part of parts) {
    for (let i = 0; i < part.length; i += 1) out[i] += part[i];
  }
  for (let i = 0; i < len; i += 1) out[i] = clamp(out[i]);
  return out;
}

function delay(samples, offsetSec) {
  const offset = Math.floor(RATE * offsetSec);
  const out = new Float32Array(samples.length + offset);
  out.set(samples, offset);
  return out;
}

function toWav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.round(clamp(samples[i]) * 32767);
    data.writeInt16LE(s, i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

function write(name, samples) {
  writeFileSync(join(OUT, name), toWav(samples));
  console.log(`wrote ${name} (${(samples.length / RATE).toFixed(3)}s)`);
}

mkdirSync(OUT, { recursive: true });

write('tick.wav', tone(2100, 0.025, { attack: 0.001, release: 0.018, gain: 0.12, type: 'triangle' }));
write('select.wav', mix(tone(880, 0.045, { attack: 0.001, release: 0.03, gain: 0.14, type: 'triangle' }), tone(1320, 0.03, { attack: 0.001, release: 0.022, gain: 0.06 })));
write('commit.wav', mix(tone(220, 0.08, { attack: 0.004, release: 0.05, gain: 0.1 }), tone(440, 0.06, { attack: 0.002, release: 0.04, gain: 0.08, type: 'triangle' })));
write(
  'success.wav',
  mix(
    tone(523.25, 0.09, { attack: 0.004, release: 0.06, gain: 0.14 }),
    delay(tone(659.25, 0.12, { attack: 0.004, release: 0.08, gain: 0.16 }), 0.07),
  ),
);
write('error.wav', mix(tone(180, 0.12, { attack: 0.006, release: 0.08, gain: 0.16 }), tone(140, 0.1, { attack: 0.008, release: 0.07, gain: 0.1, type: 'triangle' })));
write(
  'rest_go.wav',
  mix(
    tone(392, 0.1, { attack: 0.005, release: 0.06, gain: 0.12 }),
    delay(tone(523.25, 0.12, { attack: 0.004, release: 0.08, gain: 0.14 }), 0.08),
    delay(tone(784, 0.16, { attack: 0.004, release: 0.1, gain: 0.12 }), 0.16),
  ),
);
