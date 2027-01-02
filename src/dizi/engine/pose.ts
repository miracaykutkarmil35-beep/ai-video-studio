import * as THREE from "three";

/**
 * A whole-body pose in stage terms: where the hips are, how the chest and
 * head are turned, where each hand and foot is. Poses are plain data, so two
 * of them can be blended number by number and the result is still a pose;
 * the skeleton is only solved once, on the blend.
 */

export type Vec3 = readonly [number, number, number];

/** What a hand or elbow position is measured from. */
export type Space =
  /** The stage. */
  | "world"
  /** The hip joint, in the hips' own axes. */
  | "hips"
  /** The limb's own shoulder, in the chest's axes. */
  | "shoulder"
  /** The head (between the eyes), in the head's axes. */
  | "head";

export type ArmPose = {
  /** Where the wrist goes. */
  readonly pos: Vec3;
  readonly space: Space;
  /** Which way the elbow points, in chest axes. */
  readonly pole: Vec3;
  /**
   * Hand orientation: the direction the fingers point and the direction
   * the palm faces, in the same space as `pos` ("shoulder" means chest
   * axes). Left out, the hand continues the forearm.
   */
  readonly fingers?: Vec3;
  readonly palm?: Vec3;
  /** Finger curl in radians per joint: thumb, index, middle, ring, pinky. */
  readonly curl: readonly [number, number, number, number, number];
};

export type LegPose = {
  /** Where the ankle goes, on the stage. */
  readonly pos: Vec3;
  /** Heading of the foot (radians about up; 0 = stage forward). */
  readonly yaw: number;
  /** Toes down (+) or up (-). */
  readonly pitch: number;
  /** Bend of the toes against the ground at push-off. */
  readonly toes: number;
  /** Which way the knee points, as a heading; defaults to the foot's. */
  readonly knee?: number;
};

export type Turn = {
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
};

export type BodyPose = {
  readonly hips: { readonly pos: Vec3 } & Turn;
  /** Chest relative to the hips. */
  readonly spine: Turn;
  /** Head relative to the chest. */
  readonly head: Turn;
  readonly armL: ArmPose;
  readonly armR: ArmPose;
  readonly legL: LegPose;
  readonly legR: LegPose;
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

export const v3 = (v: Vec3) => new THREE.Vector3(v[0], v[1], v[2]);
export const tuple = (v: THREE.Vector3): Vec3 => [v.x, v.y, v.z];

/** Shortest way round between two headings. */
export const lerpAngle = (a: number, b: number, t: number) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) {
    d -= Math.PI * 2;
  }
  if (d < -Math.PI) {
    d += Math.PI * 2;
  }
  return a + d * t;
};

export const lerpTurn = (a: Turn, b: Turn, t: number): Turn => ({
  yaw: lerpAngle(a.yaw, b.yaw, t),
  pitch: lerp(a.pitch, b.pitch, t),
  roll: lerp(a.roll, b.roll, t),
});

export const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Deterministic noise in [-1, 1] that varies smoothly with `t`. */
export const wobble = (t: number, seed: number) =>
  (Math.sin(t * 1.0 + seed * 12.9898) +
    Math.sin(t * 2.3 + seed * 78.233) * 0.5 +
    Math.sin(t * 4.1 + seed * 37.719) * 0.25) /
  1.75;

export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
