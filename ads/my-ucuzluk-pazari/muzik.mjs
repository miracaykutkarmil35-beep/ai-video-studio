#!/usr/bin/env node
/**
 * Original music and sound effects for the M&Y Ucuzluk Pazarı advert.
 *
 *   node ads/my-ucuzluk-pazari/muzik.mjs [output.wav]
 *
 * Every sample is computed here from oscillators and seeded noise: there are
 * no recordings, loops or third-party samples, so nothing needs a licence.
 * 120 BPM in D major (D - A - Bm - G): kick on every beat, clap on two and
 * four, off-beat hats, a bouncing bass, piano-like stabs and a mallet tune.
 * Cue times mirror src/films/my-ucuzluk-pazari/timeline.ts.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const SR = 48000;
const DURATION = 32.5;
const N = Math.round(SR * DURATION);
const OUT = resolve(process.argv[2] ?? "public/ads/my-ucuzluk-pazari/muzik.wav");
const BEAT = 0.5;

const dry = [new Float32Array(N), new Float32Array(N)];
const send = [new Float32Array(N), new Float32Array(N)];
const emit = (i, v, pan = 0, wet = 0) => {
  if (i < 0 || i >= N) return;
  const a = ((pan + 1) * Math.PI) / 4;
  dry[0][i] += v * Math.cos(a);
  dry[1][i] += v * Math.sin(a);
  if (wet > 0) {
    send[0][i] += v * wet * Math.cos(a);
    send[1][i] += v * wet * Math.sin(a);
  }
};
const NOTE = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
const hz = (name) => {
  const m = name.match(/^([A-G]#?)(-?\d)$/);
  return 440 * 2 ** ((NOTE[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12);
};
const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// --- Instruments ------------------------------------------------------------
const kick = (at, gain = 1) => {
  const start = Math.round(at * SR);
  let phase = 0;
  for (let i = 0; i < SR * 0.32; i++) {
    const t = i / SR;
    const f = 48 + 110 * Math.exp(-t * 38);
    phase += (2 * Math.PI * f) / SR;
    const env = Math.exp(-t * 11) * Math.min(1, t * 900);
    emit(start + i, Math.sin(phase) * env * 0.85 * gain + Math.exp(-t * 260) * 0.12 * gain);
  }
};
/** Filtered noise burst; `low`/`high` are one-pole corner frequencies. */
const noise = (at, length, gain, { low = 12000, high = 1500, decay = 30, pan = 0, wet = 0, seed = 1 } = {}) => {
  const r = rng(seed);
  const start = Math.round(at * SR);
  const a = Math.exp((-2 * Math.PI * low) / SR);
  const b = Math.exp((-2 * Math.PI * high) / SR);
  let lp = 0;
  let hp = 0;
  for (let i = 0; i < SR * length; i++) {
    const t = i / SR;
    const x = r() * 2 - 1;
    lp = lp * a + x * (1 - a);
    hp = hp * b + lp * (1 - b);
    emit(start + i, (lp - hp) * Math.exp(-t * decay) * Math.min(1, t * 2000) * gain, pan, wet);
  }
};
const clap = (at, gain = 1, seed = 3) => {
  [0, 0.011, 0.023].forEach((d, k) => noise(at + d, 0.03, 0.55 * gain, { low: 6500, high: 900, decay: 90, seed: seed + k, wet: 0.2 }));
  noise(at + 0.03, 0.22, 0.6 * gain, { low: 6000, high: 1000, decay: 22, seed: seed + 9, wet: 0.35 });
};
const hat = (at, gain = 1, seed = 5, open = false) =>
  noise(at, open ? 0.16 : 0.05, 0.22 * gain, { low: 16000, high: 7000, decay: open ? 22 : 75, seed, pan: 0.25 });
const shaker = (at, gain, seed) => noise(at, 0.06, 0.1 * gain, { low: 12000, high: 5000, decay: 55, seed, pan: -0.35 });

const bass = (at, note, length, gain = 1) => {
  const f = hz(note);
  const start = Math.round(at * SR);
  for (let i = 0; i < SR * length; i++) {
    const t = i / SR;
    const env = Math.min(1, t * 400) * Math.exp(-t * 5) * Math.min(1, (length - t) * 60);
    const w = 2 * Math.PI * f * t;
    emit(start + i, (Math.sin(w) + 0.45 * Math.sin(2 * w) + 0.18 * Math.sin(3 * w)) * env * 0.3 * gain);
  }
};
/** Bright piano-like stab. */
const stab = (at, notes, gain = 1, length = 0.32) => {
  const start = Math.round(at * SR);
  notes.forEach((note, n) => {
    const f = hz(note);
    const pan = -0.4 + (0.8 * n) / Math.max(1, notes.length - 1);
    for (let i = 0; i < SR * length; i++) {
      const t = i / SR;
      const env = Math.min(1, t * 600) * Math.exp(-t * 9) * Math.min(1, (length - t) * 40);
      const w = 2 * Math.PI * f * t;
      const tone = Math.sin(w) + 0.5 * Math.sin(2 * w) * Math.exp(-t * 6) + 0.25 * Math.sin(3 * w) * Math.exp(-t * 10) + 0.12 * Math.sin(4 * w) * Math.exp(-t * 14);
      emit(start + i, (tone * env * 0.085 * gain) / Math.sqrt(notes.length / 3), pan, 0.3);
    }
  });
};
/** Mallet (marimba-like) note. */
const mallet = (at, note, gain = 1, pan = 0) => {
  const f = hz(note);
  const start = Math.round(at * SR);
  for (let i = 0; i < SR * 0.5; i++) {
    const t = i / SR;
    const w = 2 * Math.PI * f * t;
    const tone = Math.sin(w) * Math.exp(-t * 7) + 0.35 * Math.sin(4 * w) * Math.exp(-t * 22) + 0.12 * Math.sin(10 * w) * Math.exp(-t * 45);
    emit(start + i, tone * Math.min(1, t * 1500) * 0.16 * gain, pan, 0.45);
  }
};
const bell = (at, notes, gain = 1, decay = 2.2) => {
  const start = Math.round(at * SR);
  notes.forEach((note, n) => {
    const f = hz(note);
    for (let i = 0; i < SR * (decay + 0.6); i++) {
      const t = i / SR;
      const w = 2 * Math.PI * f * t;
      const tone = Math.sin(w) + 0.4 * Math.sin(2.01 * w) * Math.exp(-t * 3) + 0.2 * Math.sin(3 * w) * Math.exp(-t * 5);
      emit(start + i, tone * Math.min(1, t * 300) * Math.exp((-t * 3) / decay) * 0.07 * gain, n % 2 ? 0.3 : -0.3, 0.6);
    }
  });
};
/** Swept noise: a whoosh that peaks at `at`. */
const whoosh = (at, gain = 1, rise = 0.28, fall = 0.22, seed = 21) => {
  const r = rng(seed);
  const start = Math.round((at - rise) * SR);
  let lp = 0;
  let bp = 0;
  for (let i = 0; i < SR * (rise + fall); i++) {
    const t = i / SR - rise;
    const p = t < 0 ? 1 + t / rise : 1 - t / fall;
    const cutoff = 500 + 7000 * p * p;
    const a = Math.exp((-2 * Math.PI * cutoff) / SR);
    lp = lp * a + (r() * 2 - 1) * (1 - a);
    bp = bp * 0.995 + lp * 0.005;
    emit(start + i, (lp - bp) * p * p * 0.5 * gain, t < 0 ? -0.5 - t : 0.5 * (1 - p), 0.3);
  }
};
const riser = (from, to, gain = 1, seed = 31) => {
  const r = rng(seed);
  const start = Math.round(from * SR);
  let lp = 0;
  for (let i = 0; i < SR * (to - from); i++) {
    const p = i / (SR * (to - from));
    const a = Math.exp((-2 * Math.PI * (300 + 9000 * p * p)) / SR);
    lp = lp * a + (r() * 2 - 1) * (1 - a);
    const tone = Math.sin(2 * Math.PI * (220 * 2 ** (p * 2)) * (i / SR)) * 0.15;
    emit(start + i, (lp * 0.5 + tone) * p * p * 0.45 * gain, Math.sin(i / 9000) * 0.4, 0.3);
  }
};
const impact = (at, gain = 1) => {
  kick(at, 1.1 * gain);
  noise(at, 0.5, 0.45 * gain, { low: 3000, high: 60, decay: 7, seed: 41, wet: 0.5 });
  noise(at, 0.25, 0.3 * gain, { low: 14000, high: 4000, decay: 14, seed: 43, wet: 0.5 });
};
const pop = (at, note, gain = 1) => {
  const f = hz(note);
  const start = Math.round(at * SR);
  for (let i = 0; i < SR * 0.12; i++) {
    const t = i / SR;
    emit(start + i, Math.sin(2 * Math.PI * f * (1 + 0.6 * Math.exp(-t * 60)) * t) * Math.exp(-t * 32) * 0.22 * gain, 0, 0.3);
  }
};

// --- The piece --------------------------------------------------------------
const CHORDS = [
  { bass: "D2", stab: ["F#4", "A4", "D5"], tune: ["F#5", "A5", "D6", "A5", "F#5", "A5", "B5", "A5"] },
  { bass: "A1", stab: ["E4", "A4", "C#5"], tune: ["E5", "A5", "C#6", "A5", "E5", "A5", "B5", "A5"] },
  { bass: "B1", stab: ["F#4", "B4", "D5"], tune: ["F#5", "B5", "D6", "B5", "F#5", "A5", "B5", "D6"] },
  { bass: "G1", stab: ["G4", "B4", "D5"], tune: ["G5", "B5", "D6", "B5", "A5", "G5", "F#5", "E5"] },
];
const BREAK_FROM = 23.75; // "Gelin, gezin": the drums step back...
const BREAK_TO = 26.25; // ...and land on the owner.
const LAST_HIT = 31.0;
const up = (note) => note.replace(/(\d)$/, (d) => String(Number(d) + 1));

for (let beat = 0; beat * BEAT < LAST_HIT - 0.01; beat++) {
  const at = beat * BEAT;
  const bar = Math.floor(beat / 4);
  const chord = CHORDS[bar % 4];
  const inBreak = at >= BREAK_FROM - 0.01 && at < BREAK_TO - 0.01;
  const busy = at >= 14.0 && at < 23.5; // montage and "Bol çeşit": a little more drive
  const lift = at >= BREAK_TO; // final chorus
  if (!inBreak) kick(at, 1);
  if (beat % 4 === 1 || beat % 4 === 3) clap(at, inBreak ? 0.7 : 1, 3 + beat);
  hat(at + BEAT / 2, inBreak ? 0.6 : 1, 50 + beat, beat % 4 === 3);
  for (let s = 0; s < 4; s++) shaker(at + (s * BEAT) / 4, s % 2 ? 0.6 : 1, 200 + beat * 4 + s);
  if (busy || lift) hat(at + BEAT / 4, 0.45, 300 + beat);
  if (!inBreak) {
    bass(at, chord.bass, 0.2);
    bass(at + BEAT / 2, up(chord.bass), 0.2, 0.8);
  }
  // Off-beat stabs, with a push into the next bar.
  stab(at + BEAT / 2, chord.stab, inBreak ? 0.7 : 1);
  if (beat % 4 === 3) stab(at + (BEAT * 3) / 4, chord.stab, 0.7, 0.2);
  // The tune starts after the hook, rests under the break, returns an octave fuller.
  if (at >= 3 && !inBreak) {
    const a = chord.tune[(beat % 4) * 2];
    const b = chord.tune[(beat % 4) * 2 + 1];
    const level = lift ? 1 : 0.8;
    mallet(at, a, level, -0.2);
    if (beat % 2 === 0 || busy || lift) mallet(at + BEAT / 2, b, level * 0.8, 0.2);
  }
}
// Opening hit, transitions, accents (film seconds).
impact(0.02, 0.9);
bell(0.02, ["D5", "A5", "D6"], 0.8, 1.6);
[3.0, 7.5, 11.0, 14.25, 17.5, 19.25, 21.0, 23.75].forEach((at, k) => whoosh(at, 0.8, 0.26, 0.2, 60 + k));
// Stacked strips: one pop per word.
[14.45, 15.2, 16.09, 16.56].forEach((at, k) => pop(at, ["D5", "F#5", "A5", "D6"][k], 1));
impact(17.6, 0.55); // "Bol çeşit."
impact(18.42, 0.55); // "Uygun fiyat."
riser(BREAK_FROM, BREAK_TO, 1);
impact(BREAK_TO, 0.95); // the owner
bell(BREAK_TO, ["D5", "F#5", "A5"], 0.9, 1.8);
impact(27.5, 0.7); // the brand
bell(27.5, ["D5", "A5", "D6", "F#6"], 1, 2.2);
whoosh(29.25, 0.6, 0.22, 0.2, 77);
// The last chord rings out under the end card.
kick(LAST_HIT, 1.1);
clap(LAST_HIT, 1, 999);
stab(LAST_HIT, ["D4", "F#4", "A4", "D5"], 1.6, 1.4);
bass(LAST_HIT, "D2", 1.2, 1.2);
bell(LAST_HIT, ["D5", "F#5", "A5", "D6"], 1.1, 2.6);

// --- Reverb, master, file -----------------------------------------------------
const reverb = (input, combs, rt60 = 1.3) => {
  const out = new Float32Array(N);
  for (const ms of combs) {
    const size = Math.round((ms / 1000) * SR);
    const g = 10 ** ((-3 * ms) / 1000 / rt60);
    const buf = new Float32Array(size);
    let lp = 0;
    for (let i = 0, p = 0; i < N; i++, p = (p + 1) % size) {
      const y = buf[p];
      lp = lp * 0.3 + y * 0.7;
      buf[p] = input[i] + lp * g;
      out[i] += y / combs.length;
    }
  }
  return out;
};
const wet = [reverb(send[0], [29.7, 37.1, 41.1, 43.7, 47.9]), reverb(send[1], [30.9, 36.3, 42.5, 44.9, 49.1])];
let peak = 0;
const master = [0, 1].map((c) => {
  const ch = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const fade = Math.min(1, (N - i) / (SR * 0.6));
    ch[i] = Math.tanh((dry[c][i] + wet[c][i] * 0.7) * 0.9) * fade;
    peak = Math.max(peak, Math.abs(ch[i]));
  }
  return ch;
});
const scale = 0.7 / peak; // about -3 dBFS
const data = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  data.writeInt16LE(Math.round(master[0][i] * scale * 32767), i * 4);
  data.writeInt16LE(Math.round(master[1][i] * scale * 32767), i * 4 + 2);
}
const header = Buffer.alloc(44);
header.write("RIFF", 0);
header.writeUInt32LE(36 + data.length, 4);
header.write("WAVEfmt ", 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(2, 22);
header.writeUInt32LE(SR, 24);
header.writeUInt32LE(SR * 4, 28);
header.writeUInt16LE(4, 32);
header.writeUInt16LE(16, 34);
header.write("data", 36);
header.writeUInt32LE(data.length, 40);
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, Buffer.concat([header, data]));
console.log(`Wrote ${OUT} (${DURATION}s, peak ${(20 * Math.log10(peak * scale)).toFixed(1)} dBFS)`);
