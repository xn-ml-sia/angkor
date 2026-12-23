#!/usr/bin/env node
/**
 * Offline 90.00s / 48 kHz / 16-bit stereo pinpeat score.
 * Uses the same event timeline as the live Film Mode engine.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  FILM_DURATION,
  SCORE_SAMPLE_RATE,
  buildScoreEvents,
} from "../src/film/scoreEvents.mjs";

const SAMPLE_RATE = SCORE_SAMPLE_RATE;
const CHANNELS = 2;
const DURATION = FILM_DURATION;
const FRAME_COUNT = Math.round(DURATION * SAMPLE_RATE);

function parseArgs(argv) {
  const out = { out: "angkor-score.wav" };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--out" && argv[i + 1]) {
      out.out = argv[i + 1];
      i += 1;
    }
  }
  return out;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const noiseRng = mulberry32(0xa4c0ffee);

function writeWav(path, left, right) {
  const dataSize = FRAME_COUNT * CHANNELS * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(CHANNELS, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * CHANNELS * 2, 28);
  buffer.writeUInt16LE(CHANNELS * 2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  let offset = 44;
  for (let i = 0; i < FRAME_COUNT; i += 1) {
    const l = clamp(Math.round(left[i] * 32767), -32768, 32767);
    const r = clamp(Math.round(right[i] * 32767), -32768, 32767);
    buffer.writeInt16LE(l, offset);
    buffer.writeInt16LE(r, offset + 2);
    offset += 4;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, buffer);
}

function addSample(left, right, index, sample, pan) {
  if (index < 0 || index >= FRAME_COUNT) return;
  const p = clamp(pan ?? 0, -1, 1);
  const lGain = Math.cos(((p + 1) * Math.PI) / 4);
  const rGain = Math.sin(((p + 1) * Math.PI) / 4);
  left[index] += sample * lGain;
  right[index] += sample * rGain;
}

function renderTone(left, right, event, partials, noiseAmt) {
  const start = Math.floor(event.t * SAMPLE_RATE);
  const dur = event.dur ?? 0.4;
  const length = Math.floor(dur * SAMPLE_RATE);
  const freq = event.freq ?? 440;
  const vel = event.vel ?? 0.4;
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.008);
    const decay = Math.exp(-t * (event.kind === "gong" ? 0.55 : event.kind === "kong" ? 2.4 : 6.5));
    const env = attack * decay * vel;
    let sample = 0;
    for (let p = 0; p < partials.length; p += 1) {
      sample += Math.sin(2 * Math.PI * freq * partials[p] * t) / (1 + p * 0.7);
    }
    if (noiseAmt > 0) {
      sample += (noiseRng() * 2 - 1) * noiseAmt * Math.exp(-t * 28);
    }
    addSample(left, right, start + i, sample * env * 0.22, event.pan);
  }
}

function renderDrum(left, right, event) {
  const start = Math.floor(event.t * SAMPLE_RATE);
  const dur = event.dur ?? 0.4;
  const length = Math.floor(dur * SAMPLE_RATE);
  const freq = event.freq ?? 70;
  const vel = event.vel ?? 0.4;
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 9) * vel;
    const sweep = freq * (1.55 - t * 1.4);
    const sample =
      Math.sin(2 * Math.PI * sweep * t) * 0.9 + (noiseRng() * 2 - 1) * 0.08 * Math.exp(-t * 30);
    addSample(left, right, start + i, sample * env * 0.28, event.pan);
  }
}

function renderScore() {
  const left = new Float32Array(FRAME_COUNT);
  const right = new Float32Array(FRAME_COUNT);
  const events = buildScoreEvents();
  for (const event of events) {
    if (event.kind === "chhing-open") renderTone(left, right, event, [1, 1.47, 2.11], 0.35);
    else if (event.kind === "chhing-damp") renderTone(left, right, event, [1, 1.33], 0.22);
    else if (event.kind === "roneat") renderTone(left, right, event, [1, 2.0, 3.01], 0.04);
    else if (event.kind === "kong") renderTone(left, right, event, [1, 2.01, 2.76, 3.92], 0.03);
    else if (event.kind === "gong") renderTone(left, right, event, [1, 1.47, 1.81, 2.13, 2.67, 3.12, 4.08], 0.02);
    else renderDrum(left, right, event);
  }

  let peak = 0.0001;
  for (let i = 0; i < FRAME_COUNT; i += 1) {
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  const norm = 0.89 / peak;
  for (let i = 0; i < FRAME_COUNT; i += 1) {
    const fadeIn = Math.min(1, i / (SAMPLE_RATE * 0.04));
    const fadeOut = Math.min(1, (FRAME_COUNT - 1 - i) / (SAMPLE_RATE * 0.8));
    left[i] *= norm * fadeIn * fadeOut;
    right[i] *= norm * fadeIn * fadeOut;
  }
  return { left, right, events: events.length };
}

const args = parseArgs(process.argv.slice(2));
const outPath = resolve(process.cwd(), args.out);
const { events } = renderScoreAndWrite(outPath);
console.log(`Wrote ${outPath} (${DURATION.toFixed(2)}s, ${SAMPLE_RATE} Hz stereo, ${events} events)`);

function renderScoreAndWrite(path) {
  const rendered = renderScore();
  writeWav(path, rendered.left, rendered.right);
  return rendered;
}
