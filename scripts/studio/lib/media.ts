/** Thin wrappers around ffmpeg / ffprobe for the studio pipeline. */
import { execFileSync, spawnSync } from "node:child_process";

export const ffmpeg = (args: readonly string[]) =>
  execFileSync(
    "ffmpeg",
    ["-y", "-hide_banner", "-loglevel", "error", ...args],
    {
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 1 << 28,
    },
  );

/** Runs ffmpeg for its log output (filters that report on stderr). */
export const ffmpegReport = (args: readonly string[]) => {
  const result = spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args], {
    encoding: "utf8",
    maxBuffer: 1 << 28,
  });
  return `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
};

export const probe = (file: string) =>
  JSON.parse(
    execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_streams",
        "-show_format",
        "-count_frames",
        "-of",
        "json",
        file,
      ],
      { encoding: "utf8", maxBuffer: 1 << 26 },
    ),
  ) as {
    streams: Record<string, string | number | undefined>[];
    format: Record<string, string | undefined>;
  };

/** Integrated loudness (LUFS) and true peak (dBTP) of an audio or video file. */
export const loudness = (file: string) => {
  const report = ffmpegReport([
    "-i",
    file,
    "-map",
    "0:a:0",
    "-af",
    "ebur128=peak=true",
    "-f",
    "null",
    "-",
  ]);
  const summary = report.slice(report.lastIndexOf("Summary:"));
  const integrated = Number(summary.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
  const range = Number(summary.match(/LRA:\s+(-?[\d.]+) LU/)?.[1]);
  const peak = Number(summary.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]);
  return { integrated, range, truePeak: peak };
};

/** Mono PCM samples of a file's audio at the given rate. */
export const samples = (file: string, rate: number): Float32Array => {
  const raw = ffmpeg([
    "-i",
    file,
    "-map",
    "0:a:0",
    "-ac",
    "1",
    "-ar",
    String(rate),
    "-f",
    "f32le",
    "-",
  ]);
  return new Float32Array(
    raw.buffer,
    raw.byteOffset,
    Math.floor(raw.byteLength / 4),
  );
};
