import type React from "react";
import { useId } from "react";
import { interpolate } from "remotion";
import { CLAMP, EASE, ease } from "../../../engine/easing";
import { Draw, drawProgress, type IconProps, pop, wavePath } from "./shared";

/** IV bag: the liquid sways and slowly drains while drops fall in the chamber. */
export const IvDrip: React.FC<IconProps> = ({ frame, fps, stroke, accent }) => {
  const id = useId();
  const t = frame / fps;
  const fill = interpolate(
    frame,
    [(8 * fps) / 30, (30 * fps) / 30],
    [0, 1],
    ease(EASE.outQuint),
  );
  const level =
    interpolate(fill, [0, 1], [137, 74], CLAMP) +
    interpolate(frame, [fps, 3 * fps], [0, 9], CLAMP);
  const liquid = wavePath({
    x0: 83,
    x1: 157,
    level,
    bottom: 140,
    amplitude: 2.6,
    phase: t * 4.2,
  });

  const cycle = (22 * fps) / 30;
  const since = frame - (26 * fps) / 30;
  const fall = since < 0 ? -1 : (since % cycle) / cycle;

  return (
    <g stroke={stroke}>
      <defs>
        <clipPath id={`${id}-bag`}>
          <rect x={83} y={47} width={74} height={90} rx={12} />
        </clipPath>
      </defs>

      <circle
        cx={120}
        cy={16}
        r={6 * pop(frame, fps, 0)}
        fill="none"
        strokeWidth={5}
      />
      <Draw d="M120 22 V40" p={drawProgress(frame, fps, 1, 6)} />
      <Draw
        d="M94 40 H146 a18 18 0 0 1 18 18 V126 a18 18 0 0 1 -18 18 H94 a18 18 0 0 1 -18 -18 V58 a18 18 0 0 1 18 -18 Z"
        p={drawProgress(frame, fps, 3, 20)}
      />
      <g clipPath={`url(#${id}-bag)`} opacity={fill}>
        <path d={liquid.body} fill={accent} fillOpacity={0.26} stroke="none" />
        <path
          d={liquid.surface}
          fill="none"
          stroke={accent}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
      </g>

      <Draw d="M120 144 V156" p={drawProgress(frame, fps, 16, 5)} />
      <Draw
        d="M115 156 H125 a9 9 0 0 1 9 9 V185 a9 9 0 0 1 -9 9 H115 a9 9 0 0 1 -9 -9 V165 a9 9 0 0 1 9 -9 Z"
        p={drawProgress(frame, fps, 18, 12)}
      />
      <Draw
        d="M120 194 V204 q0 16 16 16 h20 q16 0 16 -16 v-14"
        p={drawProgress(frame, fps, 24, 16)}
      />
      <circle
        cx={172}
        cy={182}
        r={7 * pop(frame, fps, 38)}
        fill={stroke}
        stroke="none"
      />

      {fall >= 0 ? (
        <circle
          cx={120}
          cy={161 + fall * fall * 24}
          r={4.2 * interpolate(fall, [0, 0.12, 0.85, 1], [0, 1, 1, 0.3], CLAMP)}
          fill={accent}
          stroke="none"
        />
      ) : null}
    </g>
  );
};
