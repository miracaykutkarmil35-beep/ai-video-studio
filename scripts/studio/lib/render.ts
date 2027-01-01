/**
 * Programmatic access to the Remotion renderer for the studio pipeline:
 * bundle the project once, then render stills, frame ranges and covers from
 * that one bundle.
 */
import { bundle } from "@remotion/bundler";
import {
  openBrowser,
  renderMedia,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import { existsSync } from "node:fs";
import { cpus } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

/**
 * Sandboxed containers cannot download Remotion's browser; they point
 * BROWSER_EXECUTABLE at a local Chrome Headless Shell instead.
 */
const browserExecutable =
  process.env.BROWSER_EXECUTABLE && existsSync(process.env.BROWSER_EXECUTABLE)
    ? process.env.BROWSER_EXECUTABLE
    : undefined;

const chromiumOptions = { gl: "angle" as const };

export type Session = Awaited<ReturnType<typeof openSession>>;

/**
 * `bundled` reuses the bundle of an earlier session: a second session is then
 * only a second browser. The picture is drawn by one GPU process per browser,
 * so rendering the segments of a film in separate browsers at the same time
 * is what makes use of more than one core.
 */
export const openSession = async (
  inputProps: Record<string, unknown>,
  bundled?: string,
) => {
  const started = Date.now();
  const serveUrl =
    bundled ??
    (await bundle({
      entryPoint: path.join(ROOT, "src/index.ts"),
      publicDir: path.join(ROOT, "public"),
      rspack: true,
    }));
  const browser = await openBrowser("chrome", {
    browserExecutable,
    chromiumOptions,
  });
  const composition = await selectComposition({
    serveUrl,
    id: "StudioFilm",
    inputProps,
    puppeteerInstance: browser,
    browserExecutable,
    chromiumOptions,
  });
  const bundleSeconds = (Date.now() - started) / 1000;

  return {
    composition,
    serveUrl,
    bundleSeconds,
    /** Renders one frame to a PNG or JPEG file. */
    still: (frame: number, output: string, scale = 1, props = inputProps) =>
      renderStill({
        serveUrl,
        // The composition carries the props it was selected with; a still
        // with other props (the cover) needs them replaced there as well.
        composition:
          props === inputProps ? composition : { ...composition, props },
        inputProps: props,
        frame,
        output,
        scale,
        ...(output.endsWith(".png")
          ? { imageFormat: "png" as const }
          : { imageFormat: "jpeg" as const, jpegQuality: 90 }),
        puppeteerInstance: browser,
        browserExecutable,
        chromiumOptions,
        overwrite: true,
      }),
    /**
     * Renders a frame range of the one master composition to H.264, without
     * audio. Every segment of a film is produced by this same call with the
     * same settings; only the range differs.
     */
    segment: async (
      range: readonly [number, number],
      output: string,
      options: {
        crf: number;
        scale?: number;
        /** Browser tabs drawing frames at once. */
        tabs?: number;
        onProgress?: (p: number) => void;
      },
    ) => {
      const began = Date.now();
      await renderMedia({
        serveUrl,
        composition,
        inputProps,
        codec: "h264",
        outputLocation: output,
        frameRange: [range[0], range[1]],
        muted: true,
        crf: options.crf,
        // Grain and star fields are expensive to encode. The ceiling keeps a
        // 60 s film well under GitHub's 100 MB file limit and near the
        // bitrate Instagram keeps after its own transcode.
        encodingMaxRate: "8M",
        encodingBufferSize: "16M",
        scale: options.scale ?? 1,
        pixelFormat: "yuv420p",
        colorSpace: "bt709",
        x264Preset: "slow",
        imageFormat: "jpeg",
        jpegQuality: 96,
        concurrency: options.tabs ?? Math.max(1, Math.min(4, cpus().length)),
        // Each part has its own video decoder, and by default each one may
        // cache frames up to half of the machine's memory. A film cut from
        // thirty clips then runs four of them out of memory together.
        offthreadVideoCacheSizeInBytes: 768 * 1024 * 1024,
        puppeteerInstance: browser,
        browserExecutable,
        chromiumOptions,
        overwrite: true,
        logLevel: "error",
        onProgress: ({ progress }) => options.onProgress?.(progress),
      });
      return (Date.now() - began) / 1000;
    },
    close: () => browser.close({ silent: true }),
  };
};
