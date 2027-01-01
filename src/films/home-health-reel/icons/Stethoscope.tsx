import type React from "react";
import { interpolate } from "remotion";
import { CLAMP } from "../../../engine/easing";
import { Draw, drawProgress, type IconProps, pop } from "./shared";

/** Stethoscope whose chest piece "listens": a ring pulses out on every beat. */
export const Stethoscope: React.FC<IconProps> = ({
  frame,
  fps,
  stroke,
  accent,
}) => {
  const earL = pop(frame, fps, 0);
  const earR = pop(frame, fps, 3);
  const disc = pop(frame, fps, 24);
  const beatLength = fps; // one ring per second
  const since = frame - (28 * fps) / 30;
  const ring = since < 0 ? 0 : (since % beatLength) / beatLength;
  const thump =
    since < 0 ? 0 : Math.exp(-((since % beatLength) / fps) * 9) * 0.28;

  return (
    <g transform="translate(-19 10)" stroke={stroke}>
      <Draw
        d="M84 40 V98 a30 30 0 0 0 60 0 V40"
        p={drawProgress(frame, fps, 0, 18)}
      />
      <circle cx={84} cy={33} r={7 * earL} fill={stroke} stroke="none" />
      <circle cx={144} cy={33} r={7 * earR} fill={stroke} stroke="none" />
      <Draw
        d="M114 128 V160 a32 32 0 0 0 64 0 V142"
        p={drawProgress(frame, fps, 10, 16)}
      />
      <Draw
        d="M178 142 a25 25 0 1 1 0.01 0 Z"
        p={drawProgress(frame, fps, 20, 14)}
      />
      {since >= 0 ? (
        <circle
          cx={178}
          cy={117}
          r={interpolate(ring, [0, 1], [25, 58], CLAMP)}
          fill="none"
          stroke={accent}
          strokeWidth={3.5}
          opacity={interpolate(ring, [0, 0.15, 1], [0, 0.7, 0], CLAMP)}
        />
      ) : null}
      <circle
        cx={178}
        cy={117}
        r={10 * disc * (1 + thump)}
        fill={accent}
        stroke="none"
      />
    </g>
  );
};
