/** Where a production's files live, and how to read them. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  masterFilmPlanSchema,
  narrationTimingSchema,
  type MasterFilmPlan,
  type NarrationTiming,
} from "../../../src/studio/plan/schema";
import { ROOT } from "./render";

export const productionPaths = (id: string) => {
  const dir = path.join(ROOT, "studio/productions", id);
  const work = path.join(ROOT, ".cache/studio", id);
  return {
    dir,
    work,
    plan: path.join(dir, "plan.json"),
    narration: path.join(dir, "narration.json"),
    record: path.join(dir, "record.json"),
    qc: path.join(dir, "qc.json"),
    continuity: path.join(dir, "continuity.json"),
    voice: path.join(work, "narration.wav"),
    score: path.join(work, "score.wav"),
    mix: path.join(work, "mix.wav"),
    silent: path.join(work, "picture.mp4"),
    output: path.join(ROOT, "out/studio", `${id}.mp4`),
    // Review material is small and lives with the records, so the panel can
    // show it wherever it runs. The film itself is too large for the
    // repository and goes to a release.
    cover: path.join(dir, "kapak.jpg"),
    sheet: path.join(dir, "kareler.jpg"),
    joins: path.join(dir, "birlesimler.jpg"),
  };
};

export const readJson = <T>(file: string): T =>
  JSON.parse(readFileSync(file, "utf8")) as T;

export const writeJson = (file: string, value: unknown) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
};

export const loadPlan = (id: string): MasterFilmPlan => {
  const { plan } = productionPaths(id);
  if (!existsSync(plan)) {
    throw new Error(`No Master Film Plan at ${path.relative(ROOT, plan)}`);
  }
  return masterFilmPlanSchema.parse(readJson(plan));
};

export const loadNarration = (id: string): NarrationTiming | null => {
  const { narration } = productionPaths(id);
  return existsSync(narration)
    ? narrationTimingSchema.parse(readJson(narration))
    : null;
};

/** Props the StudioFilm composition is rendered with. */
export const filmProps = (
  id: string,
  overrides: Record<string, unknown> = {},
) => ({
  plan: loadPlan(id),
  narration: loadNarration(id),
  captions: true,
  clean: false,
  cover: false,
  showSafeArea: false,
  ...overrides,
});
