#!/usr/bin/env node
/**
 * Synthesizes the original soundtrack for the home-health reel.
 *
 * Every sample is computed here from sine waves and seeded noise - there are
 * no recordings, samples or third-party loops involved, so the result is free
 * of any licensing obligations.
 *
 *   node scripts/generate-soundtrack.mjs [output.wav]
 *
 * Cue times mirror `src/films/home-health-reel/timeline.ts` (120 BPM grid).
 * If you retime the film, retime the cues below.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const SR = 48000;
const DURATION = 25;
const N = SR * DURATION;
const MASTER_GAIN = 1.0;
const OUT = resolve(process.argv[2] ?? "public/audio/home-health-reel.wav");

// --- Buses ------------------------------------------------------------------
const bus = () => [new Float32Array(N), new Float32Array(N)];
const dry = bus();
const send = bus(); // feeds the reverb

const mix = (target, sample, value, pan) => {
  if (sample < 0 || sample >= N) return;
  // Equal-power pan, -1 = left, 1 = right.
  const angle = ((pan + 1) * Math.PI) / 4;
  target[0][sample] += value * Math.cos(angle);
  target[1][sample] += value * Math.sin(angle);
};

const emit = (sample, value, pan, wet) => {
  mix(dry, sample, value, pan);
  if (wet > 0) mix(send, sample, value * wet, pan);
};

// --- Helpers ----------------------------------------------------------------
const midi = (note) => 440 * 2 ** ((note - 69) / 12);
const NOTE = {
  C: 0,
  "C#": 1,
  D: 2,
  "D#": 3,
  E: 4,
  F: 5,
  "F#": 6,
  G: 7,
  "G#": 8,
  A: 9,
  "A#": 10,
  B: 11,
};
const hz = (name) => {
  const m = name.match(/^([A-G]#?)(-?\d)$/);
  return midi(NOTE[m[1]] + (Number(m[2]) + 1) * 12);
};

const mulberry32 = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

// --- Instruments ------------------------------------------------------------

/** Warm pad: three slightly detuned voices per note, slow attack and release. */
const pad = ({
  from,
  to,
  notes,
  gain,
  attack = 1.0,
  release = 1.6,
  wet = 0.45,
}) => {
  const start = Math.floor(from * SR);
  const end = Math.floor((to + release) * SR);
  notes.forEach((name, n) => {
    const f = hz(name);
    // Bass notes are support only: phone speakers cannot reproduce them and
    // they would eat the headroom of everything that can be heard.
    const weight = f < 125 ? 0.45 : f < 200 ? 0.8 : 1;
    [-5, 0, 5].forEach((cents, v) => {
      const freq = f * 2 ** (cents / 1200);
      const pan = (v - 1) * 0.6 + (n % 2 === 0 ? -0.1 : 0.1);
      const phase = n * 1.3 + v * 2.1;
      const lfoRate = 0.11 + 0.03 * n + 0.02 * v;
      for (let i = start; i < end && i < N; i++) {
        const t = i / SR;
        const env =
          smooth((t - from) / attack) * (1 - smooth((t - to) / release));
        const lfo = 0.82 + 0.18 * Math.sin(2 * Math.PI * lfoRate * t + phase);
        const w = 2 * Math.PI * freq * t + phase;
        const tone =
          Math.sin(w) + 0.28 * Math.sin(2 * w) + 0.1 * Math.sin(3 * w);
        emit(i, (tone * env * lfo * gain * weight) / 3, pan, wet);
      }
    });
  });
};

/** Soft electric-piano-like pluck: a few harmonics with staggered decays. */
const pluck = ({ at, notes, gain, pan = 0, decay = 1.0, wet = 0.6 }) => {
  const partials = [
    [1, 1.0, 1.25],
    [2, 0.32, 0.7],
    [3, 0.1, 0.42],
    [4, 0.05, 0.3],
  ];
  const start = Math.floor(at * SR);
  const length = Math.floor(decay * 4.5 * SR);
  notes.forEach((name, n) => {
    const f = hz(name);
    const notePan = pan + (n - (notes.length - 1) / 2) * 0.25;
    for (let i = 0; i < length; i++) {
      const t = i / SR;
      const attack = Math.min(1, t / 0.005);
      let v = 0;
      for (const [mult, amp, d] of partials) {
        v +=
          amp *
          Math.exp(-t / (d * decay)) *
          Math.sin(2 * Math.PI * f * mult * t);
      }
      emit(start + i, v * attack * gain, notePan, wet);
    }
  });
};

/** One half of a heartbeat: a short sine thump with a falling pitch. */
const thump = ({ at, from, to, decay, gain, wet = 0.12 }) => {
  const start = Math.floor(at * SR);
  const length = Math.floor(decay * 7 * SR);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SR;
    const freq = to + (from - to) * Math.exp(-t / (decay * 0.6));
    phase += (2 * Math.PI * freq) / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t / decay);
    // Gentle saturation adds overtones, so the beat is still felt on phone
    // speakers that roll off below ~200 Hz.
    const body = Math.tanh(2.2 * Math.sin(phase)) / Math.tanh(2.2);
    const knock = 0.35 * Math.sin(3 * phase) * Math.exp(-t / (decay * 0.5));
    emit(start + i, (body + knock) * env * gain, 0, wet);
  }
};

const heartbeat = (at, gain) => {
  thump({ at, from: 96, to: 58, decay: 0.07, gain });
  thump({ at: at + 0.17, from: 118, to: 70, decay: 0.055, gain: gain * 0.72 });
};

/** Air moving past the camera: band-passed noise with a swept centre. */
const whoosh = ({
  from,
  to,
  fromHz,
  toHz,
  gain,
  panFrom = 0,
  panTo = 0,
  peak = 0.6,
  wet = 0.3,
  seed = 1,
}) => {
  const rand = mulberry32(seed);
  const start = Math.floor(from * SR);
  const end = Math.floor(to * SR);
  let low = 0;
  let band = 0;
  const q = 0.55;
  for (let i = start; i < end && i < N; i++) {
    const p = (i - start) / (end - start);
    const cutoff = fromHz * (toHz / fromHz) ** p;
    const fc = 2 * Math.sin((Math.PI * Math.min(cutoff, SR / 6)) / SR);
    const input = rand() * 2 - 1;
    // Chamberlin state-variable filter.
    low += fc * band;
    const high = input - low - q * band;
    band += fc * high;
    const env =
      p < peak ? smooth(p / peak) ** 2 : smooth((1 - p) / (1 - peak)) ** 1.5;
    emit(i, band * env * gain, panFrom + (panTo - panFrom) * p, wet);
  }
};

/** Barely-there pulse that keeps the services section moving. */
const tick = (at, gain, seed) => {
  const rand = mulberry32(seed);
  const start = Math.floor(at * SR);
  let last = 0;
  for (let i = 0; i < 0.03 * SR; i++) {
    const t = i / SR;
    const white = rand() * 2 - 1;
    const high = white - last; // crude high-pass
    last = white;
    emit(
      start + i,
      high * Math.exp(-t / 0.006) * gain,
      (seed % 2 ? 1 : -1) * 0.35,
      0.25,
    );
  }
};

// --- Score ------------------------------------------------------------------

// 0-4 s  The question. An open fifth: neither major nor minor, unresolved.
pad({
  from: 0,
  to: 4.2,
  notes: ["D2", "A2", "D3", "A3"],
  gain: 0.13,
  attack: 1.4,
  release: 1.2,
  wet: 0.3,
});
// One note per word, climbing and stopping on the fifth - a question mark.
pluck({ at: 0.4, notes: ["D4"], gain: 0.2, pan: -0.25 });
pluck({ at: 0.9, notes: ["E4"], gain: 0.2, pan: 0.2 });
pluck({ at: 1.4, notes: ["G4"], gain: 0.21, pan: -0.15 });
pluck({ at: 1.9, notes: ["A4"], gain: 0.24, pan: 0.1, decay: 1.3 });
// The camera drops to the line.
whoosh({
  from: 3.05,
  to: 4.05,
  fromHz: 300,
  toHz: 2400,
  gain: 0.2,
  peak: 0.8,
  seed: 11,
});

// 4-8 s  Two heartbeats, then the line becomes a home and the harmony
// resolves to major for the first time.
heartbeat(4.58, 0.5);
heartbeat(5.28, 0.56);
pad({
  from: 5.6,
  to: 8.2,
  notes: ["D3", "A3", "E4", "F#4"],
  gain: 0.2,
  attack: 1.0,
});
pluck({ at: 6.45, notes: ["F#4", "D5"], gain: 0.2, decay: 1.4 });
heartbeat(7.3, 0.4);
// Through the door.
whoosh({
  from: 7.55,
  to: 8.4,
  fromHz: 400,
  toHz: 3600,
  gain: 0.26,
  peak: 0.55,
  seed: 12,
});

// 8-17 s  Services: one chord and one melody step per station.
pad({
  from: 8.1,
  to: 10.3,
  notes: ["D3", "A3", "F#4", "A4"],
  gain: 0.19,
  attack: 0.5,
  release: 1.2,
});
pad({
  from: 10.25,
  to: 12.3,
  notes: ["B2", "F#3", "A3", "D4"],
  gain: 0.2,
  attack: 0.5,
  release: 1.2,
});
pad({
  from: 12.25,
  to: 14.3,
  notes: ["G2", "D3", "B3", "F#4"],
  gain: 0.2,
  attack: 0.5,
  release: 1.2,
});
pad({
  from: 14.25,
  to: 16.8,
  notes: ["A2", "E3", "A3", "D4"],
  gain: 0.19,
  attack: 0.5,
  release: 1.4,
});
pluck({ at: 8.42, notes: ["A4", "D5"], gain: 0.17, pan: 0 });
pluck({ at: 10.5, notes: ["B4", "F#5"], gain: 0.16, pan: 0.3 });
pluck({ at: 12.5, notes: ["D5", "G5"], gain: 0.15, pan: 0 });
pluck({ at: 14.5, notes: ["E5", "A5"], gain: 0.14, pan: -0.3 });
for (let beat = 0; beat < 17; beat++) {
  const at = 8.5 + beat * 0.5;
  thump({ at, from: 84, to: 56, decay: 0.045, gain: 0.13, wet: 0.05 });
  tick(at + 0.25, 0.05, 100 + beat);
}
// Camera whips: right, down, left.
whoosh({
  from: 9.9,
  to: 10.6,
  fromHz: 500,
  toHz: 2800,
  gain: 0.17,
  panFrom: -0.8,
  panTo: 0.8,
  seed: 21,
});
whoosh({ from: 11.9, to: 12.6, fromHz: 2600, toHz: 450, gain: 0.17, seed: 22 });
whoosh({
  from: 13.9,
  to: 14.6,
  fromHz: 500,
  toHz: 2800,
  gain: 0.17,
  panFrom: 0.8,
  panTo: -0.8,
  seed: 23,
});

// 17-21 s  The calm beat: the pulse stops, the harmony opens up.
whoosh({
  from: 16.5,
  to: 17.5,
  fromHz: 1800,
  toHz: 300,
  gain: 0.08,
  peak: 0.4,
  seed: 31,
});
pad({
  from: 16.8,
  to: 21.0,
  notes: ["G2", "D3", "A3", "B3", "F#4"],
  gain: 0.15,
  attack: 1.2,
  release: 1.8,
});
pluck({ at: 17.3, notes: ["B4"], gain: 0.12, pan: -0.3, decay: 1.5 });
pluck({ at: 17.6, notes: ["D5"], gain: 0.12, pan: 0.3, decay: 1.5 });
pluck({ at: 17.9, notes: ["F#5"], gain: 0.12, pan: -0.2, decay: 1.5 });
pluck({ at: 18.2, notes: ["A5"], gain: 0.13, pan: 0.2, decay: 1.8 });

// 21-25 s  Home key. The name, the tagline, one last heartbeat.
pad({
  from: 20.9,
  to: 23.4,
  notes: ["D2", "A2", "D3", "F#3", "A3", "D4"],
  gain: 0.17,
  attack: 0.9,
  release: 1.6,
});
pluck({ at: 21.62, notes: ["D4", "A4", "D5", "F#5"], gain: 0.15, decay: 1.8 });
pluck({ at: 22.15, notes: ["A5"], gain: 0.09, pan: 0.25, decay: 1.6 });
pluck({ at: 22.65, notes: ["D6"], gain: 0.07, pan: -0.25, decay: 1.6 });
heartbeat(23.2, 0.36);

// --- Reverb (Schroeder: parallel damped combs into series all-passes) --------
const reverb = (input, combMs, allpassMs, rt60 = 2.4, damping = 0.35) => {
  const out = new Float32Array(N);
  for (const ms of combMs) {
    const size = Math.floor((ms / 1000) * SR);
    const buffer = new Float32Array(size);
    const feedback = 10 ** ((-3 * ms) / 1000 / rt60);
    let index = 0;
    let filter = 0;
    for (let i = 0; i < N; i++) {
      const delayed = buffer[index];
      filter = delayed * (1 - damping) + filter * damping;
      buffer[index] = input[i] + filter * feedback;
      out[i] += delayed;
      index = (index + 1) % size;
    }
  }
  for (const ms of allpassMs) {
    const size = Math.floor((ms / 1000) * SR);
    const buffer = new Float32Array(size);
    let index = 0;
    for (let i = 0; i < N; i++) {
      const delayed = buffer[index];
      const value = out[i] + delayed * 0.5;
      buffer[index] = value;
      out[i] = delayed - value * 0.5;
      index = (index + 1) % size;
    }
  }
  for (let i = 0; i < N; i++) out[i] /= combMs.length;
  return out;
};

const wetL = reverb(send[0], [29.7, 37.1, 41.1, 43.7, 47.9, 53.3], [5.0, 1.7]);
const wetR = reverb(send[1], [30.9, 36.3, 42.5, 44.9, 49.1, 52.1], [5.3, 1.9]);

// --- Master -----------------------------------------------------------------
const master = [new Float32Array(N), new Float32Array(N)];
let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fade = smooth(t / 0.04) * (1 - smooth((t - (DURATION - 0.75)) / 0.7));
  master[0][i] = Math.tanh((dry[0][i] + wetL[i] * 0.9) * 1.1) * fade;
  master[1][i] = Math.tanh((dry[1][i] + wetR[i] * 0.9) * 1.1) * fade;
  peak = Math.max(peak, Math.abs(master[0][i]), Math.abs(master[1][i]));
}
// Fixed master gain, tuned by measurement to about -15 LUFS integrated with
// peaks under -3 dBFS (ffmpeg -af ebur128=peak=true). A fixed gain - rather
// than normalizing - keeps the output byte-identical between runs.
const scale = MASTER_GAIN;

const data = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  for (let c = 0; c < 2; c++) {
    const v = Math.max(-1, Math.min(1, master[c][i] * scale));
    data.writeInt16LE(Math.round(v * 32767), i * 4 + c * 2);
  }
}
const header = Buffer.alloc(44);
header.write("RIFF", 0);
header.writeUInt32LE(36 + data.length, 4);
header.write("WAVE", 8);
header.write("fmt ", 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20); // PCM
header.writeUInt16LE(2, 22); // stereo
header.writeUInt32LE(SR, 24);
header.writeUInt32LE(SR * 4, 28);
header.writeUInt16LE(4, 32);
header.writeUInt16LE(16, 34);
header.write("data", 36);
header.writeUInt32LE(data.length, 40);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, Buffer.concat([header, data]));
console.log(
  `Wrote ${OUT} (${DURATION}s, ${SR} Hz stereo, peak ${(20 * Math.log10(peak * scale)).toFixed(1)} dBFS)`,
);
