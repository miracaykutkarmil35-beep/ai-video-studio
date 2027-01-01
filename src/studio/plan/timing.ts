import type {
  CaptionPageData,
  MasterFilmPlan,
  NarrationTiming,
} from "./schema";

const VOWELS = new Set("aeıioöuüâîûAEIİOÖUÜ");

/** Spoken weight of a word. Turkish is syllable-timed: vowels carry it. */
export const wordWeight = (word: string) => {
  let syllables = 0;
  let consonants = 0;
  for (const c of word) {
    if (VOWELS.has(c)) {
      syllables++;
    } else if (/\p{L}/u.test(c)) {
      consonants++;
    } else if (/\d/.test(c)) {
      // A digit is read as a word of two to three syllables.
      syllables += 2.6;
    }
  }
  return Math.max(1, syllables + 0.25 * consonants);
};

/** Syllables per second of the house narrator at pace 1. */
export const SPEECH_RATE = 6.4;

/**
 * Caption timing estimated from the text alone. Used to preview a plan
 * before its narration exists and to check that the script fits the film;
 * the real timing comes from the recorded narration.
 */
export const estimateNarration = (plan: MasterFilmPlan): NarrationTiming => {
  const pages: CaptionPageData[] = [];
  const lines: NarrationTiming["lines"] = [];
  let cursor = 0;
  for (const line of plan.narration.lines) {
    const start = Math.max(line.at, cursor);
    let t = start;
    for (const text of line.pages) {
      const words = text.split(/\s+/).filter(Boolean);
      const pageStart = t;
      const timed = words.map((word) => {
        const length = (wordWeight(word) / SPEECH_RATE) * line.pace;
        const item = {
          text: word,
          startMs: Math.round(t * 1000),
          endMs: Math.round((t + length) * 1000),
        };
        t += length;
        return item;
      });
      pages.push({
        lineId: line.id,
        text,
        startMs: Math.round(pageStart * 1000),
        endMs: Math.round(t * 1000),
        words: timed,
      });
      // A breath at commas and page ends.
      t += /[,;:]$/.test(text) ? 0.18 : 0.06;
    }
    lines.push({
      id: line.id,
      startMs: Math.round(start * 1000),
      endMs: Math.round(t * 1000),
      verified: false,
      heard: "",
    });
    cursor = t + 0.25;
  }
  return {
    voice: "estimate",
    durationSeconds: plan.format.durationSeconds,
    lines,
    pages,
  };
};
