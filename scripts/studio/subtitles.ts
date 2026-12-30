/**
 * Subtitle file of a production, for upload beside the film: one cue per
 * caption page, with the times measured on the narration.
 *
 *   npx tsx scripts/studio/subtitles.ts <production-id>
 *
 * Writes studio/productions/<id>/altyazi.srt. The film has its captions
 * burnt in; this file is the same text for platforms that take one.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import type { NarrationTiming } from "../../src/studio/plan/schema";
import { loadNarration, productionPaths } from "./lib/production";
import { ROOT } from "./lib/render";

const stamp = (ms: number) => {
  const total = Math.max(0, Math.round(ms));
  const part = (value: number, width = 2) =>
    String(Math.floor(value)).padStart(width, "0");
  return `${part(total / 3_600_000)}:${part((total / 60_000) % 60)}:${part((total / 1000) % 60)},${part(total % 1000, 3)}`;
};

/** SRT text of a narration: cues never overlap and never run backwards. */
export const toSrt = (narration: NarrationTiming): string =>
  narration.pages
    .map((page, i) => {
      const next = narration.pages[i + 1];
      // Hold a cue a little after its last word, but not into the next one.
      const end = Math.min(page.endMs + 180, next ? next.startMs : Infinity);
      return `${i + 1}\n${stamp(page.startMs)} --> ${stamp(Math.max(end, page.startMs + 1))}\n${page.text}\n`;
    })
    .join("\n");

export const subtitlePath = (id: string) =>
  path.join(productionPaths(id).dir, "altyazi.srt");

export const writeSubtitles = (id: string) => {
  const narration = loadNarration(id);
  if (!narration) {
    throw new Error(
      "Narration has not been recorded yet; run narrate.py first.",
    );
  }
  const file = subtitlePath(id);
  writeFileSync(file, toSrt(narration));
  return { file, cues: narration.pages.length };
};

if (process.argv[1]?.endsWith("subtitles.ts")) {
  const id = process.argv[2];
  if (!id) {
    console.error("Usage: subtitles.ts <production-id>");
    process.exit(1);
  }
  const { file, cues } = writeSubtitles(id);
  console.log(`${path.relative(ROOT, file)}: ${cues} altyazı`);
}
