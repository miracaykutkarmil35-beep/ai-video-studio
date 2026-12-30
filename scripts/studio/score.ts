/**
 * Original score and sound design for a production, from the music timeline
 * and sound cues of its Master Film Plan.
 *
 * One continuous piece for the whole film: chords overlap across section
 * changes, cues sit on the film's global clock, nothing restarts at a render
 * segment. Every sample is synthesised here; there are no recordings.
 *
 *   npx tsx scripts/studio/score.ts <production-id>
 */
import { createSynth } from "../lib/synth.mjs";
import type { MasterFilmPlan } from "../../src/studio/plan/schema";
import { loadPlan, productionPaths } from "./lib/production";

const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const transpose = (note: string, semitones: number) => {
  const match = note.match(/^([A-G]#?)(-?\d)$/);
  if (!match) {
    throw new Error(`Bad note name: ${note}`);
  }
  const index = NOTES.indexOf(match[1]) + Number(match[2]) * 12 + semitones;
  return `${NOTES[((index % 12) + 12) % 12]}${Math.floor(index / 12)}`;
};

export const writeScore = (plan: MasterFilmPlan, file: string) => {
  const duration = plan.format.durationSeconds;
  const synth = createSynth({ duration });
  let seed = 11;

  for (const section of plan.music.sections) {
    const layers = new Set(section.layers);
    const level = 0.5 + 0.5 * section.intensity;
    let bar = 0;
    for (
      let at = section.from;
      at < section.to - 0.05;
      at += section.barSeconds
    ) {
      const chord = section.chords[bar % section.chords.length];
      const end = Math.min(section.to, at + section.barSeconds);
      bar++;
      if (layers.has("pad")) {
        // The release runs into the next bar: no gap, no restart, even where
        // one section hands over to the next.
        synth.pad({
          from: at,
          to: end,
          notes: chord,
          gain: 0.2 * level,
          attack: 1.1,
          release: 2.0,
        });
      }
      if (layers.has("bass")) {
        synth.pad({
          from: at,
          to: end,
          notes: [transpose(chord[0], 12)],
          gain: 0.11 * level,
          attack: 0.25,
          release: 0.9,
          wet: 0.2,
        });
      }
      if (layers.has("pulse")) {
        const step = section.barSeconds / 8;
        for (let i = 0; i < 8 && at + i * step < end - 0.02; i++) {
          synth.pluck({
            at: at + i * step,
            notes: [transpose(chord[0], 24)],
            gain: (i % 4 === 0 ? 0.075 : 0.045) * level,
            pan: i % 2 === 0 ? -0.2 : 0.2,
            decay: 0.32,
            wet: 0.35,
          });
        }
      }
      if (layers.has("arp")) {
        const tones = [chord[1], chord[2], chord[3] ?? chord[1], chord[2]].map(
          (n) => transpose(n, 24),
        );
        const step = section.barSeconds / 4;
        tones.forEach((note, i) => {
          if (at + i * step < end - 0.05) {
            synth.pluck({
              at: at + i * step + 0.02,
              notes: [note],
              gain: 0.07 * level,
              pan: [-0.45, 0.3, -0.15, 0.5][i],
              decay: 1.5,
              wet: 0.8,
            });
          }
        });
      }
      if (layers.has("strings")) {
        // Violins and violas hold the harmony; each bar's bow runs a little
        // into the next, so the chords join.
        synth.strings({
          from: at,
          to: end,
          notes: chord.slice(1).map((n) => transpose(n, 12)),
          gain: 0.085 * level,
          attack: 0.5,
          release: 1.1,
          seed: seed++,
        });
      }
      if (layers.has("celli")) {
        synth.strings({
          from: at,
          to: end,
          notes: [transpose(chord[0], 12), chord[1]],
          gain: 0.1 * level,
          attack: 0.35,
          release: 0.9,
          players: 3,
          cutoff: 1500,
          wet: 0.4,
          seed: seed++,
        });
      }
      if (layers.has("ostinato")) {
        // Eight short strokes a bar on root, fifth and octave.
        const root = transpose(chord[0], 12);
        const figure = [0, 7, 12, 7, 0, 7, 12, 7];
        const step = section.barSeconds / 8;
        figure.forEach((interval, i) => {
          if (at + i * step < end - 0.03) {
            synth.spiccato({
              at: at + i * step,
              note: transpose(root, interval),
              gain: (i % 4 === 0 ? 0.16 : 0.1) * level,
              pan: i % 2 === 0 ? -0.25 : 0.2,
              length: Math.min(0.22, step * 0.7),
            });
          }
        });
      }
      if (layers.has("horns") && section.melody.length === 0) {
        synth.horn({
          from: at,
          to: end - 0.1,
          note: transpose(chord[0], 12),
          gain: 0.07 * level,
          attack: 0.5,
          release: 0.8,
          pan: -0.2,
        });
        synth.horn({
          from: at,
          to: end - 0.1,
          note: transpose(chord[1], 12),
          gain: 0.05 * level,
          attack: 0.6,
          release: 0.8,
          pan: 0.25,
        });
      }
      if (layers.has("timpani")) {
        synth.timpani({
          at,
          note: transpose(chord[0], 12),
          gain: 0.3 * level,
          seed: seed++,
        });
        if (section.intensity > 0.7 && at + section.barSeconds * 0.875 < end) {
          synth.timpani({
            at: at + section.barSeconds * 0.875,
            note: transpose(chord[0], 12),
            gain: 0.14 * level,
            decay: 0.6,
            seed: seed++,
          });
        }
      }
      if (layers.has("davul")) {
        // Düyek, the eight-beat pattern of the marches: düm tek . tek düm . tek .
        const pattern = [
          "dum",
          "tek",
          "",
          "tek",
          "dum",
          "",
          "tek",
          "",
        ] as const;
        const step = section.barSeconds / 8;
        pattern.forEach((stroke, i) => {
          if (stroke === "" || at + i * step >= end - 0.03) {
            return;
          }
          synth.davul({
            at: at + i * step,
            stroke,
            gain:
              (stroke === "dum" ? (i === 0 ? 0.3 : 0.22) : 0.085) *
              level *
              (0.6 + 0.4 * section.intensity),
            pan: stroke === "dum" ? -0.1 : 0.25,
            seed: seed++,
          });
        });
      }
      if (layers.has("kos")) {
        synth.kos({
          at,
          note: transpose(chord[0], 12),
          gain: 0.26 * level,
          seed: seed++,
        });
        if (section.intensity > 0.75 && at + section.barSeconds * 0.75 < end) {
          synth.kos({
            at: at + section.barSeconds * 0.75,
            note: transpose(chord[0], 12),
            gain: 0.13 * level,
            seed: seed++,
          });
        }
      }
      if (layers.has("zil")) {
        for (const beat of [0, 0.5]) {
          if (at + beat * section.barSeconds < end - 0.05) {
            synth.zil({
              at: at + beat * section.barSeconds,
              gain: (beat === 0 ? 0.05 : 0.03) * level,
              pan: 0.35,
              seed: seed++,
            });
          }
        }
      }
      if (layers.has("harp")) {
        const tones = [
          chord[0],
          chord[1],
          chord[2],
          chord[3] ?? transpose(chord[0], 12),
          transpose(chord[1], 12),
          transpose(chord[2], 12),
        ].map((n) => transpose(n, 12));
        const step = section.barSeconds / 8;
        tones.forEach((note, i) => {
          if (at + i * step < end - 0.05) {
            synth.pluck({
              at: at + i * step + 0.01,
              notes: [note],
              gain: 0.06 * level,
              pan: -0.5 + i * 0.2,
              decay: 1.1,
              wet: 0.75,
            });
          }
        });
      }
      if (layers.has("air")) {
        synth.whoosh({
          from: at,
          to: end + 1.2,
          fromHz: 900,
          toHz: 1500,
          gain: 0.012 * level,
          panFrom: -0.5,
          panTo: 0.5,
          peak: 0.5,
          wet: 0.6,
          seed: seed++,
        });
      }
    }
  }

  // The tune, where a section has one: horns if the section has them,
  // otherwise the upper strings.
  for (const section of plan.music.sections) {
    const level = 0.5 + 0.5 * section.intensity;
    for (const [bar, note, bars] of section.melody) {
      const from = section.from + bar * section.barSeconds;
      const to = Math.min(section.to + 0.4, from + bars * section.barSeconds);
      if (from >= section.to) {
        continue;
      }
      const band =
        section.layers.includes("ney") || section.layers.includes("zurna");
      if (section.layers.includes("ney")) {
        synth.ney({
          from,
          to: to - 0.06,
          note,
          gain: 0.15 * level,
          pan: -0.2,
          seed: seed++,
        });
      }
      if (section.layers.includes("zurna")) {
        synth.zurna({
          from,
          to: to - 0.08,
          note,
          gain: 0.045 * level,
          pan: 0.3,
        });
      }
      if (section.layers.includes("horns")) {
        synth.horn({
          from,
          to: to - 0.08,
          note,
          gain: 0.12 * level,
          pan: -0.15,
        });
      }
      // Where the band carries the tune, the strings stay on the harmony
      // until the music has grown.
      if (
        section.layers.includes("strings") &&
        (!band || section.intensity >= 0.75)
      ) {
        synth.strings({
          from,
          to: to - 0.05,
          notes: [transpose(note, section.layers.includes("horns") ? 12 : 0)],
          gain: 0.07 * level,
          attack: 0.18,
          release: 0.6,
          players: 5,
          cutoff: 3400,
          seed: seed++,
        });
      }
    }
  }

  for (const cue of plan.sfx) {
    const length = cue.duration ?? 1.2;
    switch (cue.type) {
      case "impact":
        synth.impact({
          at: cue.at,
          gain: 0.5 * cue.gain,
          tail: 0.7,
          seed: seed++,
        });
        synth.thump({
          at: cue.at,
          from: 90,
          to: 38,
          decay: 0.5,
          gain: 0.5 * cue.gain,
        });
        break;
      case "whoosh":
        synth.whoosh({
          from: cue.at,
          to: cue.at + length,
          fromHz: 260,
          toHz: 2400,
          gain: 0.16 * cue.gain,
          panFrom: -0.6,
          panTo: 0.6,
          peak: 0.55,
          seed: seed++,
        });
        break;
      case "riser":
        synth.whoosh({
          from: cue.at,
          to: cue.at + length,
          fromHz: 180,
          toHz: 5200,
          gain: 0.14 * cue.gain,
          peak: 0.93,
          wet: 0.45,
          seed: seed++,
        });
        break;
      case "rumble":
        synth.whoosh({
          from: cue.at,
          to: cue.at + length,
          fromHz: 70,
          toHz: 170,
          gain: 0.5 * cue.gain,
          peak: 0.2,
          wet: 0.2,
          seed: seed++,
        });
        break;
      case "shimmer": {
        // A handful of high bells from the chord that is sounding.
        const section =
          plan.music.sections.find((s) => cue.at >= s.from && cue.at < s.to) ??
          plan.music.sections[0];
        const index = Math.floor((cue.at - section.from) / section.barSeconds);
        const chord = section.chords[index % section.chords.length];
        const count = 5;
        for (let i = 0; i < count; i++) {
          synth.bell({
            at: cue.at + (i / count) * length * 0.8,
            note: transpose(
              chord[1 + (i % (chord.length - 1))],
              36 + (i % 2) * 12,
            ),
            gain: 0.05 * cue.gain,
            pan: [-0.5, 0.4, -0.2, 0.6, 0][i],
            decay: 1.8,
            wet: 0.85,
          });
        }
        break;
      }
      case "tick":
        synth.clock({ at: cue.at, gain: 0.3 * cue.gain, pitch: 1500 });
        break;
      case "ferry":
        synth.ferryHorn({
          at: cue.at,
          length,
          gain: 0.16 * cue.gain,
          pan: -0.3,
        });
        break;
      case "water":
        synth.water({
          from: cue.at,
          to: cue.at + length,
          gain: 0.12 * cue.gain,
          seed: seed++,
        });
        break;
      case "hooves":
        synth.hooves({
          from: cue.at,
          to: cue.at + length,
          gain: 0.34 * cue.gain,
          seed: seed++,
        });
        break;
      case "crowd":
        synth.crowd({
          from: cue.at,
          to: cue.at + length,
          gain: 0.26 * cue.gain,
          seed: seed++,
        });
        break;
      case "trambell":
        synth.tramBell({ at: cue.at, gain: 0.09 * cue.gain, pan: 0.3 });
        break;
      case "notify":
        synth.notify({ at: cue.at, gain: 0.13 * cue.gain, pan: 0 });
        break;
      case "monitor":
        synth.monitor({
          from: cue.at,
          to: cue.at + length,
          gain: 0.07 * cue.gain,
        });
        break;
      case "machine":
        synth.machine({
          from: cue.at,
          to: cue.at + length,
          gain: 0.3 * cue.gain,
          seed: seed++,
        });
        break;
      case "steps":
        synth.steps({
          from: cue.at,
          to: cue.at + length,
          gain: 0.3 * cue.gain,
          seed: seed++,
        });
        break;
      case "train":
        synth.train({
          from: cue.at,
          to: cue.at + length,
          gain: 0.6 * cue.gain,
          seed: seed++,
        });
        break;
    }
  }

  synth.write(file, { gain: 0.9, fadeOut: 0.6 });
};

if (process.argv[1]?.endsWith("score.ts")) {
  const id = process.argv[2];
  if (!id) {
    throw new Error("Usage: score.ts <production-id>");
  }
  writeScore(loadPlan(id), productionPaths(id).score);
}
