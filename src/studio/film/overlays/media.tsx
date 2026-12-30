import type React from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  cancelRender,
  continueRender,
  delayRender,
  OffthreadVideo,
  random,
  Sequence,
  staticFile,
} from "remotion";
import type { PlanOverlay } from "../../plan/schema";
import { sampleTrack } from "../../world/tracks";
import { useFilm } from "../context";

type Of<T extends PlanOverlay["type"]> = Extract<PlanOverlay, { type: T }>;

const grade = (o: {
  brightness: number;
  contrast: number;
  saturation: number;
}) =>
  `brightness(${o.brightness}) contrast(${o.contrast}) saturate(${o.saturation})`;

/**
 * Recorded footage on the film's timeline. The clip's own clock is derived
 * from the film clock, so any frame can be rendered on its own.
 */
export const Clip: React.FC<{ readonly overlay: Of<"clip"> }> = ({
  overlay,
}) => {
  const { t, fps } = useFilm();
  const opacity = Math.min(1, Math.max(0, sampleTrack(overlay.opacity, t)));
  const scale = sampleTrack(overlay.scale, t);
  const x = sampleTrack(overlay.x, t);
  const y = sampleTrack(overlay.y, t);
  // The same frames the film shows this overlay on (from <= t < to). Rounding
  // to the nearest frame instead left a black frame between two clips whose
  // cut did not fall on a frame.
  const from = Math.ceil(overlay.from * fps - 1e-6);
  return (
    <Sequence
      from={from}
      durationInFrames={Math.max(1, Math.ceil(overlay.to * fps - 1e-6) - from)}
      layout="none"
    >
      <OffthreadVideo
        src={staticFile(overlay.file)}
        trimBefore={Math.round(overlay.startAt * fps)}
        muted
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity,
          transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale.toFixed(5)}) rotate(${overlay.rotate}deg)`,
          filter: grade(overlay),
        }}
      />
    </Sequence>
  );
};

const PLATE_VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const PLATE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uImage;
uniform sampler2D uDepth;
uniform vec2 uCover;
uniform vec2 uPan;
uniform float uZoom;
uniform float uParallax;
uniform float uTime;
uniform float uSkyFlow;
uniform float uTwinkle;
uniform float uAurora;
uniform vec3 uGrade;
uniform float uDolly;
uniform vec2 uHeading;
uniform float uFocus;
uniform float uBlur;
uniform float uHaze;
uniform vec3 uHazeColor;
uniform float uRays;
uniform float uRaysFrom;
uniform float uFlutter;
uniform float uWaterFrom;
uniform float uWater;
uniform vec2 uTexel;
uniform float uMarch;
uniform sampler2D uBack;
uniform float uLayers;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x),
        mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x),
        mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float a = 0.5;
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    sum += a * vnoise(p);
    p = p * 2.03 + 7.1;
    a *= 0.5;
  }
  return sum;
}

// The sky the film draws above a skyline plate: night gradient, stars, the
// haze of a lit city, and (uAurora) a faint diffuse glow. No curtains or
// rays: without a magnetic field there is nothing to shape them.
vec3 nightSky(vec2 f) {
  vec3 col = mix(vec3(0.004, 0.007, 0.017), vec3(0.018, 0.028, 0.055), smoothstep(0.0, 0.6, f.y));
  col += vec3(0.11, 0.065, 0.03) * smoothstep(0.4, 0.68, f.y) * 0.5;
  vec2 g = f * vec2(1080.0, 1920.0) / 7.0;
  vec3 cell = vec3(floor(g), 3.0);
  float h = hash13(cell);
  if (h > 0.972) {
    vec2 c = fract(g) - 0.5 - (vec2(hash13(cell + 2.0), hash13(cell + 6.0)) - 0.5) * 0.6;
    float twinkle = 0.75 + 0.25 * sin(uTime * (2.0 + h * 40.0) + h * 100.0);
    float mag = (h - 0.972) / 0.028;
    col += vec3(0.8, 0.88, 1.0) * smoothstep(0.24, 0.0, length(c)) * mag * mag * twinkle
      * (1.0 - smoothstep(0.3, 0.6, f.y));
  }
  float broad = fbm(vec3(f.x * 1.6 + uTime * 0.014, f.y * 2.4, uTime * 0.03));
  float fine = fbm(vec3(f.x * 3.6 - uTime * 0.022, f.y * 5.0 + 4.0, uTime * 0.045));
  float glow = smoothstep(0.34, 0.74, broad) * (0.5 + 0.8 * fine);
  float band = smoothstep(0.03, 0.3, f.y) * smoothstep(0.68, 0.4, f.y);
  vec3 tone = mix(vec3(0.8, 0.13, 0.22), vec3(0.2, 0.86, 0.44), smoothstep(0.14, 0.52, f.y + (fine - 0.5) * 0.22));
  col += tone * glow * band * uAurora * 0.5;
  return col;
}

// Where a frame pixel looks in the image once depth has moved it: near
// things travel further than far ones when the camera slides (uPan), and
// grow faster when it travels forward (uDolly).
vec2 lookup(vec2 base, float d) {
  vec2 uv = base + uPan * uParallax * 28.0 * (d - 0.25);
  return uHeading + (uv - uHeading) / (1.0 + uDolly * (d - 0.2));
}

// The picture's surface as a layer sees it: 0 the whole picture, 1 what is
// behind the near things, 2 the near things alone.
float surface(vec2 p, int layer) {
  vec4 s = texture(uDepth, p);
  if (layer == 1) return s.g;
  if (layer == 2) return s.b > 0.004 ? s.r : -1.0;
  return s.r;
}

// Walk the view ray from the nearest depth to the farthest: the first
// place where the surface is at least as near as the ray is what the
// camera sees, so near things cover far ones as they should.
bool march(vec2 base, int layer, out vec2 uv, out float d) {
  float z = 1.0;
  float before = 1.0;
  uv = lookup(base, z);
  d = surface(uv, layer);
  for (int i = 1; i <= 48; i++) {
    if (d >= z) break;
    before = z;
    z = 1.0 - float(i) / 48.0;
    uv = lookup(base, z);
    d = surface(uv, layer);
  }
  if (d < z) return false;
  float lo = z;
  float hi = before;
  for (int i = 0; i < 6; i++) {
    float mid = 0.5 * (lo + hi);
    if (surface(lookup(base, mid), layer) >= mid) lo = mid; else hi = mid;
  }
  uv = lookup(base, lo);
  d = max(surface(uv, layer), 0.0);
  return true;
}

// One layer's colour at a place in the picture: drifting sky light, cloth
// in the wind, light on water and the softness of what is out of focus.
vec4 shade(sampler2D image, vec2 uv, float d) {
  float sky = smoothstep(0.1, 0.02, d);
  // Light in the sky drifts; the ground does not.
  float flow = fbm(vec3(uv * vec2(3.0, 5.0), uTime * 0.07)) - 0.5;
  vec2 skyUv = uv + vec2(flow * 0.022, 0.006 * sin(uv.x * 9.0 + uTime * 0.3)) * uSkyFlow * sky;

  // Cloth in the wind: strongly red pixels (banners, awnings) sway a little,
  // more towards their lower edge.
  if (uFlutter > 0.0) {
    vec3 c0 = texture(image, skyUv).rgb;
    float red = smoothstep(0.16, 0.34, c0.r - max(c0.g, c0.b)) * smoothstep(0.2, 0.4, c0.r);
    float wave = sin(uv.y * 58.0 - uTime * 2.3 + uv.x * 21.0) + 0.5 * sin(uv.y * 131.0 - uTime * 3.7);
    skyUv.x += red * wave * 0.0016 * uFlutter;
  }

  // Light on moving water: the reflections slide and break up.
  float wet = 0.0;
  if (uWater > 0.0 && uv.y > uWaterFrom) {
    vec3 c1 = texture(image, skyUv).rgb;
    float lum1 = dot(c1, vec3(0.2126, 0.7152, 0.0722));
    wet = smoothstep(uWaterFrom, uWaterFrom + 0.04, uv.y) * smoothstep(0.25, 0.6, lum1);
    float ripple = fbm(vec3(uv.x * 60.0, uv.y * 260.0 - uTime * 0.9, uTime * 0.5)) - 0.5;
    skyUv.x += ripple * 0.004 * uWater * wet;
  }

  vec4 texel = texture(image, skyUv);
  // A lens focused at one distance: the rest goes soft, more the further
  // it is from that distance.
  float soft = uBlur * clamp(abs(d - uFocus) - 0.08, 0.0, 1.0) * 26.0;
  if (soft > 0.35) {
    vec3 sum = texel.rgb;
    float total = 1.0;
    for (int i = 0; i < 16; i++) {
      float a = float(i) * 2.399963;
      float r = sqrt((float(i) + 0.5) / 16.0) * soft;
      vec2 o = vec2(cos(a), sin(a)) * r * uTexel;
      sum += texture(image, skyUv + o).rgb;
      total += 1.0;
    }
    texel.rgb = sum / total;
  }
  vec3 col = texel.rgb;
  float shimmer = 0.82 + 0.36 * fbm(vec3(uv.x * 22.0 + flow * 4.0, uv.y * 2.0, uTime * 0.22));
  col *= mix(1.0, shimmer, uSkyFlow * sky);
  if (wet > 0.0) {
    float glint = fbm(vec3(uv.x * 90.0 + uTime * 0.6, uv.y * 420.0 - uTime * 1.4, uTime * 0.8));
    col *= 1.0 + uWater * wet * (glint - 0.45) * 0.9;
  }
  return vec4(col, texel.a);
}

void main() {
  // Frame to image coordinates (cover fit), y down as in the image file.
  vec2 frame = vec2(vUv.x, 1.0 - vUv.y);
  vec2 base = (frame - 0.5) * uCover / uZoom + 0.5 + uPan;
  float d;
  vec2 uv;
  vec4 texel;
  if (uLayers > 0.5) {
    // Two layers: what is behind, then the near things over it.
    float back;
    vec2 backUv;
    march(base, 1, backUv, back);
    texel = shade(uBack, backUv, back);
    uv = backUv;
    d = back;
    float near;
    vec2 nearUv;
    if (march(base, 2, nearUv, near)) {
      float matte = texture(uDepth, nearUv).b;
      if (matte > 0.004) {
        texel = mix(texel, shade(uImage, nearUv, near), matte);
        d = mix(back, near, matte);
        uv = matte > 0.5 ? nearUv : backUv;
      }
    }
  } else if (uMarch > 0.5) {
    march(base, 0, uv, d);
    texel = shade(uImage, uv, d);
  } else {
    // Displacement by the depth found at the pixel, refined three times:
    // enough for a slow sideways drift.
    d = texture(uDepth, base).r;
    uv = lookup(base, d);
    d = texture(uDepth, uv).r;
    uv = lookup(base, d);
    d = texture(uDepth, uv).r;
    uv = lookup(base, d);
    d = texture(uDepth, uv).r;
    texel = shade(uImage, uv, d);
  }
  float sky = smoothstep(0.1, 0.02, d);
  vec3 col = texel.rgb;
  // Where the plate is transparent the film's own sky shows. It is far
  // away, so it barely moves with the camera.
  if (texel.a < 0.999) {
    vec2 far = (frame - 0.5) / mix(1.0, uZoom, 0.25) + 0.5 + uPan * 0.3;
    col = mix(nightSky(far), col, texel.a);
  }

  // Air: the further away, the more of the haze colour, and the haze drifts.
  if (uHaze > 0.0) {
    float distance = 1.0 - d;
    float drift = fbm(vec3(frame.x * 2.2 + uTime * 0.035, frame.y * 3.4, uTime * 0.05));
    float amount = uHaze * distance * distance * (0.55 + 0.9 * drift) * (1.0 - sky * 0.75);
    col = mix(col, uHazeColor, clamp(amount, 0.0, 0.85));
  }
  // Shafts of light from the top of the frame. Near objects stand in front
  // of them, so the light seems to fall between things.
  if (uRays > 0.0) {
    vec2 origin = vec2(0.5 + uRaysFrom * 0.9, -0.35);
    vec2 to = frame - origin;
    float angle = atan(to.x, to.y);
    float streak = fbm(vec3(angle * 14.0, uTime * 0.06, 3.0)) * 0.7 + fbm(vec3(angle * 41.0, uTime * 0.09, 9.0)) * 0.3;
    streak = smoothstep(0.42, 0.78, streak);
    float reach = smoothstep(1.55, 0.25, length(to));
    float behind = mix(0.25, 1.0, smoothstep(0.75, 0.2, d));
    col += uHazeColor * streak * reach * behind * uRays * 0.5;
  }

  // Small warm lights flicker a little, as distant lamps do through air.
  float lum = max(col.r, max(col.g, col.b));
  float lamp = smoothstep(0.5, 0.9, lum) * (1.0 - sky);
  float n = hash13(vec3(floor(uv * vec2(420.0, 760.0)), floor(uTime * 7.0)));
  col *= 1.0 + uTwinkle * lamp * (n - 0.5) * 0.7;

  col *= uGrade.x;
  col = (col - 0.5) * uGrade.y + 0.5;
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, uGrade.z);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });

type PlateRenderer = {
  readonly gl: WebGL2RenderingContext;
  readonly uniforms: Record<string, WebGLUniformLocation | null>;
  readonly aspect: number;
  readonly size: readonly [number, number];
};

const hexToRgb = (hex: string): [number, number, number] => {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  return [
    ((value >> 16) & 255) / 255,
    ((value >> 8) & 255) / 255,
    (value & 255) / 255,
  ];
};

/**
 * A still photograph moved as a 2.5D plate: a depth map says how far each
 * pixel is, and near pixels travel further than far ones when the virtual
 * camera moves. This is not video and the film never calls it that.
 */
export const DepthPlate: React.FC<{ readonly overlay: Of<"plate"> }> = ({
  overlay,
}) => {
  const { t, width, height } = useFilm();
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<PlateRenderer | null>(null);
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender(`Plate ${overlay.image}`));

  useEffect(() => {
    const gl = canvas.current?.getContext("webgl2", {
      preserveDrawingBuffer: true,
      antialias: false,
    });
    if (!gl) {
      cancelRender(new Error("WebGL2 is not available for the plate."));
      return;
    }
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type) as WebGLShader;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) ?? "Shader error");
      }
      return shader;
    };
    try {
      const program = gl.createProgram() as WebGLProgram;
      gl.attachShader(program, compile(gl.VERTEX_SHADER, PLATE_VERTEX));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, PLATE_FRAGMENT));
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
      );
      const position = gl.getAttribLocation(program, "aPosition");
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      const uniforms: PlateRenderer["uniforms"] = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(program, i);
        if (info) {
          uniforms[info.name] = gl.getUniformLocation(program, info.name);
        }
      }
      Promise.all(
        [overlay.image, overlay.depth, overlay.background]
          .filter((file): file is string => Boolean(file))
          .map((file) => loadImage(staticFile(file))),
      )
        .then((images) => {
          images.forEach((image, unit) => {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            gl.texImage2D(
              gl.TEXTURE_2D,
              0,
              gl.RGBA,
              gl.RGBA,
              gl.UNSIGNED_BYTE,
              image,
            );
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(
              gl.TEXTURE_2D,
              gl.TEXTURE_WRAP_S,
              gl.CLAMP_TO_EDGE,
            );
            gl.texParameteri(
              gl.TEXTURE_2D,
              gl.TEXTURE_WRAP_T,
              gl.CLAMP_TO_EDGE,
            );
          });
          gl.uniform1i(uniforms.uImage, 0);
          gl.uniform1i(uniforms.uDepth, 1);
          // Without a background layer the sampler still needs a texture.
          gl.uniform1i(uniforms.uBack, images.length > 2 ? 2 : 0);
          renderer.current = {
            gl,
            uniforms,
            aspect: images[0].width / images[0].height,
            size: [images[0].width, images[0].height],
          };
          setReady(true);
        })
        .catch((error) => cancelRender(error));
    } catch (error) {
      cancelRender(error);
    }
  }, [overlay.image, overlay.depth, overlay.background]);

  useLayoutEffect(() => {
    const current = renderer.current;
    if (!ready || !current) {
      return;
    }
    const { gl, uniforms: u, aspect } = current;
    const frameAspect = width / height;
    // Cover fit: the part of the image the frame sees, per axis.
    const cover: [number, number] =
      aspect > frameAspect
        ? [frameAspect / aspect, 1]
        : [1, aspect / frameAspect];
    gl.viewport(0, 0, width, height);
    gl.uniform2f(u.uCover, cover[0], cover[1]);
    // A held or airborne camera is never perfectly still: a slow wander
    // made of a few unrelated sines, the same on every render of a frame.
    const wander = (phase: number) =>
      (Math.sin(t * 0.83 + phase) * 0.55 +
        Math.sin(t * 1.71 + phase * 2.3) * 0.3 +
        Math.sin(t * 3.4 + phase * 4.1) * 0.15) *
      0.0022 *
      overlay.handheld;
    gl.uniform2f(
      u.uPan,
      sampleTrack(overlay.panX, t) + wander(1.3),
      sampleTrack(overlay.panY, t) + wander(4.7) * 0.7,
    );
    gl.uniform1f(u.uZoom, sampleTrack(overlay.zoom, t));
    gl.uniform1f(u.uParallax, overlay.parallax);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uSkyFlow, overlay.skyFlow);
    gl.uniform1f(u.uTwinkle, overlay.twinkle);
    gl.uniform1f(u.uAurora, Math.max(0, sampleTrack(overlay.aurora, t)));
    gl.uniform3f(
      u.uGrade,
      overlay.brightness,
      overlay.contrast,
      overlay.saturation,
    );
    gl.uniform1f(u.uDolly, sampleTrack(overlay.dolly, t));
    gl.uniform1f(u.uMarch, overlay.depthMode === "march" ? 1 : 0);
    gl.uniform1f(u.uLayers, overlay.background ? 1 : 0);
    gl.uniform2f(u.uHeading, overlay.heading[0], overlay.heading[1]);
    gl.uniform1f(u.uFocus, sampleTrack(overlay.focus, t));
    gl.uniform1f(u.uBlur, overlay.blur);
    gl.uniform1f(u.uHaze, Math.max(0, sampleTrack(overlay.haze, t)));
    const haze = hexToRgb(overlay.hazeColor);
    gl.uniform3f(u.uHazeColor, haze[0], haze[1], haze[2]);
    gl.uniform1f(u.uRays, Math.max(0, sampleTrack(overlay.rays, t)));
    gl.uniform1f(u.uRaysFrom, overlay.raysFrom);
    gl.uniform1f(u.uFlutter, overlay.flutter);
    gl.uniform1f(u.uWaterFrom, overlay.waterFrom);
    gl.uniform1f(u.uWater, overlay.water);
    gl.uniform2f(u.uTexel, 1 / current.size[0], 1 / current.size[1]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.finish();
    continueRender(handle);
  });

  return (
    <canvas
      ref={canvas}
      width={width}
      height={height}
      style={{
        position: "absolute",
        inset: 0,
        opacity: Math.min(1, Math.max(0, sampleTrack(overlay.opacity, t))),
      }}
    />
  );
};

/**
 * A flock of large soaring birds in a loose V, far away against the sky:
 * slow wingbeats with glides between them, each bird holding its place.
 */
export const Birds: React.FC<{ readonly overlay: Of<"birds"> }> = ({
  overlay,
}) => {
  const { t, width, height } = useFilm();
  const ref = useRef<HTMLCanvasElement>(null);
  const opacity = Math.min(1, Math.max(0, sampleTrack(overlay.opacity, t)));

  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) {
      return;
    }
    ctx.clearRect(0, 0, width, height);
    const local = t - overlay.from;
    const span = overlay.to - overlay.from;
    // The leader crosses from right to left and climbs slightly.
    const across = 1.08 - (local / span) * 0.78;
    const leadX = width * (overlay.direction === "left" ? across : 1 - across);
    const leadY = height * overlay.y - local * 9;
    for (let i = 0; i < overlay.count; i++) {
      const id = `${overlay.seed}-${i}`;
      const side = i % 2 === 0 ? 1 : -1;
      const rank = Math.ceil(i / 2);
      const size = overlay.size * (0.82 + 0.36 * random(`${id}-s`));
      const sway =
        Math.sin(local * 0.7 + random(`${id}-w`) * 6.28) * size * 0.5;
      const x =
        leadX +
        (overlay.direction === "left" ? 1 : -1) * rank * size * 2.6 +
        (random(`${id}-x`) - 0.5) * size * 1.4;
      const y =
        leadY +
        side * rank * size * 1.25 +
        (random(`${id}-y`) - 0.5) * size * 1.2 +
        sway;
      // Flap for a while, then glide with wings held slightly up.
      const cycle = (local * 0.45 + random(`${id}-c`)) % 1;
      const flapping = cycle < 0.62;
      const beat = Math.sin(
        local * 2 * Math.PI * 2.1 + random(`${id}-p`) * 6.28,
      );
      const lift = flapping ? beat * 0.62 : 0.2;
      const wing = size * 1.15;
      // Lit from below by the city: a little lighter and warmer than the sky.
      ctx.strokeStyle =
        overlay.tone === "dark"
          ? `rgba(34, 30, 28, ${0.78 * opacity})`
          : `rgba(176, 164, 146, ${0.82 * opacity})`;
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = Math.max(1.2, size * 0.16);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x - wing, y - lift * wing * 0.55);
      ctx.quadraticCurveTo(
        x - wing * 0.45,
        y - lift * wing * 0.62 - size * 0.12,
        x,
        y,
      );
      ctx.quadraticCurveTo(
        x + wing * 0.45,
        y - lift * wing * 0.62 - size * 0.12,
        x + wing,
        y - lift * wing * 0.55,
      );
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(
        x - size * 0.08,
        y + size * 0.03,
        size * 0.34,
        size * 0.11,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  });
  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0, filter: "blur(0.6px)" }}
    />
  );
};

/**
 * Dust in the light, close to the lens: small soft specks that drift and
 * turn, each bright only while it crosses the light. Every speck's path is
 * a function of film time, so any frame renders on its own.
 */
export const Motes: React.FC<{ readonly overlay: Of<"motes"> }> = ({
  overlay,
}) => {
  const { t, width, height } = useFilm();
  const ref = useRef<HTMLCanvasElement>(null);
  const opacity = Math.min(1, Math.max(0, sampleTrack(overlay.opacity, t)));

  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) {
      return;
    }
    ctx.clearRect(0, 0, width, height);
    const [r, g, b] = hexToRgb(overlay.color).map((v) => Math.round(v * 255));
    const wrap = (v: number, size: number) => ((v % size) + size) % size;
    for (let i = 0; i < overlay.count; i++) {
      const id = `${overlay.seed}-${i}`;
      const near = random(`${id}-z`);
      const speed = 0.4 + near * 1.3;
      const x = wrap(
        random(`${id}-x`) * width +
          overlay.drift[0] * speed * t +
          Math.sin(t * (0.3 + random(`${id}-a`) * 0.5) + i) * 26,
        width,
      );
      const y = wrap(
        random(`${id}-y`) * height +
          overlay.drift[1] * speed * t +
          Math.cos(t * (0.25 + random(`${id}-b`) * 0.4) + i * 1.7) * 20,
        height,
      );
      const radius = 1.2 + near * near * 5.5;
      const glint =
        0.35 +
        0.65 *
          Math.max(0, Math.sin(t * (0.5 + random(`${id}-g`)) + i * 2.1)) ** 2;
      const alpha = opacity * glint * (0.5 - near * 0.3);
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha})`);
      gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0 }}
    />
  );
};
