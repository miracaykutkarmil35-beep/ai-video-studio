import type React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { withAlpha } from "../color";

/**
 * Volumetric light: soft shafts fanning out from a source and slowly
 * shifting against each other, the way sunlight does in haze. Two conic
 * gradients with different shaft counts turn in opposite directions, so the
 * pattern never visibly repeats.
 */
export const LightRays: React.FC<{
  /** Source of the light in px. May lie outside the frame. */
  readonly x: number;
  readonly y: number;
  readonly color: string;
  /** 0..1 */
  readonly intensity: number;
  /** How far the shafts reach, in px. */
  readonly reach?: number;
  /** Direction the fan points at, in degrees (0 = up, 180 = down). */
  readonly angle?: number;
  /** Opening of the fan in degrees. */
  readonly spread?: number;
  readonly seed?: number;
}> = ({
  x,
  y,
  color,
  intensity,
  reach = 1600,
  angle = 180,
  spread = 110,
  seed = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (intensity <= 0.002) {
    return null;
  }
  const t = frame / fps;

  const fan = (shafts: number, drift: number, alpha: number) => {
    const step = spread / shafts;
    const start = angle - spread / 2 + drift;
    const stops: string[] = [`${withAlpha(color, 0)} 0deg`];
    for (let i = 0; i < shafts; i++) {
      // Shafts differ in brightness and width; both breathe slowly.
      const phase = i * 2.399 + seed;
      const strength =
        alpha * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.5 + phase)));
      const width = step * (0.28 + 0.14 * Math.sin(t * 0.31 + phase * 1.7));
      const centre = (i + 0.5) * step;
      stops.push(
        `${withAlpha(color, 0)} ${(centre - width).toFixed(2)}deg`,
        `${withAlpha(color, strength)} ${centre.toFixed(2)}deg`,
        `${withAlpha(color, 0)} ${(centre + width).toFixed(2)}deg`,
      );
    }
    stops.push(`${withAlpha(color, 0)} ${spread.toFixed(2)}deg`);
    return `conic-gradient(from ${start.toFixed(3)}deg at ${x}px ${y}px, ${stops.join(", ")}, ${withAlpha(color, 0)} 360deg)`;
  };

  const falloff = `radial-gradient(circle ${reach}px at ${x}px ${y}px, rgba(0,0,0,1) 0%, rgba(0,0,0,0.55) 35%, rgba(0,0,0,0.15) 70%, rgba(0,0,0,0) 100%)`;

  return (
    <AbsoluteFill
      style={{
        backgroundImage: `${fan(7, Math.sin(t * 0.21 + seed) * 5, 0.5)}, ${fan(11, Math.cos(t * 0.17 + seed) * 7, 0.32)}`,
        maskImage: falloff,
        WebkitMaskImage: falloff,
        mixBlendMode: "screen",
        opacity: intensity,
        pointerEvents: "none",
      }}
    />
  );
};
