import type * as THREE from "three";
import type { Mark, Seat } from "../poses";

/**
 * A location. Sets are built once per render and driven by a small state
 * object (a drawer's opening, a light switching on), so the story can
 * change the room without the set knowing about the story.
 */
export type StageSet = {
  readonly group: THREE.Group;
  /** Named places characters stand. */
  readonly marks: Record<string, Mark>;
  /** Named seats. */
  readonly seats: Record<string, Seat>;
  /**
   * Named points (things to look at, reach for or frame) and the places
   * loose props rest, for a given state: a drawer's handle moves with the
   * drawer, and so does what lies inside it.
   */
  locate(state: Record<string, number>): {
    readonly anchors: Record<string, THREE.Vector3>;
    readonly rests: Record<string, { pos: THREE.Vector3; quat: THREE.Quaternion }>;
  };
  /** State values the set understands, with their defaults. */
  readonly defaults: Record<string, number>;
  /** Apply a state (every value 0..1 unless the set says otherwise). */
  update(state: Record<string, number>, t: number): void;
};
