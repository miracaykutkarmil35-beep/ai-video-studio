import { noise2D } from "@remotion/noise";
import type React from "react";
import { useMemo } from "react";
import {
  AbsoluteFill,
  interpolate,
  random,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { withAlpha } from "../color";
import { CLAMP } from "../easing";

export type DustKeyframe = {
  readonly frame: number;
  readonly intensity: number;
};

type Mote = {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
  readonly size: number;
  readonly speed: number;
  readonly phase: number;
};

/**
 * Procedural particle field: dust motes floating in light. Fully
 * deterministic - positions derive from seeded randomness and simplex noise
 * of the frame number, so every render is identical.
 *
 * Motes are plain elements with a radial falloff rather than canvas draws, so
 * the field can live next to (or inside) an HTML-in-canvas layer.
 */
export const Dust: React.FC<{
  readonly count?: number;
  readonly color: string;
  readonly keyframes: readonly DustKeyframe[];
  readonly seed?: string;
}> = ({ count = 90, color, keyframes, seed = "dust" }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const motes = useMemo<Mote[]>(
    () =>
      new Array(count).fill(0).map((_, i) => {
        const depth = random(`${seed}-d-${i}`);
        return {
          x: random(`${seed}-x-${i}`),
          y: random(`${seed}-y-${i}`),
          depth,
          size: 3 + depth * depth * 22,
          speed: 0.012 + depth * 0.03,
          phase: random(`${seed}-p-${i}`) * Math.PI * 2,
        };
      }),
    [count, seed],
  );

  const intensity = interpolate(
    frame,
    keyframes.map((k) => k.frame),
    keyframes.map((k) => k.intensity),
    CLAMP,
  );

  if (intensity <= 0.002) {
    return null;
  }

  const t = frame / fps;
  const margin = 60;
  const core = withAlpha(color, 1);
  const mid = withAlpha(color, 0.4);
  const edge = withAlpha(color, 0);
  const sprite = `radial-gradient(circle closest-side, ${core} 0%, ${mid} 42%, ${edge} 100%)`;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {motes.map((m, i) => {
        const wanderX = noise2D(`${seed}-nx`, i * 7.31, t * 0.22) * 70;
        const wanderY = noise2D(`${seed}-ny`, i * 3.17, t * 0.18) * 50;
        const rise = (m.y - t * m.speed) % 1;
        const x =
          m.x * (width + margin * 2) - margin + wanderX * (0.4 + m.depth);
        const y =
          (rise < 0 ? rise + 1 : rise) * (height + margin * 2) -
          margin +
          wanderY * (0.4 + m.depth);
        const twinkle =
          0.55 + 0.45 * Math.sin(t * (0.9 + m.depth * 1.6) + m.phase);
        // Near motes are large, soft and faint (out of focus); far ones are
        // small and crisp.
        const alpha = intensity * twinkle * (0.5 - m.depth * 0.32);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: m.size,
              height: m.size,
              translate: `${(x - m.size / 2).toFixed(2)}px ${(y - m.size / 2).toFixed(2)}px`,
              backgroundImage: sprite,
              opacity: alpha,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
