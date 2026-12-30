/**
 * Conforms a film's picture to its narration.
 *
 * The authoring plan (plan.src.json) may give any time as a cue on the
 * measured narration instead of a number:
 *
 *   "@n05"            when line n05 starts
 *   "@n05.end"        when it ends
 *   "@n05:kalkan"     when the word starting with "kalkan" is spoken in it
 *   "@n05.end+0.4"    any of these, shifted by seconds
 *
 * This step replaces every cue with the measured time and writes plan.json,
 * the Master Film Plan every other module reads. The narration is recorded
 * first and is never bent to the picture; the picture follows the voice.
 *
 * Usage: tsx scripts/studio/conform.ts <production-id>
 */
import { existsSync } from "node:fs";
import path from "node:path";
import {
  masterFilmPlanSchema,
  narrationTimingSchema,
  type NarrationTiming,
} from "../../src/studio/plan/schema";
import { productionPaths, readJson, writeJson } from "./lib/production";

const CUE =
  /^@([a-z0-9-]+?)(\.start|\.end)?(?::([^+\-\s]+))?([+-]\d+(?:\.\d+)?)?$/u;

const fold = (text: string) =>
  text.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]/gu, "");

export const sourcePath = (id: string) =>
  path.join(productionPaths(id).dir, "plan.src.json");

const resolveCue = (cue: string, narration: NarrationTiming): number => {
  const match = CUE.exec(cue);
  if (!match) {
    throw new Error(`Not a cue: ${cue}`);
  }
  const [, lineId, edge, word, shift] = match;
  const line = narration.lines.find((l) => l.id === lineId);
  if (!line) {
    throw new Error(`${cue}: the narration has no line "${lineId}"`);
  }
  let ms = edge === ".end" ? line.endMs : line.startMs;
  if (word) {
    const words = narration.pages
      .filter((p) => p.lineId === lineId)
      .flatMap((p) => p.words);
    const found = words.find((w) => fold(w.text).startsWith(fold(word)));
    if (!found) {
      throw new Error(`${cue}: "${word}" is not spoken in line ${lineId}`);
    }
    ms = edge === ".end" ? found.endMs : found.startMs;
  }
  return Math.max(0, Number((ms / 1000 + Number(shift ?? 0)).toFixed(2)));
};

const walk = (
  value: unknown,
  narration: NarrationTiming,
  count: { n: number },
): unknown => {
  if (typeof value === "string" && value.startsWith("@") && CUE.test(value)) {
    count.n += 1;
    return resolveCue(value, narration);
  }
  if (Array.isArray(value)) {
    return value.map((v) => walk(v, narration, count));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, walk(v, narration, count)]),
    );
  }
  return value;
};

/** Every keyframe list must still run forwards once cues are numbers. */
const checkOrder = (value: unknown, trail: string, problems: string[]) => {
  if (Array.isArray(value)) {
    const keys = value.every(
      (v) => Array.isArray(v) && v.length === 2 && typeof v[0] === "number",
    );
    if (keys && value.length > 1) {
      for (let i = 1; i < value.length; i++) {
        if ((value[i] as number[])[0] < (value[i - 1] as number[])[0]) {
          problems.push(
            `${trail}: ${(value[i] as number[])[0]} s, ${(value[i - 1] as number[])[0]} s'den sonra geliyor`,
          );
        }
      }
    }
    const timed = value.every(
      (v) =>
        v &&
        typeof v === "object" &&
        typeof (v as { t?: unknown }).t === "number",
    );
    if (timed) {
      for (let i = 1; i < value.length; i++) {
        if (
          (value[i] as { t: number }).t <= (value[i - 1] as { t: number }).t
        ) {
          problems.push(
            `${trail}: kamera anahtarı ${(value[i] as { t: number }).t} s sırasız`,
          );
        }
      }
    }
    value.forEach((v, i) => checkOrder(v, `${trail}[${i}]`, problems));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      const span = value as { from?: unknown; to?: unknown };
      if (
        k === "to" &&
        typeof span.from === "number" &&
        typeof v === "number" &&
        v <= span.from
      ) {
        problems.push(
          `${trail}: bitiş (${v} s) başlangıçtan (${span.from} s) önce`,
        );
      }
      checkOrder(v, `${trail}.${k}`, problems);
    }
  }
};

export const conform = (id: string) => {
  const paths = productionPaths(id);
  const source = sourcePath(id);
  if (!existsSync(source)) {
    throw new Error(`No authoring plan at ${source}`);
  }
  if (!existsSync(paths.narration)) {
    throw new Error(
      "Narration has not been recorded yet; run narrate.py first.",
    );
  }
  const narration = narrationTimingSchema.parse(readJson(paths.narration));
  const count = { n: 0 };
  const resolved = walk(readJson(source), narration, count);
  const problems: string[] = [];
  checkOrder(resolved, "plan", problems);
  if (problems.length) {
    throw new Error(
      `Seslendirmeye göre yerleştirilen zamanlar sırayı bozuyor:\n  ${problems.join("\n  ")}`,
    );
  }
  const plan = masterFilmPlanSchema.parse(resolved);
  // Written as parsed, so defaults are explicit in the plan others read.
  writeJson(paths.plan, resolved);
  return { plan, cues: count.n };
};

if (process.argv[1]?.endsWith("conform.ts")) {
  const id = process.argv[2];
  if (!id) {
    console.error("Usage: conform.ts <production-id>");
    process.exit(1);
  }
  const { cues } = conform(id);
  console.log(
    `${id}: ${cues} zaman, seslendirmeye göre yerleştirildi -> plan.json`,
  );
}
