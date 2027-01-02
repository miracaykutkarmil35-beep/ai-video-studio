import * as THREE from "three";
import type { ActorKey, Expression, Hand, Point } from "../plan";
import type { Human, Performance } from "./human";
import {
  clamp01,
  hash,
  lerp,
  smooth,
  tuple,
  wobble,
  type ArmPose,
  type BodyPose,
  type Vec3,
} from "./pose";
import { armDown, RELAXED, sit, stand, turned, type Mark, type Seat } from "./poses";
import type { Side } from "./skeleton";

/** Everything a pose needs to know about where things are. */
export type StageContext = {
  readonly seats: Record<string, Seat>;
  readonly marks: Record<string, Mark>;
  /** Turn a point of the plan into a stage position, if it can be found. */
  locate(point: Point): THREE.Vector3 | null;
};

const sign = (side: Side) => (side === "L" ? 1 : -1);

/** Face pose units for each named expression. */
const FACES: Record<Expression, Record<string, number>> = {
  notr: {},
  odakli: { LeftBrowDown: 0.25, RightBrowDown: 0.25, LeftLowerLidUp: 0.2, RightLowerLidUp: 0.2 },
  saskin: {
    LeftInnerBrowUp: 0.8,
    RightInnerBrowUp: 0.8,
    LeftOuterBrowUp: 0.7,
    RightOuterBrowUp: 0.7,
    LeftUpperLidOpen: 0.45,
    RightUpperLidOpen: 0.45,
    JawDrop: 0.07,
  },
  endiseli: {
    LeftInnerBrowUp: 0.9,
    RightInnerBrowUp: 0.9,
    LeftBrowDown: 0.2,
    RightBrowDown: 0.2,
    MouthLeftPullDown: 0.35,
    MouthRightPullDown: 0.35,
    LeftLowerLidUp: 0.3,
    RightLowerLidUp: 0.3,
  },
  gergin: {
    LeftBrowDown: 0.75,
    RightBrowDown: 0.75,
    NoseWrinkler: 0.15,
    LeftLowerLidUp: 0.4,
    RightLowerLidUp: 0.4,
    UpperLipBackward: 0.3,
    lowerLipBackward: 0.3,
  },
  dusunceli: {
    LeftBrowDown: 0.4,
    RightBrowDown: 0.15,
    RightOuterBrowUp: 0.35,
    MouthLeftPullSide: 0.25,
    LipsKiss: 0.12,
  },
  gulumseme: {
    MouthLeftPullUp: 0.55,
    MouthRightPullUp: 0.55,
    LeftCheekUp: 0.45,
    RightCheekUp: 0.45,
    LeftLowerLidUp: 0.25,
    RightLowerLidUp: 0.25,
  },
};

const rotY = (v: Vec3, yaw: number): Vec3 => {
  const [x, z] = turned(v[0], v[2], yaw);
  return [x, v[1], z];
};

const baseMark = (key: ActorKey, ctx: StageContext): Mark => {
  if (key.durus.tur === "otur") {
    const seat = ctx.seats[key.durus.koltuk];
    if (!seat) {
      throw new Error(`Unknown seat ${key.durus.koltuk}`);
    }
    return seat;
  }
  const mark = ctx.marks[key.durus.isaret];
  if (!mark) {
    throw new Error(`Unknown mark ${key.durus.isaret}`);
  }
  return mark;
};

const hand = (
  human: Human,
  side: Side,
  spec: Hand,
  base: BodyPose,
  mark: Mark,
  ctx: StageContext,
  t: number,
  seed: number,
): ArmPose => {
  const s = sign(side);
  const free = side === "L" ? base.armL : base.armR;
  const onStage = (local: Vec3): Vec3 => {
    const [x, y, z] = rotY(local, mark.yaw);
    return [mark.x + x, y, mark.z + z];
  };
  if (spec === "serbest") {
    return free;
  }
  if (spec === "klavye") {
    // Fingers drum at typing speed; the wrists barely move.
    const beat = t * 7.3 + seed * 11 + (side === "L" ? 0 : 1.7);
    const tap = (finger: number) =>
      Math.max(0, Math.sin(beat + finger * 2.1 + Math.sin(beat * 0.37 + finger) * 2)) ** 3;
    const drift = wobble(t * 0.9 + (side === "L" ? 3 : 9), seed) * 0.018;
    return {
      pos: onStage([s * 0.115 + drift, 0.79 + tap(2) * 0.003, 0.325]),
      space: "world",
      pole: [s * 0.8, -0.5, -0.35],
      fingers: rotY([-s * 0.18, -0.2, 1], mark.yaw),
      palm: rotY([0, -1, -0.16], mark.yaw),
      curl: [
        0.22 + tap(0) * 0.12,
        0.34 + tap(1) * 0.3,
        0.38 + tap(2) * 0.3,
        0.42 + tap(3) * 0.28,
        0.44 + tap(4) * 0.25,
      ],
    };
  }
  if (spec === "masa") {
    return {
      pos: onStage([s * 0.27, 0.785, 0.3]),
      space: "world",
      pole: [s * 0.85, -0.45, -0.3],
      fingers: rotY([-s * 0.3, -0.12, 1], mark.yaw),
      palm: rotY([0, -1, -0.1], mark.yaw),
      curl: [0.12, 0.16, 0.2, 0.24, 0.28],
    };
  }
  if (spec === "telefon" || spec === "telefon-yaz") {
    const typing = spec === "telefon-yaz";
    const beat = t * 9 + seed * 5;
    const thumb = typing
      ? 0.25 + 0.3 * Math.max(0, Math.sin(beat + Math.sin(beat * 0.31) * 2.4))
      : 0.12;
    return {
      pos: [-s * 0.13, -0.31, 0.27],
      space: "shoulder",
      pole: [s * 0.5, -0.85, -0.2],
      // The hand comes in from the side: fingers diagonally across the back
      // of the phone, palm turned up towards the face.
      fingers: [-s * 0.8, 0.2, 0.58],
      palm: [-s * 0.05, 0.55, -0.83],
      curl: [thumb, 0.3, 0.32, 0.35, 0.4],
    };
  }
  if (spec === "goster") {
    return {
      pos: [-s * 0.16, -0.16, 0.33],
      space: "shoulder",
      pole: [s * 0.6, -0.75, -0.25],
      fingers: [-s * 0.25, 0.9, 0.3],
      palm: [-s * 0.55, 0.2, -0.8],
      curl: [0.55, 0.85, 1.15, 1.25, 1.3],
    };
  }
  const target = ctx.locate(spec.uzan);
  if (!target) {
    return free;
  }
  // The point is where the fingertips go; the wrist stops a hand short of
  // it, along the line from the shoulder.
  const shoulder = human.skeleton.position(`upperarm01.${side}`);
  const direction = target.clone().sub(shoulder).normalize();
  const flat = new THREE.Vector3(direction.x, direction.y * 0.35, direction.z).normalize();
  const wrist = target.clone().addScaledVector(flat, -0.15);
  const inward = new THREE.Vector3(-s, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), mark.yaw);
  const palm =
    spec.avuc === "yukari"
      ? new THREE.Vector3(0, 1, 0)
      : spec.avuc === "ice"
        ? inward
        : new THREE.Vector3(0, -1, 0);
  wrist.addScaledVector(palm, -0.025);
  return {
    pos: tuple(wrist),
    space: "world",
    pole: [s * 0.8, -0.35, -0.45],
    fingers: tuple(flat),
    palm: tuple(palm),
    curl: [0.3, 0.4, 0.45, 0.5, 0.55],
  };
};

/** The still pose a key describes, at time `t` (typing hands move). */
export const keyPose = (
  human: Human,
  key: ActorKey,
  ctx: StageContext,
  t: number,
  seed: number,
): BodyPose => {
  const mark = baseMark(key, ctx);
  let base: BodyPose;
  if (key.durus.tur === "otur") {
    base = sit(human, mark as Seat, key.durus.egil ?? 0);
  } else {
    base = stand(human, mark, key.durus.agirlik ?? 0.4);
  }
  if (key.govde) {
    base = {
      ...base,
      spine: {
        yaw: base.spine.yaw + key.govde[0],
        pitch: base.spine.pitch + key.govde[1],
        roll: base.spine.roll + key.govde[2],
      },
    };
  }
  return {
    ...base,
    armL: hand(human, "L", key.sol ?? "serbest", base, mark, ctx, t, seed),
    armR: hand(human, "R", key.sag ?? "serbest", base, mark, ctx, t, seed),
  };
};

/** Breathing and the small shifts a living body never stops making. */
const alive = (pose: BodyPose, t: number, seed: number): BodyPose => {
  const breath = Math.sin(t * 1.55 + seed * 6);
  return {
    ...pose,
    hips: {
      ...pose.hips,
      roll: pose.hips.roll + wobble(t * 0.35, seed + 1) * 0.006,
    },
    spine: {
      yaw: pose.spine.yaw + wobble(t * 0.3, seed + 2) * 0.012,
      pitch: pose.spine.pitch - breath * 0.012,
      roll: pose.spine.roll + wobble(t * 0.27, seed + 3) * 0.008,
    },
    head: {
      yaw: pose.head.yaw + wobble(t * 0.5, seed + 4) * 0.015,
      pitch: pose.head.pitch + breath * 0.006 + wobble(t * 0.43, seed + 5) * 0.01,
      roll: pose.head.roll + wobble(t * 0.39, seed + 6) * 0.01,
    },
  };
};

/** Eyelids: a blink every few seconds, never on a fixed beat. */
const blink = (t: number, seed: number) => {
  const period = 3.1;
  const slot = Math.floor(t / period);
  const start = slot * period + hash(slot + seed * 17) * (period - 0.4);
  const x = (t - start) / 0.17;
  if (x < 0 || x > 1) {
    return 0;
  }
  return Math.sin(x * Math.PI) ** 0.6;
};

export type Solved = {
  readonly a: BodyPose;
  readonly b: BodyPose;
  readonly w: number;
  readonly performance: Performance;
};

/**
 * What an actor is doing `t` seconds into a shot: the two key poses being
 * blended, how far along, where the eyes are and what the face shows.
 */
export const perform = (
  human: Human,
  keys: readonly ActorKey[],
  t: number,
  film: number,
  ctx: StageContext,
  seed: number,
): Solved => {
  let next = keys.findIndex((key) => key.t >= t);
  if (next < 0) {
    next = keys.length - 1;
  }
  const to = keys[next];
  const from = keys[Math.max(next - 1, 0)];
  const duration = to.sure ?? 0.6;
  const w = next === 0 ? 1 : smooth(clamp01((t - (to.t - duration)) / duration));

  const a = alive(keyPose(human, from, ctx, film, seed), film, seed);
  const b = alive(keyPose(human, to, ctx, film, seed), film, seed);

  // Eyes lead the body: they are on the new target early in the move.
  const eyes = smooth(clamp01(w * 2.2));
  const lookFrom = from.bak ? ctx.locate(from.bak) : null;
  const lookTo = to.bak ? ctx.locate(to.bak) : null;
  const target = lookFrom && lookTo ? lookFrom.clone().lerp(lookTo, eyes) : (lookTo ?? lookFrom);
  const share = lerp(from.basPayi ?? 0.6, to.basPayi ?? 0.6, eyes);
  // Small darts of the eyes around what they are looking at.
  const dart = Math.floor(film * 1.3 + seed * 3);
  const jitter = new THREE.Vector3(
    (hash(dart) - 0.5) * 0.05,
    (hash(dart + 40) - 0.5) * 0.03,
    0,
  );

  const face: Record<string, number> = {};
  const mix = (expression: Expression | undefined, weight: number) => {
    for (const [unit, value] of Object.entries(FACES[expression ?? "notr"])) {
      face[unit] = (face[unit] ?? 0) + value * weight;
    }
  };
  mix(from.yuz, 1 - w);
  mix(to.yuz, w);
  const lids = blink(film, seed);
  face.LeftUpperLidClosed = Math.max(face.LeftUpperLidClosed ?? 0, lids);
  face.RightUpperLidClosed = Math.max(face.RightUpperLidClosed ?? 0, lids);
  if (lids > 0) {
    face.LeftUpperLidOpen = (face.LeftUpperLidOpen ?? 0) * (1 - lids);
    face.RightUpperLidOpen = (face.RightUpperLidOpen ?? 0) * (1 - lids);
  }

  return {
    a,
    b,
    w,
    performance: {
      look: target ? { at: tuple(target.add(jitter)), head: share } : undefined,
      face,
    },
  };
};

export { armDown, RELAXED };
