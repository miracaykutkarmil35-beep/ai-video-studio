/**
 * Original music and sound effects of an episode.
 *
 * Everything is synthesised here from the plan: the score follows the
 * episode's mood and rises towards its peak, the effects sit on the plan's
 * sound cues. There are no recordings and nothing is downloaded, so nothing
 * needs a licence.
 *
 * Writes .cache/dizi/work/<dizi>/bolum-NN/altses.wav (music + effects,
 * without the narration); scripts/dizi/uret.ts mixes it under the voice.
 *
 * Usage: tsx scripts/dizi/ses.ts <dizi> <bölüm>
 */
import path from "node:path";
import { createSynth } from "../lib/synth.mjs";
import type { ConformedPlan, Mood, SoundCue } from "../../src/dizi/plan";
import { episodePaths, parseEpisodeArgs, readJson } from "./lib";

type Score = {
  /** Seconds per bar. */
  readonly bar: number;
  /** Chords, lowest note first. */
  readonly chords: readonly (readonly string[])[];
  /** The chord the episode hangs on at its peak. */
  readonly peak: readonly string[];
  readonly bell: readonly string[];
};

const SCORES: Record<Mood, Score> = {
  gerilim: {
    bar: 4,
    chords: [
      ["D2", "A2", "D3", "F3"],
      ["A#1", "F2", "A#2", "D3"],
      ["G1", "D2", "G2", "A#2"],
      ["A1", "E2", "A2", "C#3"],
    ],
    peak: ["A1", "E2", "A#2", "C#3"],
    bell: ["D5", "F5", "A4", "E5"],
  },
  huzun: {
    bar: 4.4,
    chords: [
      ["A1", "E2", "A2", "C3"],
      ["F1", "C2", "F2", "A2"],
      ["C2", "G2", "C3", "E3"],
      ["E1", "B1", "E2", "G2"],
    ],
    peak: ["F1", "C2", "F2", "A2"],
    bell: ["E5", "C5", "A4", "B4"],
  },
  sicak: {
    bar: 3.6,
    chords: [
      ["F2", "C3", "F3", "A3"],
      ["D2", "A2", "D3", "F3"],
      ["A#1", "F2", "A#2", "D3"],
      ["C2", "G2", "C3", "E3"],
    ],
    peak: ["C2", "G2", "C3", "E3"],
    bell: ["A4", "C5", "F5", "G5"],
  },
  umut: {
    bar: 3.6,
    chords: [
      ["C2", "G2", "C3", "E3"],
      ["A1", "E2", "A2", "C3"],
      ["F1", "C2", "F2", "A2"],
      ["G1", "D2", "G2", "B2"],
    ],
    peak: ["G1", "D2", "G2", "B2"],
    bell: ["E5", "G5", "C5", "D5"],
  },
};

const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const up = (note: string, semitones: number) => {
  const match = note.match(/^([A-G]#?)(-?\d)$/);
  if (!match) {
    throw new Error(`Bad note name: ${note}`);
  }
  const index = NOTES.indexOf(match[1]) + Number(match[2]) * 12 + semitones;
  return `${NOTES[((index % 12) + 12) % 12]}${Math.floor(index / 12)}`;
};

type Synth = ReturnType<typeof createSynth>;

const music = (synth: Synth, plan: ConformedPlan) => {
  const mood = plan.muzik?.ruh ?? "gerilim";
  const score = SCORES[mood];
  const total = plan.sure;
  const peak = Math.min(total - 1, plan.muzik?.doruk ?? total - 5);
  let bar = 0;
  for (let at = 0; at < peak - 0.2; at += score.bar, bar++) {
    const chord = score.chords[bar % score.chords.length];
    const end = Math.min(peak, at + score.bar);
    // The music grows with the story: a bare pad, then a pulse, then strings.
    const rise = at / peak;
    synth.pad({ from: at, to: end, notes: [...chord], gain: 0.15 + 0.07 * rise, attack: 1.2, release: 2.2 });
    if (rise > 0.22) {
      const step = score.bar / 8;
      for (let i = 0; i < 8 && at + i * step < end - 0.02; i++) {
        synth.pluck({
          at: at + i * step,
          notes: [up(chord[0], 24)],
          gain: (i % 4 === 0 ? 0.07 : 0.035) * (0.6 + rise),
          pan: i % 2 === 0 ? -0.2 : 0.2,
          decay: 0.3,
          wet: 0.35,
        });
      }
    }
    if (bar % 2 === 1 || rise > 0.6) {
      synth.bell({
        at: at + score.bar * 0.5,
        note: score.bell[bar % score.bell.length],
        gain: 0.05 + 0.03 * rise,
        pan: bar % 2 === 0 ? -0.35 : 0.35,
        decay: 1.8,
      });
    }
    if (rise > 0.55) {
      synth.strings({
        from: at,
        to: end,
        notes: [up(chord[0], 12), chord[2]],
        gain: 0.06 + 0.07 * (rise - 0.55),
        attack: 0.6,
        release: 1.2,
        players: 3,
        cutoff: 1500,
        wet: 0.45,
        seed: 100 + bar,
      });
    }
  }
  // The peak: the harmony stops on a chord that asks a question and stays there.
  synth.impact({ at: peak, gain: 0.5, tail: 0.9 });
  synth.pad({ from: peak, to: total - 0.6, notes: [...score.peak], gain: 0.24, attack: 0.15, release: 0.6 });
  synth.strings({
    from: peak,
    to: total - 0.5,
    notes: [up(score.peak[2], 12), up(score.peak[3], 12)],
    gain: 0.1,
    attack: 0.3,
    release: 0.5,
    seed: 999,
  });
};

const effect = (synth: Synth, cue: Omit<SoundCue, "at"> & { at: number }) => {
  const level = cue.seviye ?? 1;
  const at = cue.at;
  switch (cue.ses) {
    case "bildirim":
      synth.notify({ at, gain: 0.16 * level, pan: -0.1 });
      break;
    case "titresim":
      synth.buzz({ at, gain: 0.2 * level });
      break;
    case "klavye":
      synth.keys({ from: at, to: at + (cue.sure ?? 2), gain: 0.12 * level });
      break;
    case "cekmece":
      synth.drawer({ at, gain: 0.3 * level, length: cue.sure ?? 0.7 });
      break;
    case "anahtar":
      synth.jingle({ at, gain: 0.12 * level });
      break;
    case "isik":
      synth.lights({ at, gain: 0.3 * level });
      break;
    case "kalp":
      for (let beat = at; beat < at + (cue.sure ?? 4); beat += 0.78) {
        synth.heartbeat(beat, 0.42 * level);
      }
      break;
    case "vurus":
      synth.impact({ at, gain: 0.55 * level, tail: 0.8 });
      break;
    case "adim":
      synth.steps({ from: at, to: at + (cue.sure ?? 2), gain: 0.2 * level });
      break;
  }
};

export const writeSound = (plan: ConformedPlan, file: string) => {
  const synth = createSynth({ duration: plan.sure });
  synth.room({ from: 0, to: plan.sure, gain: 0.5 });
  music(synth, plan);
  for (const cue of plan.sesler ?? []) {
    effect(synth, cue);
  }
  synth.write(file, { gain: 1, fadeOut: 0.9 });
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const { dizi, bolum } = parseEpisodeArgs(process.argv.slice(2));
  const paths = episodePaths(dizi, bolum);
  const plan = readJson<ConformedPlan>(paths.plan);
  writeSound(plan, path.join(paths.work, "altses.wav"));
}
