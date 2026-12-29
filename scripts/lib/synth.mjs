/**
 * A tiny software synthesizer for original, licence-free film scores.
 *
 * Every sample is computed from sine waves and seeded noise - there are no
 * recordings, samples or third-party loops involved.
 *
 *   const synth = createSynth({ duration: 35 });
 *   synth.pad({ from: 0, to: 4, notes: ["A2", "E3"], gain: 0.2 });
 *   synth.write("public/audio/score.wav", { gain: 1 });
 *
 * (`scripts/generate-soundtrack.mjs`, the score of the first film, predates
 * this module and carries its own copy of the instruments.)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export const SR = 48000;

export const createSynth = ({ duration }) => {
  const DURATION = duration;
  const N = Math.floor(SR * DURATION);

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
    thump({
      at: at + 0.17,
      from: 118,
      to: 70,
      decay: 0.055,
      gain: gain * 0.72,
    });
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

  /** Cinematic impact: a sub drop, a body thud and a burst of dark noise. */
  const impact = ({ at, gain, tail = 0.55, seed = 7 }) => {
    thump({ at, from: 92, to: 33, decay: tail, gain, wet: 0.2 });
    thump({ at, from: 210, to: 72, decay: 0.09, gain: gain * 0.55, wet: 0.25 });
    const rand = mulberry32(seed);
    const start = Math.floor(at * SR);
    let low = 0;
    for (let i = 0; i < 0.5 * SR; i++) {
      const t = i / SR;
      low += 0.06 * (rand() * 2 - 1 - low); // one-pole low-pass
      emit(start + i, low * Math.exp(-t / 0.09) * gain * 2.2, 0, 0.5);
    }
  };

  /** Soft clock tick with a pitched body, so it reads on phone speakers. */
  const clock = ({ at, gain, pitch = 1900, pan = 0 }) => {
    const start = Math.floor(at * SR);
    for (let i = 0; i < 0.05 * SR; i++) {
      const t = i / SR;
      const click =
        Math.sin(2 * Math.PI * pitch * t) * Math.exp(-t / 0.004) +
        0.5 * Math.sin(2 * Math.PI * pitch * 0.5 * t) * Math.exp(-t / 0.012);
      emit(start + i, click * gain, pan, 0.3);
    }
  };

  /** Glassy bell: slightly inharmonic partials with a long shimmer. */
  const bell = ({ at, note, gain, pan = 0, decay = 1.4, wet = 0.7 }) => {
    const f = hz(note);
    const partials = [
      [1, 1.0, 1.0],
      [2.01, 0.42, 0.6],
      [3.02, 0.2, 0.4],
      [4.2, 0.1, 0.25],
    ];
    const start = Math.floor(at * SR);
    for (let i = 0; i < decay * 4 * SR; i++) {
      const t = i / SR;
      let v = 0;
      for (const [mult, amp, d] of partials) {
        v +=
          amp *
          Math.exp(-t / (d * decay)) *
          Math.sin(2 * Math.PI * f * mult * t);
      }
      emit(start + i, v * Math.min(1, t / 0.003) * gain, pan, wet);
    }
  };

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

  /** Mixes down through the reverb and a soft limiter and writes a WAV. */
  const write = (file, { gain = 1, fadeOut = 0.7, reverbMix = 0.9 } = {}) => {
    const out = resolve(file);
    const wetL = reverb(
      send[0],
      [29.7, 37.1, 41.1, 43.7, 47.9, 53.3],
      [5.0, 1.7],
    );
    const wetR = reverb(
      send[1],
      [30.9, 36.3, 42.5, 44.9, 49.1, 52.1],
      [5.3, 1.9],
    );
    const data = Buffer.alloc(N * 4);
    let peak = 0;
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      const fade =
        smooth(t / 0.04) *
        (1 - smooth((t - (DURATION - fadeOut - 0.05)) / fadeOut));
      const l =
        Math.tanh((dry[0][i] + wetL[i] * reverbMix) * 1.1) * fade * gain;
      const r =
        Math.tanh((dry[1][i] + wetR[i] * reverbMix) * 1.1) * fade * gain;
      peak = Math.max(peak, Math.abs(l), Math.abs(r));
      data.writeInt16LE(
        Math.round(Math.max(-1, Math.min(1, l)) * 32767),
        i * 4,
      );
      data.writeInt16LE(
        Math.round(Math.max(-1, Math.min(1, r)) * 32767),
        i * 4 + 2,
      );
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
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, Buffer.concat([header, data]));
    console.log(
      `Wrote ${out} (${DURATION}s, ${SR} Hz stereo, peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS)`,
    );
  };

  return {
    pad,
    pluck,
    thump,
    heartbeat,
    whoosh,
    tick,
    impact,
    clock,
    bell,
    write,
  };
};
