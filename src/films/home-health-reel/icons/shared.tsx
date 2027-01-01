import type React from "react";
import { interpolate, spring } from "remotion";
import { EASE, ease } from "../../../engine/easing";

export type IconProps = {
  /** Frames since the icon started animating. */
  readonly frame: number;
  readonly fps: number;
  readonly stroke: string;
  readonly accent: string;
};

export const ICON_STROKE = 7;

/** 0-1 progress of a stroke that starts at `start` and takes `duration`. */
export const drawProgress = (
  frame: number,
  fps: number,
  start: number,
  duration: number,
) =>
  interpolate(
    frame,
    [(start * fps) / 30, ((start + duration) * fps) / 30],
    [0, 1],
    ease(EASE.inOutSoft),
  );

/** Springy 0-1 pop with a little overshoot. */
export const pop = (frame: number, fps: number, start: number) =>
  spring({
    frame: frame - (start * fps) / 30,
    fps,
    config: { damping: 11, stiffness: 180, mass: 0.6 },
  });

/** A path that draws itself on. */
export const Draw: React.FC<
  { readonly d: string; readonly p: number } & React.SVGProps<SVGPathElement>
> = ({ d, p, ...rest }) => (
  <path
    d={d}
    fill="none"
    strokeWidth={ICON_STROKE}
    strokeLinecap="round"
    strokeLinejoin="round"
    pathLength={1}
    strokeDasharray="1 1"
    strokeDashoffset={1 - p}
    visibility={p <= 0.001 ? "hidden" : "visible"}
    {...rest}
  />
);

/** A horizontal liquid surface with a gentle travelling wave. */
export const wavePath = ({
  x0,
  x1,
  level,
  bottom,
  amplitude,
  phase,
}: {
  readonly x0: number;
  readonly x1: number;
  readonly level: number;
  readonly bottom: number;
  readonly amplitude: number;
  readonly phase: number;
}) => {
  const steps = 16;
  let surface = "";
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = level + Math.sin(phase + (i / steps) * Math.PI * 2.4) * amplitude;
    surface += `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)} `;
  }
  return {
    surface: surface.trim(),
    body: `${surface}L${x1} ${bottom} L${x0} ${bottom} Z`,
  };
};
