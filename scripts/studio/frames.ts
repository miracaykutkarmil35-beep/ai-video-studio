/**
 * Contact sheet of a production at chosen film times, for the director's
 * and the reviewer's eye.
 *
 *   npx tsx scripts/studio/frames.ts <production-id> [--out file.jpg]
 *       [--cols 6] [--scale 0.4] [--safe] [--at 0.5,3,7.25 | --count 24]
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { filmProps, productionPaths } from "./lib/production";
import { openSession, ROOT } from "./lib/render";

const args = process.argv.slice(2);
const id = args[0];
const option = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
if (!id) {
  throw new Error("Usage: frames.ts <production-id> [--at 1,2,3] [--count 24]");
}

const main = async () => {
  const paths = productionPaths(id);
  const props = filmProps(id, { showSafeArea: args.includes("--safe") });
  const { fps, durationSeconds } = props.plan.format;
  const count = Number(option("count", "24"));
  const times = args.includes("--at")
    ? option("at", "").split(",").map(Number)
    : Array.from(
        { length: count },
        (_, i) => ((i + 0.5) / count) * durationSeconds,
      );
  const cols = Number(option("cols", "6"));
  const scale = Number(option("scale", "0.4"));
  const output = path.resolve(ROOT, option("out", paths.sheet));
  const dir = path.join(paths.work, "frames");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  mkdirSync(path.dirname(output), { recursive: true });

  const session = await openSession(props);
  const last = Math.round(durationSeconds * fps) - 1;
  // A few at a time: stills share one browser.
  for (let i = 0; i < times.length; i += 4) {
    await Promise.all(
      times
        .slice(i, i + 4)
        .map((t, k) =>
          session.still(
            Math.min(last, Math.round(t * fps)),
            path.join(dir, `${String(i + k).padStart(3, "0")}.jpg`),
            scale,
          ),
        ),
    );
  }
  await session.close();

  const rows = Math.ceil(times.length / cols);
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-pattern_type",
    "glob",
    "-i",
    path.join(dir, "*.jpg"),
    "-vf",
    `tile=${cols}x${rows}:padding=6:color=0x202020`,
    "-q:v",
    "3",
    output,
  ]);
  console.log(`${path.relative(ROOT, output)} (${times.length} frames)`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
