import type { Human } from "./human";
import type { ArmPose, BodyPose, LegPose, Vec3 } from "./pose";
import type { Side } from "./skeleton";

/**
 * The pose library. Every pose is computed from the character's own
 * measurements, so the same call seats a tall man and a short woman on the
 * same chair with their feet on the floor.
 */

const sign = (side: Side) => (side === "L" ? 1 : -1);

/** Rotate a stage-plane offset (x = left, z = forward) by a heading. */
export const turned = (x: number, z: number, yaw: number): [number, number] => [
  x * Math.cos(yaw) + z * Math.sin(yaw),
  -x * Math.sin(yaw) + z * Math.cos(yaw),
];

export const RELAXED: ArmPose["curl"] = [0.18, 0.22, 0.27, 0.32, 0.36];
export const OPEN: ArmPose["curl"] = [0.05, 0.05, 0.06, 0.08, 0.1];
export const FIST: ArmPose["curl"] = [0.55, 1.2, 1.25, 1.3, 1.3];

/** An arm hanging by the side. */
export const armDown = (human: Human, side: Side, swing = 0): ArmPose => ({
  pos: [sign(side) * 0.055, -human.size.arm * 0.985, 0.02 + swing],
  space: "shoulder",
  pole: [sign(side) * 0.35, -0.1, -1],
  curl: RELAXED,
});

const foot = (
  x: number,
  z: number,
  yaw: number,
  human: Human,
  side: Side,
  spread = 1,
  forward = 0,
): LegPose => {
  const [dx, dz] = turned(sign(side) * human.size.hipHalf * spread, forward, yaw);
  return {
    pos: [x + dx, human.size.ankle, z + dz],
    yaw: yaw + sign(side) * 0.14,
    pitch: 0,
    toes: 0,
  };
};

export type Mark = {
  /** Stage position (x, z) and heading. */
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
};

/** Standing at ease. `weight` shifts the hips over one foot (-1..1). */
export const stand = (human: Human, mark: Mark, weight = 0): BodyPose => {
  const [sx, sz] = turned(weight * 0.035, 0, mark.yaw);
  return {
    hips: {
      pos: [mark.x + sx, human.size.hip - 0.012, mark.z + sz],
      yaw: mark.yaw,
      pitch: 0.02,
      roll: weight * 0.03,
    },
    spine: { yaw: 0, pitch: 0.015, roll: -weight * 0.03 },
    head: { yaw: 0, pitch: 0.02, roll: 0 },
    armL: armDown(human, "L"),
    armR: armDown(human, "R"),
    legL: foot(mark.x, mark.z, mark.yaw, human, "L", 1.15),
    legR: foot(mark.x, mark.z, mark.yaw, human, "R", 1.15),
  };
};

export type Seat = Mark & {
  /** Height of the seat surface above the floor. */
  readonly height: number;
};

/** Sitting on a chair or sofa, hands resting on the thighs. */
export const sit = (human: Human, seat: Seat, lean = 0): BodyPose => {
  const size = human.size;
  // Sitting, the hip joint is a palm's width above the seat.
  const hipY = seat.height + 0.085;
  const thigh = size.upperLeg * 0.97;
  // Shins close to upright; on a low seat the feet move forward.
  const drop = Math.max(hipY - size.ankle, 0.1);
  const shin = Math.sqrt(
    Math.max(size.lowerLeg * size.lowerLeg - Math.min(drop, size.lowerLeg) ** 2, 0),
  );
  const reach = thigh + shin * 0.55 + 0.02;
  const leg = (side: Side): LegPose => {
    const [dx, dz] = turned(sign(side) * size.hipHalf * 1.35, reach, seat.yaw);
    return {
      pos: [seat.x + dx, size.ankle, seat.z + dz],
      yaw: seat.yaw + sign(side) * 0.16,
      pitch: 0,
      toes: 0,
    };
  };
  const hand = (side: Side): ArmPose => ({
    pos: [sign(side) * (size.hipHalf + 0.035), 0.1, thigh * 0.58],
    space: "hips",
    pole: [sign(side) * 0.9, -0.25, -0.6],
    fingers: [-sign(side) * 0.12, -0.1, 1],
    palm: [0, -1, -0.12],
    curl: RELAXED,
  });
  return {
    hips: {
      pos: [seat.x, hipY, seat.z],
      yaw: seat.yaw,
      pitch: -0.1,
      roll: 0,
    },
    spine: { yaw: 0, pitch: 0.12 + lean, roll: 0 },
    head: { yaw: 0, pitch: -0.02, roll: 0 },
    armL: hand("L"),
    armR: hand("R"),
    legL: leg("L"),
    legR: leg("R"),
  };
};

/** Replace one arm of a pose. */
export const withArm = (pose: BodyPose, side: Side, arm: ArmPose): BodyPose =>
  side === "L" ? { ...pose, armL: arm } : { ...pose, armR: arm };

/** Holding a phone in front of the chest, screen towards the face. */
export const phoneArm = (side: Side, lift = 0): ArmPose => ({
  pos: [-sign(side) * 0.1, -0.2 + lift, 0.3],
  space: "shoulder",
  pole: [sign(side) * 0.75, -0.75, -0.35],
  fingers: [-sign(side) * 0.25, 0.85, 0.35],
  palm: [-sign(side) * 0.25, 0.42, -0.86],
  curl: [0.3, 0.42, 0.5, 0.55, 0.6],
});

export const at = (v: Vec3): Vec3 => v;
