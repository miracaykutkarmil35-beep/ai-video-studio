import { Easing } from "remotion";

/**
 * House easing curves. Every animation in the studio picks from this set so
 * that films share one motion language.
 */
export const EASE = {
  /** Fast attack, very long settle. Default for reveals. */
  outExpo: Easing.bezier(0.16, 1, 0.3, 1),
  outQuint: Easing.bezier(0.22, 1, 0.36, 1),
  outCubic: Easing.bezier(0.33, 1, 0.68, 1),
  /** Slow start, hard exit. For elements leaving the frame. */
  inExpo: Easing.bezier(0.7, 0, 0.84, 0),
  inCubic: Easing.bezier(0.32, 0, 0.67, 0),
  /** Cinematic whip: long ease on both ends, very fast middle. */
  inOutCine: Easing.bezier(0.76, 0, 0.24, 1),
  inOutSoft: Easing.bezier(0.65, 0, 0.35, 1),
  /** Emphasized curve for calm, weighty moves. */
  emphasized: Easing.bezier(0.2, 0, 0, 1),
  /** Small overshoot for pops. */
  overshoot: Easing.bezier(0.34, 1.56, 0.64, 1),
  linear: Easing.linear,
} as const;

type EasingFn = (t: number) => number;

/** Clamped interpolate() options with a house easing. */
export const ease = (easing: EasingFn = EASE.outExpo) =>
  ({
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  }) as const;

export const CLAMP = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;
