#!/usr/bin/env node
/**
 * Quality control: renders stills spread over a composition, with the Reels
 * safe-area overlay switched on, and tiles them into one contact sheet.
 *
 *   node scripts/qc-frames.mjs [CompositionId] [--props=brands/x.json] [--count=24]
 *
 * Output: out/qc/<CompositionId>/*.png and out/qc/<CompositionId>.png
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const composition = args.find((a) => !a.startsWith("--")) ?? "GeropitalReel";
const option = (name, fallback) =>
  args
    .find((a) => a.startsWith(`--${name}=`))
    ?.split("=")
    .slice(1)
    .join("=") ?? fallback;
const propsFile = option("props", null);
const count = Number(option("count", "24"));
const columns = Number(option("columns", "6"));

const props = {
  ...(propsFile ? JSON.parse(readFileSync(propsFile, "utf8")) : {}),
  showSafeArea: true,
};

// `remotion compositions` prints: "<id>  <fps>  <width>x<height>  <frames> (…)".
const listing = execFileSync(
  "npx",
  ["remotion", "compositions", `--props=${JSON.stringify(props)}`],
  { encoding: "utf8" },
);
const row = listing
  .split("\n")
  .map((line) => line.trim().split(/\s+/))
  .find((cells) => cells[0] === composition);
if (!row) {
  throw new Error(`Composition "${composition}" not found.`);
}
const total = Number(row[3]);

const frames = Array.from({ length: count }, (_, i) =>
  Math.min(total - 1, Math.round(((i + 0.5) / count) * total)),
);
const dir = join("out", "qc", composition);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

execFileSync(
  "npx",
  [
    "remotion",
    "render",
    composition,
    dir,
    `--frames=${frames.join(",")}`,
    "--image-format=png",
    "--scale=0.4",
    `--props=${JSON.stringify(props)}`,
  ],
  { stdio: "inherit" },
);

const rows = Math.ceil(readdirSync(dir).length / columns);
const sheet = join("out", "qc", `${composition}.png`);
execFileSync(
  "ffmpeg",
  [
    "-y",
    "-loglevel",
    "error",
    "-pattern_type",
    "glob",
    "-i",
    `${dir}/*.png`,
    "-vf",
    `tile=${columns}x${rows}:padding=6:color=0x333333`,
    "-frames:v",
    "1",
    sheet,
  ],
  { stdio: "inherit" },
);
console.log(`Contact sheet: ${sheet}`);
