#!/usr/bin/env node
/**
 * Original score and sound design for "Ya Şöyle Olsaydı? - Bölüm 01".
 *
 * Synthesized from scratch (see scripts/lib/synth.mjs): no samples, no
 * loops, nothing to license.
 *
 *   node scripts/generate-what-if-200-score.mjs [output.wav]
 *
 * Cue times mirror `src/films/what-if-200/timeline.ts`. If you retime the
 * film, retime the cues below.
 */
import { createSynth } from "./lib/synth.mjs";

const OUT = process.argv[2] ?? "public/audio/what-if-200/score.wav";
const s = createSynth({ duration: 35 });

// 0-4 s  Space, then the number. A swell into one deep hit at 0.4 s.
s.whoosh({
  from: 0,
  to: 0.44,
  fromHz: 180,
  toHz: 2600,
  gain: 0.2,
  peak: 0.94,
  seed: 3,
});
s.impact({ at: 0.4, gain: 0.8 });
s.pad({
  from: 0.4,
  to: 4.1,
  notes: ["A1", "E2", "A2", "B3", "C4", "E4"],
  gain: 0.2,
  attack: 0.5,
  release: 1.4,
});
s.bell({ at: 0.42, note: "E6", gain: 0.035, pan: 0.3, decay: 1.8 });
// The number shrinks into the sentence.
s.whoosh({
  from: 1.45,
  to: 2.35,
  fromHz: 2400,
  toHz: 300,
  gain: 0.1,
  peak: 0.35,
  seed: 5,
});
s.pluck({ at: 2.15, notes: ["A4", "E5"], gain: 0.1, decay: 1.4 });
// Tilt up into the timeline.
s.whoosh({
  from: 3.6,
  to: 4.4,
  fromHz: 300,
  toHz: 1900,
  gain: 0.12,
  peak: 0.6,
  panFrom: -0.4,
  panTo: 0.4,
  seed: 9,
});

// 4-9 s  A lifetime on a line: the years race by as accelerating clock
// ticks, land on 80, then the camera pulls back to the full 200.
s.pad({
  from: 3.9,
  to: 9.0,
  notes: ["F2", "C3", "A3", "C4", "E4"],
  gain: 0.17,
  attack: 0.8,
  release: 1.3,
});
{
  // 0 -> 80 between 4.25 and 5.55 s: one tick per four years.
  const from = 4.25;
  const to = 5.55;
  for (let k = 1; k <= 20; k++) {
    // The camera eases in and out, so the ticks bunch up mid-run: this is
    // the time at which an in-out quad reaches fraction p.
    const p = k / 20;
    const t = p < 0.5 ? Math.sqrt(p / 2) : 1 - Math.sqrt((1 - p) / 2);
    s.clock({
      at: from + t * (to - from),
      gain: 0.07 + 0.05 * p,
      pitch: 1700 + 500 * p,
      pan: k % 2 ? -0.3 : 0.3,
    });
  }
}
s.pluck({ at: 5.58, notes: ["E4", "E5"], gain: 0.15, decay: 1.2 }); // 80
s.thump({ at: 5.58, from: 110, to: 52, decay: 0.12, gain: 0.3 });
s.whoosh({
  from: 5.85,
  to: 6.85,
  fromHz: 1600,
  toHz: 260,
  gain: 0.09,
  peak: 0.3,
  seed: 11,
});
// The light runs on: 120, 160, 200.
s.bell({ at: 7.0, note: "A5", gain: 0.06, pan: -0.2 });
s.bell({ at: 7.45, note: "C6", gain: 0.06, pan: 0.1 });
s.bell({ at: 7.9, note: "E6", gain: 0.08, pan: 0.35, decay: 1.8 });
s.thump({ at: 7.9, from: 96, to: 44, decay: 0.2, gain: 0.34 });
for (const at of [6.5, 7.0, 7.5, 8.0, 8.5]) {
  s.clock({ at, gain: 0.05, pitch: 1500, pan: 0 });
}
// Iris opens onto the city.
s.whoosh({
  from: 8.55,
  to: 9.45,
  fromHz: 400,
  toHz: 3200,
  gain: 0.13,
  peak: 0.55,
  seed: 13,
});

// 9-15 s  Wonder. The harmony lifts to major; an arpeggio keeps time and a
// note lands with every career.
s.pad({
  from: 8.9,
  to: 12.1,
  notes: ["C2", "G2", "E3", "G3", "D4", "E4"],
  gain: 0.18,
  attack: 0.7,
  release: 1.2,
});
s.pad({
  from: 11.9,
  to: 15.0,
  notes: ["G2", "D3", "B3", "D4", "G4"],
  gain: 0.17,
  attack: 0.8,
  release: 1.3,
});
{
  const pattern = ["E5", "G4", "D5", "G4", "C5", "G4", "D5", "G4"];
  const second = ["D5", "G4", "B4", "G4", "D5", "G4", "G5", "G4"];
  for (let k = 0; k < 22; k++) {
    const at = 9.25 + k * 0.25;
    const note = (at < 12 ? pattern : second)[k % 8];
    s.pluck({
      at,
      notes: [note],
      gain: 0.035,
      pan: k % 2 ? 0.35 : -0.35,
      decay: 0.5,
      wet: 0.7,
    });
  }
}
[
  [10.4, "C5"],
  [10.95, "E5"],
  [11.5, "G5"],
  [12.05, "B5"],
  [12.6, "D6"],
].forEach(([at, note], k) => {
  s.bell({ at, note, gain: 0.07, pan: -0.4 + k * 0.2, decay: 1.1 });
});

// 15-21 s  Family. Everything slows and warms: a simple melody over F.
s.whoosh({
  from: 14.5,
  to: 15.5,
  fromHz: 2200,
  toHz: 320,
  gain: 0.07,
  peak: 0.45,
  seed: 17,
});
s.pad({
  from: 14.8,
  to: 18.1,
  notes: ["F2", "C3", "A3", "C4", "F4"],
  gain: 0.2,
  attack: 0.9,
  release: 1.4,
});
s.pad({
  from: 17.9,
  to: 20.9,
  notes: ["C2", "G2", "E3", "G3", "C4", "E4"],
  gain: 0.2,
  attack: 0.9,
  release: 1.5,
});
[
  [15.35, "A4"],
  [16.0, "C5"],
  [16.65, "F5"],
  [17.5, "E5"],
  [18.15, "G5"],
  [18.8, "E5"],
  [19.45, "C5"],
].forEach(([at, note]) => {
  s.pluck({ at, notes: [note], gain: 0.12, decay: 1.6, wet: 0.7 });
});
// One small bell per generation of the family tree.
[
  [17.75, "C5"],
  [18.3, "E5"],
  [18.85, "G5"],
  [19.4, "C6"],
  [19.95, "E6"],
].forEach(([at, note], k) => {
  s.bell({
    at,
    note,
    gain: 0.04 + k * 0.006,
    pan: k % 2 ? 0.3 : -0.3,
    decay: 1.2,
  });
});

// 21-28 s  The other side. The floor drops out: low minor drone, a slow
// clock, and a hit under each question.
s.whoosh({
  from: 20.5,
  to: 21.5,
  fromHz: 1800,
  toHz: 140,
  gain: 0.14,
  peak: 0.5,
  seed: 19,
});
s.pad({
  from: 20.9,
  to: 28.0,
  notes: ["A1", "E2", "A2", "C3", "E3"],
  gain: 0.22,
  attack: 1.0,
  release: 1.2,
});
s.pad({
  from: 23.4,
  to: 28.0,
  notes: ["F3", "B3", "E4"],
  gain: 0.07,
  attack: 2.2,
  release: 0.9,
  wet: 0.7,
});
for (const [k, at] of [21.75, 23.85, 25.95].entries()) {
  // Kept moderate: every one of these lands under the narrator.
  s.impact({ at, gain: 0.36 + k * 0.03, tail: 0.4, seed: 23 + k });
  s.pluck({ at, notes: ["A3", "E4"], gain: 0.09, decay: 1.4 });
}
for (let at = 21.25; at < 27.9; at += 0.5) {
  s.clock({
    at,
    gain: 0.045,
    pitch: 1300,
    pan: Math.round(at * 2) % 2 ? 0.25 : -0.25,
  });
}

// 28-35 s  The question. The clock stops; sparse notes, then silence for
// the viewer to answer.
s.whoosh({
  from: 27.5,
  to: 28.5,
  fromHz: 900,
  toHz: 200,
  gain: 0.08,
  peak: 0.4,
  seed: 29,
});
s.pad({
  from: 28.0,
  to: 32.5,
  notes: ["A2", "E3", "B3", "C4"],
  gain: 0.14,
  attack: 1.2,
  release: 1.6,
});
s.pluck({ at: 28.55, notes: ["E5"], gain: 0.11, decay: 2.0, wet: 0.8 });
s.pluck({ at: 30.1, notes: ["C5"], gain: 0.11, decay: 2.0, wet: 0.8 });
s.pluck({ at: 31.3, notes: ["A4"], gain: 0.1, decay: 2.0, wet: 0.8 });
s.pad({
  from: 32.2,
  to: 34.3,
  notes: ["F2", "C3", "A3", "E4", "G4"],
  gain: 0.16,
  attack: 0.9,
  release: 1.0,
});
s.pluck({ at: 32.6, notes: ["A4", "E5"], gain: 0.12, decay: 2.2, wet: 0.8 });
s.thump({ at: 32.6, from: 80, to: 40, decay: 0.3, gain: 0.3 });
s.bell({ at: 33.6, note: "E6", gain: 0.04, pan: 0.2, decay: 1.6 });

// Fixed gain (not normalised), so the file is identical between runs.
s.write(OUT, { gain: 0.88, fadeOut: 0.5 });
