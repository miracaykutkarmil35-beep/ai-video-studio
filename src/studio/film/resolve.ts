import type { MasterFilmPlan } from "../plan/schema";
import { sampleCamera, type CameraState } from "../world/camera";
import { dot, fromLatLon, type Vec3 } from "../world/math";
import { sampleTrack } from "../world/tracks";
import type { WorldState } from "../world/WorldStage";

export type ResolvedWorld = WorldState & {
  /** Height of the Sun above the camera's horizon, degrees. */
  readonly sunElevation: number;
  /** 0 at night, 1 in full daylight, at the camera. */
  readonly daylight: number;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * The state of the world at film time `t`.
 *
 * This is the Global Timeline: a pure function of the plan and one clock.
 * There is no per-scene or per-segment state anywhere - rendering frame 450
 * on its own gives exactly the picture it has in the middle of a full
 * render, which is what makes the film safe to render in pieces.
 */
export const resolveWorld = (
  plan: MasterFilmPlan,
  t: number,
): ResolvedWorld => {
  const { tracks, camera: cameraPlan } = plan.world;
  const camera: CameraState = sampleCamera(cameraPlan.takes, t, 0);
  const sun = fromLatLon(
    sampleTrack(tracks.sunLat, t),
    sampleTrack(tracks.sunLon, t),
  );
  const warmth = sampleTrack(tracks.warmth, t);
  const tint: Vec3 = [1 + 0.07 * warmth, 1, 1 - 0.09 * warmth];
  const sunElevation =
    (Math.asin(Math.min(1, Math.max(-1, dot(sun, camera.zenith)))) * 180) /
    Math.PI;
  return {
    camera,
    sun,
    spin: 0,
    cloudDrift: t * 0.00035,
    rings: {
      inner: sampleTrack(tracks.ringInner, t),
      outer: sampleTrack(tracks.ringOuter, t),
      opacity: clamp01(sampleTrack(tracks.ringOpacity, t)),
    },
    exposure: sampleTrack(tracks.exposure, t),
    nightLights: sampleTrack(tracks.nightLights, t),
    clouds: sampleTrack(tracks.clouds, t),
    stars: sampleTrack(tracks.stars, t),
    scaleHeight: sampleTrack(tracks.scaleHeight, t),
    air: clamp01(sampleTrack(tracks.air, t)),
    skin: clamp01(sampleTrack(tracks.skin, t)),
    moon: {
      position: fromLatLon(
        sampleTrack(tracks.moonLat, t),
        sampleTrack(tracks.moonLon, t),
        sampleTrack(tracks.moonDistance, t),
      ),
      radius: Math.max(0, sampleTrack(tracks.moonRadius, t)),
    },
    grade: {
      tint,
      contrast: sampleTrack(tracks.contrast, t),
      saturation: sampleTrack(tracks.saturation, t),
    },
    aurora: {
      amount: Math.max(0, sampleTrack(tracks.aurora, t)),
      spread: clamp01(sampleTrack(tracks.auroraSpread, t)),
    },
    time: t,
    sunElevation,
    daylight: clamp01((sunElevation + 6) / 12),
  };
};
