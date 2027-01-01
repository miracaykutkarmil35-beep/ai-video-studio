import type React from "react";
import { Draw, drawProgress, type IconProps, pop } from "./shared";

const sparkle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r} Z`;

/** Adhesive bandage: wraps on from the middle, then small healing sparkles. */
export const Bandage: React.FC<IconProps> = ({
  frame,
  fps,
  stroke,
  accent,
}) => {
  const t = frame / fps;
  const dots: Array<[number, number]> = [
    [108, 108],
    [132, 108],
    [108, 132],
    [132, 132],
  ];
  const twinkle = (start: number, speed: number, phase: number) =>
    pop(frame, fps, start) * (0.78 + 0.22 * Math.sin(t * speed + phase));

  return (
    <g stroke={stroke}>
      <g transform="rotate(-38 120 120)">
        {/* Two halves grow from the centre outwards. */}
        <Draw
          d="M120 84 H174 a36 36 0 0 1 0 72 H120"
          p={drawProgress(frame, fps, 0, 20)}
        />
        <Draw
          d="M120 84 H66 a36 36 0 0 0 0 72 H120"
          p={drawProgress(frame, fps, 0, 20)}
        />
        <Draw d="M92 84 V156" p={drawProgress(frame, fps, 12, 9)} />
        <Draw d="M148 156 V84" p={drawProgress(frame, fps, 12, 9)} />
        {dots.map(([cx, cy], i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={5 * pop(frame, fps, 20 + i * 2.5)}
            fill={accent}
            stroke="none"
          />
        ))}
        <circle
          cx={60}
          cy={120}
          r={3.6 * pop(frame, fps, 24)}
          fill={stroke}
          stroke="none"
          opacity={0.6}
        />
        <circle
          cx={180}
          cy={120}
          r={3.6 * pop(frame, fps, 26)}
          fill={stroke}
          stroke="none"
          opacity={0.6}
        />
      </g>
      <path
        d={sparkle(196, 52, 17 * twinkle(30, 5.2, 0))}
        fill={accent}
        stroke="none"
      />
      <path
        d={sparkle(44, 190, 12 * twinkle(35, 4.4, 1.9))}
        fill={accent}
        stroke="none"
      />
      <path
        d={sparkle(212, 96, 7 * twinkle(39, 6.1, 3.3))}
        fill={accent}
        stroke="none"
        opacity={0.8}
      />
    </g>
  );
};
