import * as THREE from "three";

/**
 * A character's skeleton, posed by rotations written in plain stage axes.
 *
 * MakeHuman's bones each have their own orientation, so "bend the elbow" has
 * a different axis in every bone. The solver hides that: a bone's pose is a
 * rotation `L` relative to its parent's posed frame, written in the axes of
 * the rest pose (x = the character's left, y = up, z = forward). From it
 *
 *     bone.quaternion = restLocal * (restWorld^-1 * L * restWorld)
 *
 * and the cumulative rotation `D` of a bone is `D(parent) * L`. Joint
 * positions follow from the rest offsets, so limbs can be aimed at targets
 * without ever touching three.js matrices.
 */

export type Side = "L" | "R";

const Q = () => new THREE.Quaternion();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const UP = V(0, 1, 0);
export const FORWARD = V(0, 0, 1);
export const LEFT = V(1, 0, 0);

type RestBone = {
  readonly bone: THREE.Bone;
  readonly parent: string | null;
  readonly localQ: THREE.Quaternion;
  readonly worldQ: THREE.Quaternion;
  readonly worldQInv: THREE.Quaternion;
  readonly worldPos: THREE.Vector3;
  /** Offset from the parent joint, in rest stage axes. */
  readonly offset: THREE.Vector3;
};

/** Rotation taking the orthonormal pair (a0, b0) onto (a1, b1). */
export const frameToFrame = (
  a0: THREE.Vector3,
  b0: THREE.Vector3,
  a1: THREE.Vector3,
  b1: THREE.Vector3,
): THREE.Quaternion => {
  const basis = (a: THREE.Vector3, b: THREE.Vector3) => {
    const x = a.clone().normalize();
    const z = x.clone().cross(b).normalize();
    const y = z.clone().cross(x).normalize();
    return new THREE.Matrix4().makeBasis(x, y, z);
  };
  const from = basis(a0, b0);
  const to = basis(a1, b1);
  return Q().setFromRotationMatrix(to.multiply(from.invert()));
};

/** The loader strips dots from node names; the file's own name is kept. */
const boneName = (node: THREE.Object3D): string =>
  (node.userData.name as string | undefined) ?? node.name;

export const axisAngle = (axis: THREE.Vector3, radians: number) =>
  Q().setFromAxisAngle(axis, radians);

/** Yaw (about up), then pitch (about left, + = lean forward), then roll. */
export const ypr = (yaw: number, pitch: number, roll: number) =>
  axisAngle(UP, yaw)
    .multiply(axisAngle(LEFT, pitch))
    .multiply(axisAngle(FORWARD, roll));

export class Skeleton {
  readonly rest = new Map<string, RestBone>();
  private readonly local = new Map<string, THREE.Quaternion>();
  private readonly basis = new Map<string, THREE.Quaternion>();
  private readonly rootRest: THREE.Vector3;
  readonly rootPos = V();
  /** Hinge axes and reference directions measured on the rest pose. */
  readonly limb: Record<
    string,
    {
      upper: string;
      lower: string;
      end: string;
      upperLen: number;
      lowerLen: number;
      /** Rest direction of each segment and the shared bend normal. */
      u0: THREE.Vector3;
      l0: THREE.Vector3;
      n0: THREE.Vector3;
    }
  > = {};

  constructor(readonly root: THREE.Object3D) {
    root.updateWorldMatrix(true, true);
    const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    root.traverse((node) => {
      if (!(node as THREE.Bone).isBone) {
        return;
      }
      const bone = node as THREE.Bone;
      const matrix = new THREE.Matrix4().multiplyMatrices(
        inverseRoot,
        bone.matrixWorld,
      );
      const worldPos = V();
      const worldQ = Q();
      matrix.decompose(worldPos, worldQ, V());
      const parent =
        bone.parent && (bone.parent as THREE.Bone).isBone
          ? boneName(bone.parent)
          : null;
      const parentRest = parent ? this.rest.get(parent) : undefined;
      this.rest.set(boneName(bone), {
        bone,
        parent,
        localQ: bone.quaternion.clone(),
        worldQ,
        worldQInv: worldQ.clone().invert(),
        worldPos,
        offset: parentRest
          ? worldPos.clone().sub(parentRest.worldPos)
          : worldPos.clone(),
      });
    });
    const rootBone = this.rest.get("root");
    if (!rootBone) {
      throw new Error("The character has no root bone");
    }
    this.rootRest = rootBone.worldPos.clone();
    this.rootPos.copy(this.rootRest);

    for (const side of ["L", "R"] as const) {
      this.measureLimb(
        `arm.${side}`,
        `upperarm01.${side}`,
        `lowerarm01.${side}`,
        `wrist.${side}`,
        FORWARD,
      );
      this.measureLimb(
        `leg.${side}`,
        `upperleg01.${side}`,
        `lowerleg01.${side}`,
        `foot.${side}`,
        FORWARD.clone().negate(),
      );
    }
  }

  private measureLimb(
    key: string,
    upper: string,
    lower: string,
    end: string,
    bendTowards: THREE.Vector3,
  ) {
    const a = this.restPos(upper);
    const b = this.restPos(lower);
    const c = this.restPos(end);
    const u0 = b.clone().sub(a);
    const l0 = c.clone().sub(b);
    const upperLen = u0.length();
    const lowerLen = l0.length();
    u0.normalize();
    l0.normalize();
    // The hinge: perpendicular to the limb, such that flexing moves the
    // lower segment towards `bendTowards` (forward for an elbow, backward
    // for a knee).
    const n0 = u0.clone().cross(bendTowards).normalize();
    this.limb[key] = { upper, lower, end, upperLen, lowerLen, u0, l0, n0 };
  }

  has(name: string) {
    return this.rest.has(name);
  }

  restPos(name: string) {
    const bone = this.rest.get(name);
    if (!bone) {
      throw new Error(`Unknown bone ${name}`);
    }
    return bone.worldPos.clone();
  }

  /** Height of the hip joint above the floor in the rest pose. */
  get restRoot() {
    return this.rootRest.clone();
  }

  reset() {
    this.local.clear();
    this.basis.clear();
    this.rootPos.copy(this.rootRest);
  }

  /** Set a bone's rotation relative to its parent's posed frame. */
  setLocal(name: string, rotation: THREE.Quaternion) {
    this.local.set(name, rotation.clone());
  }

  /** Compose another rotation on top of what the bone already has. */
  addLocal(name: string, rotation: THREE.Quaternion) {
    const current = this.local.get(name);
    this.local.set(
      name,
      current ? rotation.clone().multiply(current) : rotation.clone(),
    );
  }

  /** Set a bone's cumulative rotation (relative to the rest pose). */
  setDelta(name: string, delta: THREE.Quaternion) {
    const parent = this.rest.get(name)?.parent;
    const parentDelta = parent ? this.delta(parent) : Q();
    this.local.set(name, parentDelta.invert().multiply(delta));
  }

  /** Cumulative rotation of a bone relative to the rest pose. */
  delta(name: string): THREE.Quaternion {
    const chain: string[] = [];
    let cursor: string | null = name;
    while (cursor) {
      chain.push(cursor);
      cursor = this.rest.get(cursor)?.parent ?? null;
    }
    const out = Q();
    for (let i = chain.length - 1; i >= 0; i--) {
      const l = this.local.get(chain[i]);
      if (l) {
        out.multiply(l);
      }
    }
    return out;
  }

  /** Position of a joint under the current pose. */
  position(name: string): THREE.Vector3 {
    const chain: string[] = [];
    let cursor: string | null = name;
    while (cursor) {
      chain.push(cursor);
      cursor = this.rest.get(cursor)?.parent ?? null;
    }
    const pos = this.rootPos.clone();
    const rotation = Q();
    for (let i = chain.length - 1; i >= 0; i--) {
      const bone = this.rest.get(chain[i])!;
      if (i !== chain.length - 1) {
        pos.add(bone.offset.clone().applyQuaternion(rotation));
      }
      const l = this.local.get(chain[i]);
      if (l) {
        rotation.multiply(l);
      }
    }
    return pos;
  }

  /** A point given in the rest pose, carried along by a bone. */
  carried(name: string, restPoint: THREE.Vector3): THREE.Vector3 {
    const offset = restPoint.clone().sub(this.restPos(name));
    return this.position(name).add(offset.applyQuaternion(this.delta(name)));
  }

  /**
   * Aim a two-segment limb: the end joint goes to `target`, the middle
   * joint (elbow, knee) points along `pole`.
   * Returns the cumulative rotation of the lower segment, which the end
   * bone (hand, foot) inherits.
   */
  reach(key: string, target: THREE.Vector3, pole: THREE.Vector3) {
    const limb = this.limb[key];
    const start = this.position(limb.upper);
    const toTarget = target.clone().sub(start);
    const a = limb.upperLen;
    const b = limb.lowerLen;
    const reachable = (a + b) * 0.999;
    const min = Math.abs(a - b) * 1.05 + 0.01;
    const d = THREE.MathUtils.clamp(toTarget.length(), min, reachable);
    const along = toTarget.clone().normalize();
    // Law of cosines: where the middle joint sits along and off the line.
    const x = (a * a - b * b + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(a * a - x * x, 0));
    const side = pole.clone().addScaledVector(along, -pole.dot(along));
    if (side.lengthSq() < 1e-8) {
      side.copy(limb.n0).cross(along);
    }
    side.normalize();
    const middle = start
      .clone()
      .addScaledVector(along, x)
      .addScaledVector(side, h);
    const end = start.clone().addScaledVector(along, d);
    const u1 = middle.clone().sub(start).normalize();
    const l1 = end.clone().sub(middle).normalize();
    // The lower segment leans away from the pole, so the hinge normal is
    // u x (-side), the same handedness as n0 = u0 x bendTowards.
    const n1 = u1.clone().cross(side.clone().negate()).normalize();
    const upper = frameToFrame(limb.u0, limb.n0, u1, n1);
    const lower = frameToFrame(limb.l0, limb.n0, l1, n1);
    this.setDelta(limb.upper, upper);
    this.setDelta(limb.lower, lower);
    return lower;
  }

  /** Face and finger poses recorded as bone rotations relative to rest. */
  addBasis(name: string, rotation: THREE.Quaternion, weight: number) {
    if (!this.rest.has(name) || weight === 0) {
      return;
    }
    const partial = Q().slerp(rotation, weight);
    const current = this.basis.get(name);
    this.basis.set(name, current ? current.multiply(partial) : partial);
  }

  /** Write the pose onto the three.js bones. */
  apply() {
    for (const [name, rest] of this.rest) {
      const l = this.local.get(name);
      const basis = this.basis.get(name);
      const q = rest.localQ.clone();
      if (l) {
        q.multiply(rest.worldQInv.clone().multiply(l).multiply(rest.worldQ));
      }
      if (basis) {
        q.multiply(basis);
      }
      rest.bone.quaternion.copy(q);
    }
    const rootBone = this.rest.get("root")!.bone;
    rootBone.position.copy(this.rootPos);
  }
}
