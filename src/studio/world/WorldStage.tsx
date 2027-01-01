import type React from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AbsoluteFill,
  cancelRender,
  continueRender,
  delayRender,
  staticFile,
} from "remotion";
import type { CameraState } from "./camera";
import { MAGNETIC_POLE, type Vec3 } from "./math";
import { buildRingProfile } from "./ringProfile";
import { FRAGMENT_SHADER, VERTEX_SHADER } from "./shader";

/** Everything the renderer needs to draw one instant of the world. */
export type WorldState = {
  readonly camera: CameraState;
  /** Unit vector towards the Sun, inertial frame. */
  readonly sun: Vec3;
  /** Planet rotation in radians. */
  readonly spin: number;
  /** Extra rotation of the cloud deck, in turns. */
  readonly cloudDrift: number;
  readonly rings: {
    readonly inner: number;
    readonly outer: number;
    readonly opacity: number;
  };
  readonly exposure: number;
  readonly nightLights: number;
  readonly clouds: number;
  readonly stars: number;
  /** Atmospheric scale height in Earth radii (0.00126 is the real value). */
  readonly scaleHeight: number;
  /** Amount of atmosphere, 0..1. */
  readonly air: number;
  /** 0 = Earth, 1 = a banded gas giant. In between, a dissolve. */
  readonly skin: number;
  /** A moon: position in Earth radii, and its radius (0 hides it). */
  readonly moon: { readonly position: Vec3; readonly radius: number };
  readonly grade: {
    readonly tint: Vec3;
    readonly contrast: number;
    readonly saturation: number;
  };
  /** Aurora brightness and how far it has spread from the polar ovals. */
  readonly aurora?: { readonly amount: number; readonly spread: number };
  /** Film time in seconds, for things that move on their own. */
  readonly time?: number;
};

const TEXTURES = {
  uDay: "studio/world/earth-day.jpg",
  uNight: "studio/world/earth-night.jpg",
  uWater: "studio/world/earth-water.jpg",
  uClouds: "studio/world/clouds.jpg",
} as const;

type Renderer = {
  readonly gl: WebGL2RenderingContext;
  readonly uniforms: Record<string, WebGLUniformLocation | null>;
};

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error("Could not create a shader.");
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`Shader failed to compile: ${gl.getShaderInfoLog(shader)}`);
  }
  return shader;
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });

/**
 * The 3D world as a canvas: planet, rings, atmosphere, Sun and stars, drawn
 * for the given state. Purely a function of its props, so any frame can be
 * rendered in isolation - which is what makes segmented rendering safe.
 */
export const WorldStage: React.FC<{
  readonly state: WorldState;
  readonly width: number;
  readonly height: number;
  readonly ringSeed: string;
  readonly style?: React.CSSProperties;
}> = ({ state, width, height, ringSeed, style }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<Renderer | null>(null);
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("World stage textures"));
  const ringProfile = useMemo(() => buildRingProfile(ringSeed), [ringSeed]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) {
      return;
    }
    const gl = element.getContext("webgl2", {
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    if (!gl) {
      cancelRender(new Error("WebGL 2 is not available in this browser."));
      return;
    }
    let cancelled = false;
    try {
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
      gl.attachShader(
        program,
        compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER),
      );
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(
          `Program failed to link: ${gl.getProgramInfoLog(program)}`,
        );
      }
      gl.useProgram(program);

      const quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
      );
      const position = gl.getAttribLocation(program, "aPosition");
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

      const uniforms: Renderer["uniforms"] = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(program, i);
        if (info) {
          uniforms[info.name] = gl.getUniformLocation(program, info.name);
        }
      }

      const anisotropy = gl.getExtension("EXT_texture_filter_anisotropic");
      const names = Object.keys(TEXTURES) as (keyof typeof TEXTURES)[];
      Promise.all(names.map((name) => loadImage(staticFile(TEXTURES[name]))))
        .then((images) => {
          if (cancelled) {
            return;
          }
          images.forEach((image, unit) => {
            const texture = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(
              gl.TEXTURE_2D,
              0,
              gl.RGBA,
              gl.RGBA,
              gl.UNSIGNED_BYTE,
              image,
            );
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
            gl.texParameteri(
              gl.TEXTURE_2D,
              gl.TEXTURE_WRAP_T,
              gl.CLAMP_TO_EDGE,
            );
            gl.texParameteri(
              gl.TEXTURE_2D,
              gl.TEXTURE_MIN_FILTER,
              gl.LINEAR_MIPMAP_LINEAR,
            );
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            if (anisotropy) {
              gl.texParameterf(
                gl.TEXTURE_2D,
                anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
                8,
              );
            }
            gl.uniform1i(uniforms[names[unit]], unit);
          });

          const ring = gl.createTexture();
          gl.activeTexture(gl.TEXTURE0 + names.length);
          gl.bindTexture(gl.TEXTURE_2D, ring);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            ringProfile.length / 4,
            1,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            ringProfile,
          );
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_MIN_FILTER,
            gl.LINEAR_MIPMAP_LINEAR,
          );
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.uniform1i(uniforms.uRing, names.length);

          renderer.current = { gl, uniforms };
          setReady(true);
        })
        .catch((error) => cancelRender(error));
    } catch (error) {
      cancelRender(error);
    }
    return () => {
      cancelled = true;
    };
  }, [ringProfile]);

  useLayoutEffect(() => {
    const current = renderer.current;
    if (!ready || !current) {
      return;
    }
    const { gl, uniforms: u } = current;
    const { camera } = state;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(u.uResolution, width, height);
    gl.uniform3fv(u.uCamPos, camera.position);
    gl.uniform3fv(u.uCamRight, camera.right);
    gl.uniform3fv(u.uCamUp, camera.up);
    gl.uniform3fv(u.uCamFwd, camera.forward);
    gl.uniform1f(u.uTanHalfFov, camera.tanHalfFov);
    gl.uniform1f(u.uShift, camera.shift);
    gl.uniform3fv(u.uSun, state.sun);
    gl.uniform1f(u.uSpin, state.spin);
    gl.uniform1f(u.uCloudSpin, state.cloudDrift);
    gl.uniform1f(u.uRingInner, state.rings.inner);
    gl.uniform1f(u.uRingOuter, state.rings.outer);
    gl.uniform1f(u.uRingOpacity, state.rings.opacity);
    gl.uniform1f(u.uExposure, state.exposure);
    gl.uniform1f(u.uNightLights, state.nightLights);
    gl.uniform1f(u.uCloudAmount, state.clouds);
    gl.uniform1f(u.uStars, state.stars);
    gl.uniform1f(u.uScaleHeight, state.scaleHeight);
    gl.uniform1f(u.uAir, state.air);
    gl.uniform1f(u.uSkin, state.skin);
    gl.uniform3fv(u.uMoonPos, state.moon.position);
    gl.uniform1f(u.uMoonRadius, state.moon.radius);
    gl.uniform3fv(u.uTint, state.grade.tint);
    gl.uniform1f(u.uContrast, state.grade.contrast);
    gl.uniform1f(u.uSaturation, state.grade.saturation);
    gl.uniform1f(u.uAurora, state.aurora?.amount ?? 0);
    gl.uniform1f(u.uAuroraSpread, state.aurora?.spread ?? 0);
    gl.uniform3fv(u.uMagPole, MAGNETIC_POLE);
    gl.uniform1f(u.uTime, state.time ?? 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.finish();
    continueRender(handle);
  }, [ready, state, width, height, handle]);

  return (
    <AbsoluteFill style={style}>
      <canvas
        ref={canvas}
        width={width}
        height={height}
        style={{ width: "100%", height: "100%" }}
      />
    </AbsoluteFill>
  );
};
