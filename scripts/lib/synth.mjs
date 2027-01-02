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

  // --- Orchestral voices ------------------------------------------------------
  // All of them are additive synthesis: sums of harmonics with the envelopes
  // and small irregularities of the instrument family they stand for. They
  // are not recordings and are not meant to pass for a particular orchestra.

  /** Harmonic levels of a bowed string, rolled off above `cutoff` Hz. */
  const bowed = (f, cutoff) => {
    const levels = [];
    for (let k = 1; k * f < 9000 && k <= 22; k++) {
      levels.push((1 / k) * Math.exp(-(k * f) / cutoff));
    }
    return levels;
  };

  /**
   * A string section holding notes: several players per note, each slightly
   * out of tune with the others and with a vibrato of their own that starts
   * a moment after the bow does.
   */
  const strings = ({
    from,
    to,
    notes,
    gain,
    attack = 0.45,
    release = 0.9,
    wet = 0.55,
    players = 4,
    cutoff = 2600,
    seed = 3,
  }) => {
    const rand = mulberry32(seed * 7919 + Math.floor(from * 1000));
    const start = Math.floor(from * SR);
    const end = Math.min(N, Math.floor((to + release) * SR));
    notes.forEach((name, n) => {
      const f = hz(name);
      const levels = bowed(f, cutoff);
      const weight = f < 110 ? 0.6 : f < 180 ? 0.85 : 1;
      for (let p = 0; p < players; p++) {
        const detune = 2 ** (((rand() - 0.5) * 16) / 1200);
        const vibRate = 5.1 + rand() * 0.9;
        const vibDepth = (4 + rand() * 5) / 1200;
        const vibPhase = rand() * 6.28;
        const pan = (p / (players - 1) - 0.5) * 1.1 + (n % 2 ? 0.12 : -0.12);
        const phases = levels.map(() => rand() * 6.28);
        let phase = 0;
        for (let i = start; i < end; i++) {
          const t = i / SR;
          const env =
            smooth((t - from) / attack) * (1 - smooth((t - to) / release));
          const vib =
            smooth((t - from - 0.25) / 0.6) *
            vibDepth *
            Math.sin(2 * Math.PI * vibRate * t + vibPhase);
          phase += (2 * Math.PI * f * detune * (1 + vib * 0.693)) / SR;
          let v = 0;
          for (let k = 0; k < levels.length; k++) {
            v += levels[k] * Math.sin((k + 1) * phase + phases[k]);
          }
          const swell = 0.9 + 0.1 * Math.sin(2 * Math.PI * 0.21 * t + p);
          emit(i, (v * env * swell * gain * weight) / players, pan, wet);
        }
      }
    });
  };

  /** A short bowed stroke, for moving figures in the low strings. */
  const spiccato = ({ at, note, gain, pan = 0, length = 0.2, wet = 0.4 }) => {
    const f = hz(note);
    const levels = bowed(f, 2200);
    const start = Math.floor(at * SR);
    const count = Math.floor((length * 3 + 0.2) * SR);
    for (let v = 0; v < 3; v++) {
      const detune = 2 ** (((v - 1) * 7) / 1200);
      for (let i = 0; i < count; i++) {
        const t = i / SR;
        const env = Math.min(1, t / 0.012) * Math.exp(-t / length);
        let sum = 0;
        const w = 2 * Math.PI * f * detune * t;
        for (let k = 0; k < levels.length; k++) {
          sum += levels[k] * Math.sin((k + 1) * w + v);
        }
        emit(start + i, (sum * env * gain) / 3, pan + (v - 1) * 0.25, wet);
      }
    }
  };

  /**
   * Horns: a round tone whose upper harmonics open as the note swells, the
   * way brass brightens when it is played louder.
   */
  const horn = ({
    from,
    to,
    note,
    gain,
    attack = 0.16,
    release = 0.5,
    pan = 0,
    wet = 0.6,
  }) => {
    const f = hz(note);
    const start = Math.floor(from * SR);
    const end = Math.min(N, Math.floor((to + release) * SR));
    for (let v = 0; v < 3; v++) {
      const detune = 2 ** (((v - 1) * 5) / 1200);
      let phase = v * 1.7;
      for (let i = start; i < end; i++) {
        const t = i / SR;
        const env =
          smooth((t - from) / attack) * (1 - smooth((t - to) / release));
        const arc = Math.sin(
          Math.PI * Math.min(1, Math.max(0, (t - from) / (to - from + 0.001))),
        );
        const bright = 0.42 + 0.22 * env * (0.6 + 0.4 * arc);
        const vib =
          smooth((t - from - 0.3) / 0.5) *
          0.0025 *
          Math.sin(2 * Math.PI * 4.6 * t + v);
        phase += (2 * Math.PI * f * detune * (1 + vib)) / SR;
        let sum = 0;
        let level = 1;
        for (let k = 1; k <= 9 && k * f < 6000; k++) {
          sum += level * Math.sin(k * phase);
          level *= bright;
        }
        emit(
          i,
          (sum * env * (0.8 + 0.2 * arc) * gain) / 3,
          pan + (v - 1) * 0.3,
          wet,
        );
      }
    }
  };

  /** A kettledrum stroke: the drum's own overtone ladder and a soft mallet. */
  const timpani = ({ at, note, gain, decay = 1.1, wet = 0.5, seed = 5 }) => {
    const f = hz(note);
    const rand = mulberry32(seed + Math.floor(at * 100));
    const start = Math.floor(at * SR);
    const count = Math.floor(decay * 5 * SR);
    const partials = [
      [1, 1.0, 1.0],
      [1.5, 0.55, 0.7],
      [1.99, 0.38, 0.5],
      [2.44, 0.2, 0.35],
      [2.89, 0.12, 0.25],
    ];
    let low = 0;
    for (let i = 0; i < count; i++) {
      const t = i / SR;
      const bend = 1 + 0.018 * Math.exp(-t / 0.05);
      let v = 0;
      for (const [ratio, amp, d] of partials) {
        v +=
          amp *
          Math.exp(-t / (decay * d)) *
          Math.sin(2 * Math.PI * f * ratio * bend * t);
      }
      // The mallet: a very short, dull thud.
      low += 0.12 * (rand() * 2 - 1 - low);
      const mallet = low * Math.exp(-t / 0.018) * 2.2;
      emit(
        start + i,
        (v * 0.5 + mallet) * Math.min(1, t / 0.003) * gain,
        0,
        wet,
      );
    }
  };

  // --- Voices of an Ottoman military band, and the sounds of a city -----------
  // Synthesised stand-ins, like the orchestral voices above: they borrow the
  // character of the instruments and are not recordings of them. Pitches are
  // equal-tempered; the commas of the makam tradition are not reproduced.

  /**
   * Ney: a breathy reed flute. Mostly fundamental, with air riding on the
   * tone, and every note reached from just below.
   */
  const ney = ({ from, to, note, gain, pan = 0, wet = 0.7, seed = 9 }) => {
    const f = hz(note);
    const rand = mulberry32(seed * 131 + Math.floor(from * 1000));
    const release = 0.32;
    const start = Math.floor(from * SR);
    const end = Math.min(N, Math.floor((to + release) * SR));
    const fc = 2 * Math.sin((Math.PI * Math.min(f * 2.2, SR / 6)) / SR);
    let phase = 0;
    let low = 0;
    let band = 0;
    for (let i = start; i < end; i++) {
      const t = i / SR - from;
      const env = smooth(t / 0.09) * (1 - smooth((t - (to - from)) / release));
      const scoop = 1 - 0.028 * Math.exp(-t / 0.055);
      const vib =
        smooth((t - 0.22) / 0.5) * 0.0055 * Math.sin(2 * Math.PI * 5.2 * t);
      phase += (2 * Math.PI * f * scoop * (1 + vib)) / SR;
      const tone =
        Math.sin(phase) +
        0.3 * Math.sin(2 * phase) +
        0.11 * Math.sin(3 * phase) +
        0.035 * Math.sin(4 * phase);
      low += fc * band;
      const high = rand() * 2 - 1 - low - 0.45 * band;
      band += fc * high;
      const breath = band * (0.2 + 0.5 * Math.exp(-t / 0.05));
      const air = 0.92 + 0.08 * Math.sin(2 * Math.PI * 0.7 * t + seed);
      emit(i, (tone * 0.75 + breath * 0.45) * env * air * gain, pan, wet);
    }
  };

  /**
   * Zurna: a double reed. Bright and nasal, its strength gathered in two
   * bands well above the note itself. Meant to be used quietly.
   */
  const zurna = ({ from, to, note, gain, pan = 0, wet = 0.55 }) => {
    const f = hz(note);
    const levels = [];
    let total = 0;
    for (let k = 1; k * f < 7000 && k <= 24; k++) {
      const fk = k * f;
      const level =
        (1 / k ** 0.5) *
        (0.2 +
          Math.exp(-(((fk - 1500) / 850) ** 2)) +
          0.45 * Math.exp(-(((fk - 3000) / 800) ** 2)));
      levels.push(level);
      total += level;
    }
    const release = 0.16;
    const start = Math.floor(from * SR);
    const end = Math.min(N, Math.floor((to + release) * SR));
    let phase = 0;
    for (let i = start; i < end; i++) {
      const t = i / SR - from;
      const env = smooth(t / 0.045) * (1 - smooth((t - (to - from)) / release));
      const vib =
        smooth((t - 0.15) / 0.3) * 0.004 * Math.sin(2 * Math.PI * 6.3 * t);
      const bend = 1 - 0.02 * Math.exp(-t / 0.03);
      phase += (2 * Math.PI * f * bend * (1 + vib)) / SR;
      let sum = 0;
      for (let k = 0; k < levels.length; k++) {
        sum += levels[k] * Math.sin((k + 1) * phase + k * 0.7);
      }
      emit(i, ((sum * env * gain) / total) * 3, pan, wet);
    }
  };

  /**
   * Davul: the two-headed drum of the band. "dum" is the heavy mallet on the
   * low head, "tek" the thin switch on the other.
   */
  const davul = ({
    at,
    gain,
    stroke = "dum",
    pan = 0,
    wet = 0.35,
    seed = 4,
  }) => {
    const rand = mulberry32(seed + Math.floor(at * 1000));
    const start = Math.floor(at * SR);
    if (stroke === "dum") {
      // The fundamental is support only; the overtones are what a phone plays.
      const partials = [
        [78, 1.0, 0.3],
        [141, 0.6, 0.2],
        [203, 0.32, 0.13],
        [288, 0.14, 0.08],
      ];
      let low = 0;
      for (let i = 0; i < 1.3 * SR; i++) {
        const t = i / SR;
        const bend = 1 + 0.12 * Math.exp(-t / 0.025);
        let v = 0;
        for (const [freq, amp, d] of partials) {
          v += amp * Math.exp(-t / d) * Math.sin(2 * Math.PI * freq * bend * t);
        }
        low += 0.2 * (rand() * 2 - 1 - low);
        const mallet = low * Math.exp(-t / 0.012) * 1.6;
        emit(
          start + i,
          (v * 0.6 + mallet) * Math.min(1, t / 0.002) * gain,
          pan,
          wet,
        );
      }
      return;
    }
    let last = 0;
    for (let i = 0; i < 0.3 * SR; i++) {
      const t = i / SR;
      const white = rand() * 2 - 1;
      const high = white - last;
      last = white;
      const skin =
        Math.exp(-t / 0.05) *
        (Math.sin(2 * Math.PI * 410 * t) +
          0.5 * Math.sin(2 * Math.PI * 655 * t));
      const click = high * Math.exp(-t / 0.006) * 0.5;
      emit(
        start + i,
        (skin * 0.5 + click) * Math.min(1, t / 0.001) * gain,
        pan,
        wet,
      );
    }
  };

  /** Kös: the great kettledrum. A long, dark stroke under everything else. */
  const kos = ({ at, note, gain, seed = 6 }) => {
    timpani({ at, note, gain, decay: 1.9, wet: 0.65, seed });
    thump({ at, from: 120, to: 62, decay: 0.28, gain: gain * 0.5, wet: 0.3 });
  };

  /** Zil: a pair of small cymbals, struck and left to ring briefly. */
  const zil = ({ at, gain, pan = 0, decay = 0.45, wet = 0.5, seed = 8 }) => {
    const rand = mulberry32(seed + Math.floor(at * 1000));
    const start = Math.floor(at * SR);
    const ratios = [1, 1.47, 1.83, 2.31, 2.74, 3.19, 3.77, 4.4];
    const phases = ratios.map(() => rand() * 6.28);
    let last = 0;
    for (let i = 0; i < decay * 5 * SR; i++) {
      const t = i / SR;
      let v = 0;
      for (let k = 0; k < ratios.length; k++) {
        v +=
          Math.exp(-t / (decay * (1 - k * 0.07))) *
          Math.sin(2 * Math.PI * 2350 * ratios[k] * t + phases[k]);
      }
      const white = rand() * 2 - 1;
      const high = white - last;
      last = white;
      emit(
        start + i,
        (v / ratios.length + high * 0.25 * Math.exp(-t / 0.03)) *
          Math.min(1, t / 0.001) *
          gain,
        pan,
        wet,
      );
    }
  };

  /** A ferry's horn across the water: two low reeds a third apart. */
  const ferryHorn = ({ at, length = 1.8, gain, pan = 0, wet = 0.75 }) => {
    const start = Math.floor(at * SR);
    const end = Math.min(N, Math.floor((at + length + 0.6) * SR));
    [156, 196].forEach((f, n) => {
      let phase = n;
      for (let i = start; i < end; i++) {
        const t = i / SR - at;
        const env = smooth(t / 0.18) * (1 - smooth((t - length) / 0.5));
        phase += (2 * Math.PI * f * (1 - 0.012 * Math.exp(-t / 0.12))) / SR;
        let v = 0;
        for (let k = 1; k <= 14; k++) {
          v += (1 / k ** 1.15) * Math.sin(k * phase + k * n);
        }
        const beat = 0.9 + 0.1 * Math.sin(2 * Math.PI * 3.1 * t + n);
        emit(i, v * env * beat * gain * 0.4, pan + (n ? 0.1 : -0.1), wet);
      }
    });
  };

  /** Water against a quay: dark noise that swells and falls back unevenly. */
  const water = ({ from, to, gain, pan = 0, wet = 0.3, seed = 12 }) => {
    const rand = mulberry32(seed);
    const start = Math.floor(from * SR);
    const end = Math.min(N, Math.floor(to * SR));
    let low = 0;
    let lower = 0;
    for (let i = start; i < end; i++) {
      const t = i / SR;
      const p = (i - start) / (end - start);
      const edge = smooth(p / 0.15) * smooth((1 - p) / 0.2);
      const swell =
        0.5 +
        0.3 * Math.sin(2 * Math.PI * 0.31 * t + seed) +
        0.2 * Math.sin(2 * Math.PI * 0.53 * t + 1.7 * seed);
      const white = rand() * 2 - 1;
      low += 0.11 * (white - low);
      lower += 0.02 * (white - lower);
      emit(
        i,
        (low - lower) * swell * swell * edge * gain * 3,
        pan + 0.4 * Math.sin(2 * Math.PI * 0.07 * t),
        wet,
      );
    }
  };

  /** A horse at a walk on cobbles: four dry knocks to a stride. */
  const hooves = ({
    from,
    to,
    gain,
    panFrom = -0.4,
    panTo = 0.3,
    seed = 14,
  }) => {
    const rand = mulberry32(seed);
    const stride = 1.05;
    const offsets = [0, 0.24, 0.52, 0.76];
    for (let at = from; at < to; at += stride) {
      offsets.forEach((offset, n) => {
        const when = at + offset + (rand() - 0.5) * 0.03;
        if (when >= to) return;
        const p = (when - from) / (to - from);
        const level = smooth(p / 0.2) * smooth((1 - p) / 0.25);
        const pitch = 760 + rand() * 420 + (n % 2) * 180;
        const start = Math.floor(when * SR);
        let low = 0;
        for (let i = 0; i < 0.12 * SR; i++) {
          const t = i / SR;
          low += 0.35 * (rand() * 2 - 1 - low);
          const knock =
            Math.exp(-t / 0.016) * Math.sin(2 * Math.PI * pitch * t) +
            low * Math.exp(-t / 0.008) * 0.9;
          emit(
            start + i,
            knock * Math.min(1, t / 0.0008) * gain * level,
            panFrom + (panTo - panFrom) * p,
            0.35,
          );
        }
      });
    }
  };

  /**
   * A crowd some way off: a dozen voices' worth of noise, each shaped by a
   * moving mouth and rising and falling at the pace of speech. No words.
   */
  const crowd = ({ from, to, gain, wet = 0.5, seed = 16 }) => {
    const rand = mulberry32(seed);
    const start = Math.floor(from * SR);
    const end = Math.min(N, Math.floor(to * SR));
    const voices = 12;
    for (let v = 0; v < voices; v++) {
      const pitch = 105 + rand() * 130;
      const rate = 2.6 + rand() * 2.4;
      const offset = rand() * 20;
      const pan = (v / (voices - 1) - 0.5) * 1.5;
      const formant = 420 + rand() * 500;
      const drift = 0.2 + rand() * 0.4;
      let phase = rand() * 6.28;
      let low = 0;
      let band = 0;
      for (let i = start; i < end; i++) {
        const t = i / SR;
        const p = (i - start) / (end - start);
        const edge = smooth(p / 0.18) * smooth((1 - p) / 0.22);
        // Syllables: on for a moment, off for a moment, never in step.
        const talk = Math.max(
          0,
          Math.sin(2 * Math.PI * rate * t + offset) *
            Math.sin(2 * Math.PI * 0.23 * t + offset * 3),
        );
        const centre =
          formant * (1 + 0.45 * Math.sin(2 * Math.PI * drift * 3 * t + offset));
        const fc = 2 * Math.sin((Math.PI * centre) / SR);
        phase +=
          (2 *
            Math.PI *
            pitch *
            (1 + 0.06 * Math.sin(2 * Math.PI * rate * 0.5 * t + v))) /
          SR;
        // A buzz with many harmonics stands in for the voice itself.
        let buzz = 0;
        for (let k = 1; k <= 12; k++) buzz += Math.sin(k * phase) / k;
        const input = buzz * 0.6 + (rand() * 2 - 1) * 0.25;
        low += fc * band;
        const high = input - low - 0.5 * band;
        band += fc * high;
        emit(i, (band * talk * edge * gain) / 4, pan, wet);
      }
    }
  };

  /** A tram's foot gong: two quick strokes. */
  const tramBell = ({ at, gain, pan = 0 }) => {
    [0, 0.21].forEach((offset) => {
      bell({ at: at + offset, note: "A5", gain, pan, decay: 0.42, wet: 0.5 });
      bell({
        at: at + offset,
        note: "E6",
        gain: gain * 0.4,
        pan,
        decay: 0.3,
        wet: 0.5,
      });
    });
  };

  /** A phone notification: two short, clean tones, the second higher. */
  const notify = ({ at, gain, pan = 0 }) => {
    [
      [0, 1318.5],
      [0.13, 1760],
    ].forEach(([offset, f]) => {
      const start = Math.floor((at + offset) * SR);
      for (let i = 0; i < 0.5 * SR; i++) {
        const t = i / SR;
        const tone =
          Math.sin(2 * Math.PI * f * t) +
          0.25 * Math.sin(2 * Math.PI * f * 2 * t);
        emit(
          start + i,
          tone * Math.min(1, t / 0.004) * Math.exp(-t / 0.11) * gain,
          pan,
          0.35,
        );
      }
    });
  };

  /** A patient monitor some way off: one soft beep for each heartbeat. */
  const monitor = ({ from, to, gain, pan = 0.25, every = 0.92 }) => {
    for (let at = from; at < to - 0.15; at += every) {
      const p = (at - from) / (to - from);
      const level = smooth(p / 0.15) * smooth((1 - p) / 0.2);
      const start = Math.floor(at * SR);
      for (let i = 0; i < 0.11 * SR; i++) {
        const t = i / SR;
        const edge = Math.min(1, t / 0.006) * Math.min(1, (0.11 - t) / 0.02);
        emit(
          start + i,
          Math.sin(2 * Math.PI * 988 * t) * edge * gain * level,
          pan,
          0.45,
        );
      }
    }
  };

  /**
   * A workshop floor: the steady hum of motors, air moving, and a press
   * coming down at an even pace.
   */
  const machine = ({ from, to, gain, seed = 21, every = 0.86 }) => {
    const rand = mulberry32(seed);
    const start = Math.floor(from * SR);
    const count = Math.floor((to - from) * SR);
    let low = 0;
    let air = 0;
    for (let i = 0; i < count; i++) {
      const t = i / SR;
      const p = i / count;
      const level = smooth(p / 0.15) * smooth((1 - p) / 0.2);
      const white = rand() * 2 - 1;
      low += 0.02 * (white - low);
      air += 0.3 * (white - air);
      const hum =
        Math.sin(2 * Math.PI * 50 * t) * 0.5 +
        Math.sin(2 * Math.PI * 100 * t + 0.6) * 0.3 +
        Math.sin(2 * Math.PI * 150 * t + 1.1) * 0.12;
      const beat = (t % every) / every;
      const press =
        Math.exp((-beat * every) / 0.05) *
        (white * 0.6 + Math.sin(2 * Math.PI * 190 * t)) *
        0.9;
      emit(
        start + i,
        (hum * 0.22 + low * 2.2 + (white - air) * 0.05 + press * 0.3) *
          gain *
          level,
        Math.sin(t * 0.4) * 0.3,
        0.4,
      );
    }
  };

  /** Footsteps on a hard floor, one person walking past. */
  const steps = ({
    from,
    to,
    gain,
    panFrom = -0.3,
    panTo = 0.3,
    seed = 23,
    every = 0.56,
  }) => {
    const rand = mulberry32(seed);
    let n = 0;
    for (let at = from; at < to - 0.1; at += every + (rand() - 0.5) * 0.04) {
      const p = (at - from) / (to - from);
      const level = smooth(p / 0.2) * smooth((1 - p) / 0.25);
      const start = Math.floor(at * SR);
      const pitch = 150 + (n++ % 2) * 22 + rand() * 12;
      let low = 0;
      for (let i = 0; i < 0.14 * SR; i++) {
        const t = i / SR;
        low += 0.25 * (rand() * 2 - 1 - low);
        const heel =
          Math.sin(2 * Math.PI * pitch * t) * Math.exp(-t / 0.03) +
          low * Math.exp(-t / 0.012) * 1.1;
        emit(
          start + i,
          heel * Math.min(1, t / 0.001) * gain * level,
          panFrom + (panTo - panFrom) * p,
          0.5,
        );
      }
    }
  };

  /**
   * An electric train going by: the rush of air, the paired knock of wheels
   * over rail joints and the rising whine of its motors.
   */
  const train = ({
    from,
    to,
    gain,
    panFrom = -0.7,
    panTo = 0.7,
    seed = 18,
  }) => {
    whoosh({
      from,
      to,
      fromHz: 320,
      toHz: 1250,
      gain: gain * 0.5,
      panFrom,
      panTo,
      peak: 0.5,
      wet: 0.35,
      seed,
    });
    const start = Math.floor(from * SR);
    const end = Math.min(N, Math.floor(to * SR));
    let phase = 0;
    for (let i = start; i < end; i++) {
      const p = (i - start) / (end - start);
      const env = Math.sin(Math.PI * p) ** 2;
      phase += (2 * Math.PI * (330 + 260 * smooth(p * 1.4))) / SR;
      emit(
        i,
        (Math.sin(phase) + 0.3 * Math.sin(2 * phase)) * env * gain * 0.035,
        panFrom + (panTo - panFrom) * p,
        0.4,
      );
    }
    for (let at = from + 0.3; at < to - 0.3; at += 0.62) {
      const p = (at - from) / (to - from);
      const level = Math.sin(Math.PI * p) ** 2;
      [0, 0.11].forEach((offset) => {
        thump({
          at: at + offset,
          from: 190,
          to: 110,
          decay: 0.035,
          gain: gain * 0.22 * level,
          wet: 0.3,
        });
      });
    }
  };

  /** Mixes down through the reverb and a soft limiter and writes a WAV. */
  // --- Everyday sounds for the drama studio -------------------------------------

  /** A phone vibrating on a desk: short rattling bursts. */
  const buzz = ({ at, gain, bursts = 2, pan = -0.2 }) => {
    const rand = mulberry32(31);
    for (let b = 0; b < bursts; b++) {
      const start = Math.floor((at + b * 0.42) * SR);
      const length = 0.26;
      for (let i = 0; i < length * SR; i++) {
        const t = i / SR;
        const edge = Math.min(1, t / 0.012) * Math.min(1, (length - t) / 0.04);
        const motor = Math.sin(2 * Math.PI * 172 * t);
        const rattle =
          Math.sign(motor) * 0.25 + (rand() * 2 - 1) * 0.12 * Math.abs(motor);
        emit(
          start + i,
          (motor * 0.6 + rattle + Math.sin(2 * Math.PI * 344 * t) * 0.25) *
            edge *
            gain,
          pan,
          0.2,
        );
      }
    }
  };

  /** Typing: irregular soft key presses between two moments. */
  const keys = ({ from, to, gain, seed = 41, rate = 6.5, pan = 0.1 }) => {
    const rand = mulberry32(seed);
    let at = from;
    let n = 0;
    while (at < to) {
      const start = Math.floor(at * SR);
      const body = 900 + rand() * 700;
      const level = gain * (0.6 + rand() * 0.4);
      let last = 0;
      for (let i = 0; i < 0.045 * SR; i++) {
        const t = i / SR;
        const white = rand() * 2 - 1;
        const high = white - last;
        last = white;
        emit(
          start + i,
          (high * 0.5 * Math.exp(-t / 0.004) +
            Math.sin(2 * Math.PI * body * t) * 0.5 * Math.exp(-t / 0.012)) *
            level,
          pan + (rand() - 0.5) * 0.3,
          0.18,
        );
      }
      // Words come in bursts: a few quick keys, then a breath.
      n++;
      at += (n % 5 === 0 ? 0.32 : 0.09) + rand() / rate;
    }
  };

  /** A desk drawer pulled open: runners sliding, then the stop. */
  const drawer = ({ at, gain, length = 0.7, pan = 0.15 }) => {
    const rand = mulberry32(53);
    const start = Math.floor(at * SR);
    let low = 0;
    let mid = 0;
    for (let i = 0; i < length * SR; i++) {
      const t = i / SR;
      const white = rand() * 2 - 1;
      low += 0.05 * (white - low);
      mid += 0.35 * (white - mid);
      const env = smooth(t / 0.08) * (1 - smooth((t - length + 0.12) / 0.12));
      const rumble = Math.sin(2 * Math.PI * (70 + 25 * (t / length)) * t) * 0.25;
      emit(start + i, (low * 2.4 + (mid - low) * 0.35 + rumble) * env * gain, pan, 0.25);
    }
    thump({ at: at + length, from: 150, to: 60, decay: 0.06, gain: gain * 1.1, wet: 0.25 });
  };

  /** Ceiling lights switched on by a sensor: relay click, tubes catching. */
  const lights = ({ at, gain, pan = 0.3 }) => {
    const rand = mulberry32(67);
    [0, 0.09, 0.21].forEach((offset, n) => {
      const start = Math.floor((at + offset) * SR);
      let last = 0;
      for (let i = 0; i < 0.05 * SR; i++) {
        const t = i / SR;
        const white = rand() * 2 - 1;
        const high = white - last;
        last = white;
        emit(
          start + i,
          (high * Math.exp(-t / 0.003) +
            Math.sin(2 * Math.PI * (2400 - n * 500) * t) * Math.exp(-t / 0.01) * 0.6) *
            gain *
            (n === 0 ? 1 : 0.55),
          pan,
          0.5,
        );
      }
    });
    // The hum of the tubes, fading into the room.
    const start = Math.floor((at + 0.1) * SR);
    for (let i = 0; i < 2.4 * SR; i++) {
      const t = i / SR;
      const env = smooth(t / 0.3) * (1 - smooth((t - 1.2) / 1.2));
      emit(
        start + i,
        (Math.sin(2 * Math.PI * 100 * t) * 0.5 + Math.sin(2 * Math.PI * 200 * t + 0.4) * 0.3 +
          Math.sin(2 * Math.PI * 400 * t + 1.3) * 0.12) *
          env *
          gain *
          0.35,
        pan,
        0.4,
      );
    }
  };

  /** The air of an empty room: ventilation and a faint mains hum. */
  const room = ({ from, to, gain, seed = 71 }) => {
    const rand = mulberry32(seed);
    const start = Math.floor(from * SR);
    const count = Math.floor((to - from) * SR);
    let low = 0;
    let lower = 0;
    for (let i = 0; i < count && start + i < N; i++) {
      const t = i / SR;
      const white = rand() * 2 - 1;
      low += 0.012 * (white - low);
      lower += 0.02 * (low - lower);
      const env = smooth(t / 1.2) * smooth((to - from - t) / 1.2);
      const value =
        (lower * 26 + Math.sin(2 * Math.PI * 50 * t) * 0.05 + Math.sin(2 * Math.PI * 100 * t) * 0.03) *
        env *
        gain;
      emit(start + i, value, Math.sin(t * 0.13) * 0.3, 0.15);
    }
  };

  /** A small metal object lifted: a bright double ring. */
  const jingle = ({ at, gain, pan = 0.1 }) => {
    [
      [0, 3100],
      [0.05, 4250],
      [0.16, 3600],
    ].forEach(([offset, f]) => {
      const start = Math.floor((at + offset) * SR);
      for (let i = 0; i < 0.35 * SR; i++) {
        const t = i / SR;
        emit(
          start + i,
          (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.51 * t)) *
            Math.exp(-t / 0.07) *
            gain *
            0.5,
          pan,
          0.5,
        );
      }
    });
  };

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
    strings,
    spiccato,
    horn,
    timpani,
    ney,
    zurna,
    davul,
    kos,
    zil,
    ferryHorn,
    water,
    hooves,
    crowd,
    tramBell,
    notify,
    monitor,
    machine,
    steps,
    train,
    buzz,
    keys,
    drawer,
    lights,
    room,
    jingle,
    write,
  };
};
