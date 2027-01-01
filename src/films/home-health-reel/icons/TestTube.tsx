import type React from "react";
import { useId } from "react";
import { interpolate, random } from "remotion";
import { CLAMP, EASE, ease } from "../../../engine/easing";
import { Draw, drawProgress, type IconProps, wavePath } from "./shared";

const BUBBLES = 7;

/** Test tube: fills up, then bubbles rise through the sample. */
export const TestTube: React.FC<IconProps> = ({
  frame,
  fps,
  stroke,
  accent,
}) => {
  const id = useId();
  const t = frame / fps;
  const fill = interpolate(
    frame,
    [(12 * fps) / 30, (40 * fps) / 30],
    [0, 1],
    ease(EASE.outQuint),
  );
  const level = interpolate(fill, [0, 1], [202, 104], CLAMP);
  const liquid = wavePath({
    x0: 98,
    x1: 142,
    level,
    bottom: 204,
    amplitude: 2.4 + (1 - fill) * 5,
    phase: t * 5,
  });

  return (
    <g stroke={stroke} transform="rotate(17 120 120)">
      <defs>
        <clipPath id={`${id}-tube`}>
          <path d="M100 36 V176 a20 20 0 0 0 40 0 V36 Z" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${id}-tube)`}>
        <path d={liquid.body} fill={accent} fillOpacity={0.28} stroke="none" />
        <path
          d={liquid.surface}
          fill="none"
          stroke={accent}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        {new Array(BUBBLES).fill(0).map((_, i) => {
          const speed = 0.55 + random(`tube-speed-${i}`) * 0.5;
          const phase = random(`tube-phase-${i}`);
          const life = (t * speed + phase) % 1;
          const x =
            106 + random(`tube-x-${i}`) * 28 + Math.sin(t * 3 + i * 1.7) * 2.2;
          const y = 196 - life * (196 - level);
          const r = 2.2 + random(`tube-r-${i}`) * 3.4;
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={r}
              fill="none"
              stroke={accent}
              strokeWidth={2.4}
              opacity={
                fill *
                interpolate(life, [0, 0.12, 0.86, 1], [0, 0.95, 0.95, 0], CLAMP)
              }
            />
          );
        })}
      </g>

      <Draw d="M86 34 H154" p={drawProgress(frame, fps, 0, 8)} />
      <Draw
        d="M96 34 V176 a24 24 0 0 0 48 0 V34"
        p={drawProgress(frame, fps, 4, 20)}
      />
      {[66, 90, 114].map((y, i) => (
        <Draw
          key={y}
          d={`M144 ${y} h${i === 1 ? -9 : -14}`}
          p={drawProgress(frame, fps, 20 + i * 3, 6)}
          strokeWidth={4.5}
          opacity={0.55}
        />
      ))}
    </g>
  );
};
