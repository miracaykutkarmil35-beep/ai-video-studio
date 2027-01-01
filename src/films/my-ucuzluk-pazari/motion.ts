import { Easing } from "remotion";

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

export const outExpo = Easing.bezier(0.16, 1, 0.3, 1);
export const inExpo = Easing.bezier(0.7, 0, 0.84, 0);
export const inOut = Easing.bezier(0.65, 0, 0.35, 1);
export const overshoot = Easing.out(Easing.back(1.7));

/** Eased progress 0..1 of `t` through a move that starts at `from`. */
export const prog = (
  t: number,
  from: number,
  duration: number,
  easing: (x: number) => number = outExpo,
) => easing(clamp01((t - from) / duration));

/** 0 → 1 → 0 across [from, to]: the strength of a blur during a fast move. */
export const bump = (t: number, from: number, to: number) => {
  const p = clamp01((t - from) / (to - from));
  return Math.sin(Math.PI * p);
};
