/**
 * Final mix for the whole film, in one pass over one timeline.
 *
 * The score ducks under the narrator (side-chain compression keyed by the
 * voice), voice and score are summed, the result is brought to the loudness
 * streaming platforms normalise to and limited below clipping. The mix is
 * made for the full film and laid under the joined picture - never per
 * render segment.
 */
import { ffmpeg, loudness } from "./lib/media";

export const TARGET_LUFS = -14;
export const PEAK_LIMIT_DB = -1.5;

export const mixFilm = (
  score: string,
  narration: string,
  output: string,
  duration: number,
) => {
  const pre = output.replace(/\.wav$/, ".pre.wav");
  ffmpeg([
    "-i",
    score,
    "-i",
    narration,
    "-filter_complex",
    [
      "[1:a]aformat=channel_layouts=stereo,volume=1.9,asplit=2[vo][key]",
      "[0:a]volume=0.8[sc]",
      // Gentle, slow ducking: the score steps back, it does not pump.
      "[sc][key]sidechaincompress=threshold=0.02:ratio=4.5:attack=90:release=650:knee=5[duck]",
      "[duck][vo]amix=inputs=2:normalize=0:duration=first[m]",
    ].join(";"),
    "-map",
    "[m]",
    "-t",
    String(duration),
    "-ar",
    "48000",
    "-c:a",
    "pcm_s24le",
    pre,
  ]);
  const before = loudness(pre);
  const gain = TARGET_LUFS - before.integrated;
  const limit = 10 ** (PEAK_LIMIT_DB / 20);
  ffmpeg([
    "-i",
    pre,
    "-af",
    `volume=${gain.toFixed(2)}dB,alimiter=limit=${limit.toFixed(4)}:level=disabled:attack=5:release=80`,
    "-ar",
    "48000",
    "-c:a",
    "pcm_s24le",
    output,
  ]);
  return { gainDb: Number(gain.toFixed(2)), ...loudness(output) };
};
