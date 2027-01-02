import * as THREE from "three";
import {
  lerp,
  lerp3,
  lerpAngle,
  lerpTurn,
  v3,
  type ArmPose,
  type BodyPose,
  type LegPose,
  type Space,
  type Turn,
  type Vec3,
} from "./pose";
import {
  axisAngle,
  FORWARD,
  frameToFrame,
  LEFT,
  Skeleton,
  UP,
  ypr,
  type Side,
} from "./skeleton";

export type FaceUnits = Record<string, Record<string, number[]>>;

/** Everything about a frame that is not the body pose itself. */
export type Performance = {
  /** A point on the stage the character looks at, and how much the head
   * joins in (0 = eyes only, 1 = head fully turned). */
  readonly look?: { readonly at: Vec3; readonly head: number };
  /** Face pose units by name, 0..1. */
  readonly face?: Record<string, number>;
};

const SPINE = [
  ["spine05", 0.14],
  ["spine04", 0.2],
  ["spine03", 0.24],
  ["spine02", 0.24],
  ["spine01", 0.18],
] as const;
const NECK = [
  ["neck01", 0.2],
  ["neck02", 0.2],
  ["neck03", 0.2],
  ["head", 0.4],
] as const;
const FINGERS = [
  ["finger1", 1],
  ["finger2", 2],
  ["finger3", 3],
  ["finger4", 4],
  ["finger5", 5],
] as const;

const turnQ = (turn: Turn) => ypr(turn.yaw, turn.pitch, turn.roll);
const partial = (q: THREE.Quaternion, weight: number) =>
  new THREE.Quaternion().slerp(q, weight);

/**
 * How each piece of a character is drawn. The file marks every piece with
 * its kind; skin and cloth are solid, hair is cut out by its texture, and
 * the thin cards of brows and lashes are blended over the face.
 */
/**
 * Hair cards cut with an alpha test end in a torn, jagged line. The fringe is
 * the same mesh drawn again, blended and without writing depth, so the hair
 * fades out into the skin behind it instead.
 */
const fringe = (mesh: THREE.SkinnedMesh) => {
  const material = (mesh.material as THREE.MeshStandardMaterial).clone();
  material.alphaTest = 0.02;
  material.transparent = true;
  material.depthWrite = false;
  const soft = new THREE.SkinnedMesh(mesh.geometry, material);
  soft.bind(mesh.skeleton, mesh.bindMatrix);
  soft.frustumCulled = false;
  soft.renderOrder = 2;
  soft.position.copy(mesh.position);
  soft.quaternion.copy(mesh.quaternion);
  soft.scale.copy(mesh.scale);
  mesh.parent?.add(soft);
};

const dress = (mesh: THREE.Mesh) => {
  const kind = String(
    mesh.userData.dizi_kind ?? mesh.parent?.userData.dizi_kind ?? "Clothes",
  );
  const material = mesh.material as THREE.MeshStandardMaterial;
  material.transparent = false;
  material.depthWrite = true;
  material.alphaTest = 0;
  material.side = THREE.FrontSide;
  material.metalness = 0;
  switch (kind) {
    case "Skin":
      material.roughness = 0.62;
      break;
    case "Hair":
      // The solid core of the hair; its soft fringe is a second pass (fringe()).
      material.alphaTest = 0.72;
      material.side = THREE.DoubleSide;
      material.roughness = 0.55;
      break;
    case "Eyebrows":
    case "Eyelashes":
      material.transparent = true;
      material.depthWrite = false;
      material.side = THREE.DoubleSide;
      material.roughness = 0.8;
      material.polygonOffset = true;
      material.polygonOffsetFactor = -2;
      mesh.castShadow = false;
      mesh.renderOrder = 2;
      break;
    case "Eyes":
      material.alphaTest = 0.5;
      material.roughness = 0.08;
      mesh.castShadow = false;
      break;
    case "Teeth":
      material.roughness = 0.3;
      mesh.castShadow = false;
      break;
    case "Tongue":
      material.roughness = 0.45;
      mesh.castShadow = false;
      break;
    default:
      material.side = THREE.DoubleSide;
      material.roughness = 0.85;
      // Pale cloth next to a desk lamp clips to white; keep it under the skin.
      material.color.multiplyScalar(0.8);
  }
  material.needsUpdate = true;
};

type HandRest = {
  /** Direction of the fingers and of the palm, in the rest pose. */
  readonly fingers: THREE.Vector3;
  readonly palm: THREE.Vector3;
  /** Across the palm, from the little finger's side to the index finger's. */
  readonly radial: THREE.Vector3;
  /** Centre of the palm in the rest pose. */
  readonly centre: THREE.Vector3;
  /** Curl axis of each finger, thumb first. */
  readonly axes: readonly THREE.Vector3[];
};

export type Measurements = {
  /** Hip joint height when standing straight. */
  readonly hip: number;
  /** Ankle joint height with the sole on the floor. */
  readonly ankle: number;
  /** Hip joint to ankle with the leg straight. */
  readonly leg: number;
  readonly upperLeg: number;
  readonly lowerLeg: number;
  /** Shoulder joint to wrist with the arm straight. */
  readonly arm: number;
  /** Half the distance between the hip joints. */
  readonly hipHalf: number;
  /** Shoulder joint relative to the hip joint, standing. */
  readonly shoulder: THREE.Vector3;
  /** Point between the eyes relative to the hip joint, standing. */
  readonly eyes: THREE.Vector3;
  readonly height: number;
  /** Ankle joint to the tip of the toes, and to the back of the heel. */
  readonly footFront: number;
  readonly footBack: number;
};

export class Human {
  readonly skeleton: Skeleton;
  readonly size: Measurements;
  private readonly hands: Record<Side, HandRest>;
  private chestQ = new THREE.Quaternion();
  private hipsQ = new THREE.Quaternion();
  private headQ = new THREE.Quaternion();

  constructor(
    readonly object: THREE.Object3D,
    private readonly faceUnits: FaceUnits,
  ) {
    const hair: THREE.SkinnedMesh[] = [];
    object.traverse((node) => {
      const mesh = node as THREE.SkinnedMesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        // Bounds are those of the rest pose; a posed figure would be culled.
        mesh.frustumCulled = false;
        dress(mesh);
        if (mesh.isSkinnedMesh && String(mesh.userData.dizi_kind) === "Hair") {
          hair.push(mesh);
        }
      }
    });
    hair.forEach(fringe);
    this.skeleton = new Skeleton(object);
    const s = this.skeleton;
    const hip = s.restPos("root");
    const legL = s.limb["leg.L"];
    const armL = s.limb["arm.L"];
    const eyes = s.restPos("eye.L").add(s.restPos("eye.R")).multiplyScalar(0.5);
    let top = 0;
    let front = 0;
    let back = 0;
    const ankle = s.restPos("foot.L");
    object.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) {
        return;
      }
      const position = mesh.geometry.getAttribute("position");
      for (let i = 0; i < position.count; i++) {
        const y = position.getY(i);
        top = Math.max(top, y);
        if (y < ankle.y * 0.6 && position.getX(i) > 0) {
          front = Math.max(front, position.getZ(i) - ankle.z);
          back = Math.max(back, ankle.z - position.getZ(i));
        }
      }
    });
    this.size = {
      hip: hip.y,
      ankle: ankle.y,
      leg: legL.upperLen + legL.lowerLen,
      upperLeg: legL.upperLen,
      lowerLeg: legL.lowerLen,
      arm: armL.upperLen + armL.lowerLen,
      hipHalf: s.restPos("upperleg01.L").x,
      shoulder: s.restPos("upperarm01.L").sub(hip),
      eyes: eyes.clone().sub(hip),
      height: top,
      footFront: front,
      footBack: back,
    };
    this.hands = { L: this.measureHand("L"), R: this.measureHand("R") };
  }

  private measureHand(side: Side): HandRest {
    const s = this.skeleton;
    const wrist = s.restPos(`wrist.${side}`);
    const index = s.restPos(`finger2-1.${side}`);
    const middle = s.restPos(`finger3-1.${side}`);
    const pinky = s.restPos(`finger5-1.${side}`);
    const fingers = middle.clone().sub(wrist).normalize();
    const palm = index.clone().sub(wrist).cross(pinky.clone().sub(wrist));
    palm.normalize();
    // In the rest pose the palms face down and slightly back.
    if (palm.dot(new THREE.Vector3(0, -1, -0.3)) < 0) {
      palm.negate();
    }
    const centre = wrist.clone().lerp(middle, 0.55).addScaledVector(palm, 0.012);
    const axes = FINGERS.map(([name]) => {
      const base = s.restPos(`${name}-1.${side}`);
      const next = s.restPos(`${name}-2.${side}`);
      const direction = next.sub(base).normalize();
      if (name === "finger1") {
        // The thumb closes across the palm, towards the little finger.
        const across = pinky.clone().sub(base).normalize();
        const towards = palm.clone().multiplyScalar(0.55).addScaledVector(across, 0.8);
        return direction.clone().cross(towards).normalize();
      }
      return direction.clone().cross(palm).normalize();
    });
    const radial = index.clone().sub(pinky);
    radial.addScaledVector(fingers, -radial.dot(fingers)).normalize();
    return { fingers, palm, radial, centre, axes };
  }

  /** Turn a position given in a body space into a stage position. */
  private place(pos: Vec3, space: Space, side: Side): THREE.Vector3 {
    const p = v3(pos);
    switch (space) {
      case "world":
        return p;
      case "hips":
        return p.applyQuaternion(this.hipsQ).add(this.skeleton.rootPos);
      case "shoulder":
        return p
          .applyQuaternion(this.chestQ)
          .add(this.skeleton.position(`upperarm01.${side}`));
      case "head":
        return p.applyQuaternion(this.headQ).add(this.eyesPoint());
    }
  }

  private aim(dir: Vec3, space: Space): THREE.Vector3 {
    const d = v3(dir);
    switch (space) {
      case "world":
        return d;
      case "hips":
        return d.applyQuaternion(this.hipsQ);
      case "shoulder":
        return d.applyQuaternion(this.chestQ);
      case "head":
        return d.applyQuaternion(this.headQ);
    }
  }

  /** The point between the eyes under the current pose. */
  eyesPoint() {
    const s = this.skeleton;
    return s.position("eye.L").add(s.position("eye.R")).multiplyScalar(0.5);
  }

  /** Palm centre and orientation under the current pose, for held props. */
  palm(side: Side) {
    const s = this.skeleton;
    const rest = this.hands[side];
    const delta = s.delta(`wrist.${side}`);
    return {
      pos: s.carried(`wrist.${side}`, rest.centre),
      fingers: rest.fingers.clone().applyQuaternion(delta),
      normal: rest.palm.clone().applyQuaternion(delta),
      radial: rest.radial.clone().applyQuaternion(delta),
    };
  }

  /**
   * Pose the skeleton from a blend of two poses (`t` = 0 is `a`).
   * Hands given in different spaces are brought onto the stage first and
   * blended there, so a hand resting on a desk can hand over to a hand
   * hanging from the shoulder without a jump.
   */
  solve(a: BodyPose, b: BodyPose, t: number, performance: Performance = {}) {
    const s = this.skeleton;
    s.reset();

    // Hips, spine and head are blended as numbers.
    const hips = {
      pos: lerp3(a.hips.pos, b.hips.pos, t),
      ...lerpTurn(a.hips, b.hips, t),
    };
    const spine = lerpTurn(a.spine, b.spine, t);
    let head = lerpTurn(a.head, b.head, t);

    s.rootPos.set(hips.pos[0], hips.pos[1], hips.pos[2]);
    this.hipsQ = turnQ(hips);
    s.setLocal("root", this.hipsQ);
    const spineQ = turnQ(spine);
    for (const [bone, weight] of SPINE) {
      s.setLocal(bone, partial(spineQ, weight));
    }
    this.chestQ = this.hipsQ.clone().multiply(spineQ);

    // Looking at something overrides the keyed head turn.
    const look = performance.look;
    let eyeTurn: Turn = { yaw: 0, pitch: 0, roll: 0 };
    if (look) {
      // Where the head would be with the keyed turn; good enough to aim from.
      const origin = this.skeleton
        .position("head")
        .add(new THREE.Vector3(0, 0.09, 0.06).applyQuaternion(this.chestQ));
      const direction = v3(look.at)
        .sub(origin)
        .normalize()
        .applyQuaternion(this.chestQ.clone().invert());
      const yaw = THREE.MathUtils.clamp(
        Math.atan2(direction.x, direction.z),
        -1.25,
        1.25,
      );
      const pitch = THREE.MathUtils.clamp(
        Math.asin(THREE.MathUtils.clamp(-direction.y, -1, 1)),
        -0.6,
        0.75,
      );
      const share = look.head;
      head = {
        yaw: lerpAngle(head.yaw, yaw, share),
        pitch: lerp(head.pitch, pitch, share),
        roll: head.roll,
      };
      eyeTurn = {
        yaw: THREE.MathUtils.clamp(yaw - head.yaw, -0.6, 0.6),
        pitch: THREE.MathUtils.clamp(pitch - head.pitch, -0.3, 0.22),
        roll: 0,
      };
    }
    const headQ = turnQ(head);
    for (const [bone, weight] of NECK) {
      s.setLocal(bone, partial(headQ, weight));
    }
    this.headQ = this.chestQ.clone().multiply(headQ);
    const lids: Record<string, number> = {};
    if (look) {
      const q = turnQ(eyeTurn);
      s.setLocal("eye.L", q);
      s.setLocal("eye.R", q);
      // The upper lid rides on the eye: it drops with a downward glance.
      if (eyeTurn.pitch > 0) {
        lids.LeftUpperLidClosed = eyeTurn.pitch * 1.3;
        lids.RightUpperLidClosed = eyeTurn.pitch * 1.3;
      }
    }

    this.solveLeg("L", a.legL, b.legL, t);
    this.solveLeg("R", a.legR, b.legR, t);
    this.solveArm("L", a.armL, b.armL, t);
    this.solveArm("R", a.armR, b.armR, t);

    const face = { ...performance.face };
    for (const [unit, weight] of Object.entries(lids)) {
      face[unit] = Math.min(1, Math.max(face[unit] ?? 0, weight));
    }
    {
      for (const [unit, weight] of Object.entries(face)) {
        const bones = this.faceUnits[unit];
        if (!bones || weight === 0) {
          continue;
        }
        for (const [bone, q] of Object.entries(bones)) {
          s.addBasis(
            bone,
            new THREE.Quaternion(q[0], q[1], q[2], q[3]),
            weight,
          );
        }
      }
    }
    s.apply();
  }

  private solveLeg(side: Side, a: LegPose, b: LegPose, t: number) {
    const s = this.skeleton;
    const pos = v3(lerp3(a.pos, b.pos, t));
    const yaw = lerpAngle(a.yaw, b.yaw, t);
    const pitch = lerp(a.pitch, b.pitch, t);
    const toes = lerp(a.toes, b.toes, t);
    const knee = lerpAngle(a.knee ?? a.yaw, b.knee ?? b.yaw, t);
    const pole = FORWARD.clone().applyQuaternion(axisAngle(UP, knee));
    s.reach(`leg.${side}`, pos, pole);
    s.setDelta(
      `foot.${side}`,
      axisAngle(UP, yaw).multiply(axisAngle(LEFT, pitch)),
    );
    if (toes !== 0) {
      const bend = axisAngle(LEFT, -toes);
      for (let toe = 1; toe <= 5; toe++) {
        s.setLocal(`toe${toe}-1.${side}`, bend);
      }
    }
  }

  private solveArm(side: Side, a: ArmPose, b: ArmPose, t: number) {
    const s = this.skeleton;
    const rest = this.hands[side];
    const pos = this.place(a.pos, a.space, side).lerp(
      this.place(b.pos, b.space, side),
      t,
    );
    const pole = v3(a.pole)
      .lerp(v3(b.pole), t)
      .applyQuaternion(this.chestQ);
    const forearm = s.reach(`arm.${side}`, pos, pole);

    const handOf = (arm: ArmPose) => {
      if (!arm.fingers || !arm.palm) {
        return forearm.clone();
      }
      return frameToFrame(
        rest.fingers,
        rest.palm,
        this.aim(arm.fingers, arm.space),
        this.aim(arm.palm, arm.space),
      );
    };
    const hand = handOf(a).slerp(handOf(b), t);
    s.setDelta(`wrist.${side}`, hand);

    FINGERS.forEach(([name], index) => {
      const curl = lerp(a.curl[index], b.curl[index], t);
      if (curl === 0) {
        return;
      }
      const axis = rest.axes[index];
      // The thumb's first joint moves least; the others share the curl.
      const shares = name === "finger1" ? [0.5, 0.8, 0.9] : [1, 1.1, 0.8];
      shares.forEach((share, joint) => {
        s.setLocal(`${name}-${joint + 1}.${side}`, axisAngle(axis, curl * share));
      });
    });
  }
}
