/**
 * Check frames of the M&Y Ucuzluk Pazarı advert as one contact sheet.
 *
 *   npx tsx ads/my-ucuzluk-pazari/kareler.ts <out.jpg> <t1,t2,...> [--safe] [--cols N] [--scale S]
 *
 * Times are film seconds. `--safe` draws the Reels safe area over each frame.
 */
import { bundle } from "@remotion/bundler";
import {
  openBrowser,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const args = process.argv.slice(2);
const flag = (name: string, fallback: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const [output, list] = args;
const times = list.split(",").map(Number);
const cols = Number(flag("--cols", "6"));
const scale = Number(flag("--scale", "0.33"));
const id = flag("--id", "MYUcuzlukPazari");
const privateProps = path.join(ROOT, "ads/my-ucuzluk-pazari/ozel/props.json");
const inputProps = {
  owner: "",
  contact: { name: "", phone: "" },
  ...(existsSync(privateProps)
    ? JSON.parse(readFileSync(privateProps, "utf8"))
    : {}),
  showSafeArea: args.includes("--safe"),
  mute: true,
};
const browserExecutable =
  process.env.BROWSER_EXECUTABLE && existsSync(process.env.BROWSER_EXECUTABLE)
    ? process.env.BROWSER_EXECUTABLE
    : undefined;
const chromiumOptions = { gl: "angle" as const };

const main = async () => {
  const serveUrl =
    process.env.MY_BUNDLE && existsSync(process.env.MY_BUNDLE)
      ? process.env.MY_BUNDLE
      : await bundle({
          entryPoint: path.join(ROOT, "src/index.ts"),
          publicDir: path.join(ROOT, "public"),
          rspack: true,
        });
  console.log(`bundle ${serveUrl}`);
  const browser = await openBrowser("chrome", {
    browserExecutable,
    chromiumOptions,
  });
  const composition = await selectComposition({
    serveUrl,
    id,
    inputProps,
    puppeteerInstance: browser,
    browserExecutable,
    chromiumOptions,
  });
  const dir = mkdtempSync(path.join(tmpdir(), "my-kare-"));
  const files: string[] = [];
  for (const [i, t] of times.entries()) {
    const file = path.join(dir, `${String(i).padStart(3, "0")}.jpg`);
    await renderStill({
      serveUrl,
      composition,
      inputProps,
      frame: Math.min(
        composition.durationInFrames - 1,
        Math.round(t * composition.fps),
      ),
      output: file,
      scale,
      imageFormat: "jpeg",
      jpegQuality: 90,
      puppeteerInstance: browser,
      browserExecutable,
      chromiumOptions,
      overwrite: true,
    });
    files.push(file);
  }
  await browser.close({ silent: true });
  if (files.length === 1) {
    execFileSync("cp", [files[0], output]);
  } else {
    const rows = Math.ceil(files.length / cols);
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-framerate",
      "1",
      "-i",
      path.join(dir, "%03d.jpg"),
      "-vf",
      `tile=${cols}x${rows}:padding=6:color=white`,
      "-frames:v",
      "1",
      "-q:v",
      "3",
      output,
    ]);
  }
  rmSync(dir, { recursive: true, force: true });
  console.log(`${files.length} frames -> ${output}`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
