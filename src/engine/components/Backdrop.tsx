import type React from "react";
import {
  AbsoluteFill,
  interpolate,
  interpolateColors,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { softGlow } from "../color";
import { CLAMP } from "../easing";

export type BackdropKeyframe = {
  readonly frame: number;
  /** 0 = pure base color, 1 = full aurora. */
  readonly intensity: number;
  readonly colors: readonly [string, string, string];
};

/**
 * Animated gradient backdrop: three large light sources drift on slow,
 * unrelated orbits. Colors and intensity are keyframed over the film, so the
 * backdrop carries the color story across scene cuts.
 */
export const Backdrop: React.FC<{
  readonly base: string;
  readonly keyframes: readonly BackdropKeyframe[];
}> = ({ base, keyframes }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const frames = keyframes.map((k) => k.frame);
  const intensity = interpolate(
    frame,
    frames,
    keyframes.map((k) => k.intensity),
    CLAMP,
  );
  const color = (i: 0 | 1 | 2) =>
    interpolateColors(
      frame,
      frames,
      keyframes.map((k) => k.colors[i]),
    );

  const t = frame / fps;
  const a = softGlow(
    color(0),
    0.42 * intensity,
    width * (0.5 + 0.2 * Math.sin(t * 0.42 + 0.4)),
    height * (0.36 + 0.05 * Math.cos(t * 0.31)),
    width * 0.95,
  );
  const b = softGlow(
    color(1),
    0.3 * intensity,
    width * (0.14 + 0.16 * Math.cos(t * 0.27 + 1.3)),
    height * (0.74 + 0.07 * Math.sin(t * 0.36 + 0.7)),
    width * 0.9,
  );
  const c = softGlow(
    color(2),
    0.24 * intensity,
    width * (0.9 + 0.12 * Math.sin(t * 0.33 + 2.1)),
    height * (0.6 + 0.1 * Math.cos(t * 0.23 + 0.2)),
    width * 0.85,
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: base,
        backgroundImage: intensity > 0.002 ? `${a}, ${b}, ${c}` : undefined,
      }}
    />
  );
};
