import type React from "react";
import { useCallback } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { FontGate } from "../../engine/fonts";
import { loadCharacter, loadMotions } from "../engine/assets";
import { Human } from "../engine/human";
import { sit } from "../engine/poses";
import { buildOfis } from "../engine/sets/ofis";
import { reflections, Stage3D, type Build } from "../engine/Stage3D";

const VIEWS: Record<string, { pos: [number, number, number]; at: [number, number, number]; fov: number }> = {
  genis: { pos: [-2.6, 1.55, 3.6], at: [0, 1.0, 0], fov: 38 },
  yuz: { pos: [-0.55, 1.28, 1.75], at: [0, 1.2, 0], fov: 22 },
  omuz: { pos: [0.45, 1.5, -1.0], at: [-0.2, 0.9, 0.8], fov: 40 },
  koridor: { pos: [0.9, 1.55, -1.6], at: [-0.8, 1.2, 5], fov: 34 },
  ust: { pos: [0.2, 2.6, -2.8], at: [0, 0.6, 1.2], fov: 50 },
};

/** Development sheet: the office set with the lead at his desk. */
export const RigTest: React.FC<{
  readonly character: string;
  readonly view: string;
}> = ({ character, view }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const build = useCallback<Build>(
    async (renderer) => {
      const [object, motions] = await Promise.all([
        loadCharacter(character),
        loadMotions(),
      ]);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#0b1020");
      scene.environment = reflections(renderer);
      scene.environmentIntensity = 0.35;
      const set = buildOfis();
      scene.add(set.group);
      scene.add(object);
      const human = new Human(object, motions.faceUnits);
      const camera = new THREE.PerspectiveCamera(30, 9 / 16, 0.05, 200);
      const pose = sit(human, set.seats.masa);
      return {
        update: (t: number) => {
          set.update({ ...set.defaults, koridor: t > 1 ? 1 : 0, cekmece: t > 2 ? 1 : 0 }, t);
          human.solve(pose, pose, 0, {
            look: { at: [0.05, 1.05, 0.88], head: 0.7 },
          });
          const v = VIEWS[view] ?? VIEWS.genis;
          camera.fov = v.fov;
          camera.position.set(...v.pos);
          camera.lookAt(...v.at);
          return { scene, camera, exposure: 1.1 };
        },
      };
    },
    [character, view],
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <FontGate>
        <Stage3D t={frame / fps} width={width} height={height} build={build} />
      </FontGate>
    </AbsoluteFill>
  );
};
