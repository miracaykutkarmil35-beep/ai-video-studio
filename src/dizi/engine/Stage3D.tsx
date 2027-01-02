import type React from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { continueRender, delayRender } from "remotion";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

/** A built film: everything is a function of the time handed to `update`. */
export type World = {
  /**
   * Pose every actor, prop, light and the camera for time `t` (seconds)
   * and say what to draw.
   */
  update(t: number): {
    readonly scene: THREE.Scene;
    readonly camera: THREE.PerspectiveCamera;
    readonly exposure?: number;
  };
  dispose?(): void;
};

export type Build = (renderer: THREE.WebGLRenderer) => Promise<World>;

/** Soft studio reflections for glass, eyes and screens. */
export const reflections = (renderer: THREE.WebGLRenderer) => {
  const generator = new THREE.PMREMGenerator(renderer);
  const texture = generator.fromScene(new RoomEnvironment(), 0.04).texture;
  generator.dispose();
  return texture;
};

/**
 * One WebGL canvas drawn by three.js, in step with Remotion's frame clock.
 * The film is built once; every frame re-poses it from scratch, so frames
 * can be rendered in any order and on several machines at once.
 */
export const Stage3D: React.FC<{
  readonly t: number;
  readonly width: number;
  readonly height: number;
  readonly build: Build;
  /** Glow around bright things (lamps, screens); 0 turns it off. */
  readonly bloom?: number;
}> = ({ t, width, height, build, bloom = 0.35 }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<THREE.WebGLRenderer | null>(null);
  const composer = useRef<{
    composer: EffectComposer;
    pass: RenderPass;
  } | null>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [handle] = useState(() => delayRender("3D stage"));

  useEffect(() => {
    const element = canvas.current;
    if (!element) {
      return;
    }
    const gl = new THREE.WebGLRenderer({
      canvas: element,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    gl.setPixelRatio(1);
    gl.setSize(width, height, false);
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    renderer.current = gl;

    // The picture is drawn into a multisampled float buffer, glowed, then
    // tone-mapped once at the end.
    const target = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    const effects = new EffectComposer(gl, target);
    const pass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    effects.addPass(pass);
    if (bloom > 0) {
      effects.addPass(
        new UnrealBloomPass(new THREE.Vector2(width, height), bloom, 0.55, 1.0),
      );
    }
    effects.addPass(new OutputPass());
    composer.current = { composer: effects, pass };

    let cancelled = false;
    build(gl)
      .then((built) => {
        if (!cancelled) {
          setWorld(built);
        }
      })
      .catch((error: unknown) => {
        console.error(error);
        throw error;
      });
    return () => {
      cancelled = true;
      effects.dispose();
      target.dispose();
      gl.dispose();
      renderer.current = null;
      composer.current = null;
    };
    // The film is built once per mount; `build` must keep its identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]);

  useLayoutEffect(() => {
    const gl = renderer.current;
    const effects = composer.current;
    if (!gl || !effects || !world) {
      return;
    }
    const { scene, camera, exposure } = world.update(t);
    gl.toneMappingExposure = exposure ?? 1;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    effects.pass.scene = scene;
    effects.pass.camera = camera;
    effects.composer.render();
    gl.getContext().finish();
    continueRender(handle);
  }, [t, world, width, height, handle]);

  return (
    <canvas
      ref={canvas}
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0, width, height }}
    />
  );
};
