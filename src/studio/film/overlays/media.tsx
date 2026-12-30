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
  const from = Math.round(overlay.from * fps);
  return (
    <Sequence
      from={from}
      durationInFrames={Math.max(1, Math.round(overlay.to * fps) - from)}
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

void main() {
  // Frame to image coordinates (cover fit), y down as in the image file.
  vec2 frame = vec2(vUv.x, 1.0 - vUv.y);
  vec2 base = (frame - 0.5) * uCover / uZoom + 0.5 + uPan;
  // Near things travel further than far ones: that is the whole effect.
  float d = texture(uDepth, base).r;
  vec2 uv = base + uPan * uParallax * 28.0 * (d - 0.25);
  d = texture(uDepth, uv).r;
  uv = base + uPan * uParallax * 28.0 * (d - 0.25);
  d = texture(uDepth, uv).r;
  float sky = smoothstep(0.1, 0.02, d);

  // Light in the sky drifts; the ground does not.
  float flow = fbm(vec3(uv * vec2(3.0, 5.0), uTime * 0.07)) - 0.5;
  vec2 skyUv = uv + vec2(flow * 0.022, 0.006 * sin(uv.x * 9.0 + uTime * 0.3)) * uSkyFlow * sky;
  vec4 texel = texture(uImage, skyUv);
  vec3 col = texel.rgb;
  float shimmer = 0.82 + 0.36 * fbm(vec3(uv.x * 22.0 + flow * 4.0, uv.y * 2.0, uTime * 0.22));
  col *= mix(1.0, shimmer, uSkyFlow * sky);
  // Where the plate is transparent the film's own sky shows. It is far
  // away, so it barely moves with the camera.
  if (texel.a < 0.999) {
    vec2 far = (frame - 0.5) / mix(1.0, uZoom, 0.25) + 0.5 + uPan * 0.3;
    col = mix(nightSky(far), col, texel.a);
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
      Promise.all([
        loadImage(staticFile(overlay.image)),
        loadImage(staticFile(overlay.depth)),
      ])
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
          renderer.current = {
            gl,
            uniforms,
            aspect: images[0].width / images[0].height,
          };
          setReady(true);
        })
        .catch((error) => cancelRender(error));
    } catch (error) {
      cancelRender(error);
    }
  }, [overlay.image, overlay.depth]);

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
    gl.uniform2f(
      u.uPan,
      sampleTrack(overlay.panX, t),
      sampleTrack(overlay.panY, t),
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
    const leadX = width * (1.08 - (local / span) * 0.78);
    const leadY = height * overlay.y - local * 9;
    for (let i = 0; i < overlay.count; i++) {
      const id = `${overlay.seed}-${i}`;
      const side = i % 2 === 0 ? 1 : -1;
      const rank = Math.ceil(i / 2);
      const size = overlay.size * (0.82 + 0.36 * random(`${id}-s`));
      const sway =
        Math.sin(local * 0.7 + random(`${id}-w`) * 6.28) * size * 0.5;
      const x =
        leadX + rank * size * 2.6 + (random(`${id}-x`) - 0.5) * size * 1.4;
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
      ctx.strokeStyle = `rgba(176, 164, 146, ${0.82 * opacity})`;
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
