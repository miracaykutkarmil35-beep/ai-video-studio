import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, ease } from "../../engine/easing";
import { DEPTH_LAYERS, DEPTH_LAYERS_DIR } from "./depthLayers.generated";

type EasingFn = (t: number) => number;

/**
 * Scene clock. `t` is absolute film time in seconds, whatever sequence the
 * scene is mounted in; `at()` converts a film time to the scene-local frame
 * the engine's reveal components expect.
 */
export const useClock = (startsAt: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return {
    t: frame / fps + startsAt,
    at: (seconds: number) => (seconds - startsAt) * fps,
    fps,
  };
};

/** 0..1 progress of `t` between two film times. */
export const span = (
  t: number,
  from: number,
  to: number,
  easing: EasingFn = EASE.outExpo,
) => interpolate(t, [from, to], [0, 1], ease(easing));

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

export const LAYERS_DIR = DEPTH_LAYERS_DIR;
export const STILLS = DEPTH_LAYERS;

/** Display type: tight tracking, like a film title card. */
export const DISPLAY_TRACKING = "-0.04em";
export const LABEL_TRACKING = "0.2em";
