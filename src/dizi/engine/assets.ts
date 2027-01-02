import { staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { FaceUnits } from "./human";

const characters = new Map<string, Promise<THREE.Object3D>>();
let motions: Promise<{ faceUnits: FaceUnits }> | null = null;

/**
 * A fresh copy of a character. The file is read once per page; every actor
 * gets its own skeleton so two of the same character can stand in one shot.
 */
export const loadCharacter = async (id: string): Promise<THREE.Object3D> => {
  let pending = characters.get(id);
  if (!pending) {
    pending = new GLTFLoader()
      .loadAsync(staticFile(`dizi/characters/${id}.glb`))
      .then((gltf) => gltf.scene);
    characters.set(id, pending);
  }
  return cloneSkinned(await pending);
};

export const loadMotions = () => {
  if (!motions) {
    motions = fetch(staticFile("dizi/motions/motions.json")).then(
      (response) => response.json() as Promise<{ faceUnits: FaceUnits }>,
    );
  }
  return motions;
};
