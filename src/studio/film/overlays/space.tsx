import type React from "react";
import { useLayoutEffect, useRef } from "react";
import { random } from "remotion";
import type { PlanOverlay } from "../../plan/schema";
import {
  add,
  cross,
  DEG,
  dot,
  MAGNETIC_POLE,
  normalize,
  scale,
  type Vec3,
} from "../../world/math";
import { sampleTrack } from "../../world/tracks";
import { useFilm } from "../context";

type Of<T extends PlanOverlay["type"]> = Extract<PlanOverlay, { type: T }>;

/**
 * A full-frame 2D canvas redrawn for every film frame. Drawing is a pure
 * function of the film state, so a frame looks the same whichever render
 * segment it belongs to.
 */
const Canvas: React.FC<{
  readonly draw: (ctx: CanvasRenderingContext2D) => void;
  readonly blend?: React.CSSProperties["mixBlendMode"];
}> = ({ draw, blend = "screen" }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const { width, height } = useFilm();
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) {
      return;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    draw(ctx);
  });
  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0, mixBlendMode: blend }}
    />
  );
};

/** Two unit vectors perpendicular to `axis` and to each other. */
const basis = (axis: Vec3): [Vec3, Vec3] => {
  const e1 = normalize(cross(axis, [0.31, 0.2, 0.93]));
  return [e1, cross(axis, e1)];
};

/**
 * The solar wind presses the field in on the day side and draws it out into
 * a tail on the night side. A dipole alone would be symmetric and wrong.
 */
const windShape = (p: Vec3, sun: Vec3): Vec3 => {
  const r = Math.hypot(p[0], p[1], p[2]);
  if (r <= 2.2) {
    return p;
  }
  const along = dot(p, sun);
  const excess = r - 2.2;
  const factor = along > 0 ? 1 / (1 + 0.35 * excess) : 1 + 0.2 * excess;
  return add(p, scale(sun, along * (factor - 1)));
};

const SHELLS = [1.45, 1.9, 2.5, 3.3, 4.4, 5.8];
const MERIDIANS = 10;
const SEGMENTS = 56;

/**
 * Scientific visualisation of the geomagnetic field: lines of a tilted
 * dipole, shaped by the solar wind. The lines are not visible in reality;
 * the film says so on screen.
 */
export const FieldLines: React.FC<{ readonly overlay: Of<"fieldLines"> }> = ({
  overlay,
}) => {
  const { t, project, world, height } = useFilm();
  const amount = Math.min(1, Math.max(0, sampleTrack(overlay.amount, t)));
  const disorder = Math.min(1, Math.max(0, sampleTrack(overlay.disorder, t)));
  const [e1, e2] = basis(MAGNETIC_POLE);
  const unit = height / 1920;

  const draw = (ctx: CanvasRenderingContext2D) => {
    if (amount <= 0 || disorder >= 1) {
      return;
    }
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = "lighter";
    SHELLS.forEach((shell, shellIndex) => {
      const reach = Math.acos(Math.sqrt(1 / shell));
      for (let m = 0; m < MERIDIANS; m++) {
        const id = shellIndex * 100 + m;
        const phi = ((m + (shellIndex % 2) * 0.5) / MERIDIANS) * Math.PI * 2;
        const radial = add(scale(e1, Math.cos(phi)), scale(e2, Math.sin(phi)));
        // When the field fails, each line lets go at its own moment.
        const letGo = random(`fl-go-${id}`) * 0.55;
        const gone = Math.min(
          1,
          Math.max(0, (disorder - letGo) / (1 - letGo) / 0.6),
        );
        if (gone >= 1) {
          continue;
        }
        const drift = 1 + gone * (0.25 + 0.5 * random(`fl-drift-${id}`));
        const twist = gone * (random(`fl-twist-${id}`) - 0.5) * 0.9;
        let previous: { x: number; y: number; ok: boolean } | null = null;
        for (let i = 0; i <= SEGMENTS; i++) {
          const u = i / SEGMENTS;
          const lambda = (u * 2 - 1) * reach;
          // Lines grow out of the poles towards the magnetic equator.
          const fromPole = 1 - Math.abs(u * 2 - 1);
          const drawn = fromPole <= amount * 1.05;
          const r = shell * Math.cos(lambda) ** 2 * drift;
          const wobble = gone * 0.35 * Math.sin(u * 19 + id + t * 3.1);
          const local = add(
            scale(radial, r * Math.cos(lambda + twist) * (1 + wobble)),
            scale(MAGNETIC_POLE, r * Math.sin(lambda + twist)),
          );
          const p = project(windShape(local, world.sun));
          const current = {
            x: p.x,
            y: p.y,
            ok: p.visible && p.depth > 0.05 && drawn,
          };
          if (previous?.ok && current.ok) {
            // A slow pulse travelling along the line shows its direction.
            const pulse =
              0.55 +
              0.45 *
                Math.sin(
                  (u * 7 - t * 0.9 + random(`fl-ph-${id}`) * 6.28) * 2,
                ) **
                  2;
            // Segments break up as the line lets go.
            const hole = random(`fl-hole-${id}-${i}`) < gone * 0.8 ? 0 : 1;
            const near = Math.min(1, 1.6 / Math.max(p.depth, 0.4));
            const alpha =
              (0.16 + 0.34 * pulse) *
              (1 - gone) ** 1.4 *
              hole *
              (0.45 + 0.55 * near) *
              (1 - 0.07 * shellIndex) *
              Math.min(1, amount * 2);
            if (alpha > 0.004) {
              ctx.strokeStyle = `rgba(120, 190, 255, ${alpha * 0.32})`;
              ctx.lineWidth = 9 * unit;
              ctx.beginPath();
              ctx.moveTo(previous.x, previous.y);
              ctx.lineTo(current.x, current.y);
              ctx.stroke();
              ctx.strokeStyle = `rgba(190, 228, 255, ${alpha})`;
              ctx.lineWidth = 2.2 * unit;
              ctx.beginPath();
              ctx.moveTo(previous.x, previous.y);
              ctx.lineTo(current.x, current.y);
              ctx.stroke();
            }
          }
          previous = current;
        }
      }
    });
  };
  return <Canvas draw={draw} />;
};

/** Stand-off distance of the drawn magnetopause, in planet radii. */
const STANDOFF = 2.6;

/**
 * Scientific visualisation of the solar wind. The stream is steady (this is
 * not a flare): particles run parallel from the Sun. With a field they are
 * turned aside along a paraboloid ahead of the planet; without one they run
 * straight into the upper atmosphere. Distances are not to scale.
 */
export const SolarWind: React.FC<{ readonly overlay: Of<"solarWind"> }> = ({
  overlay,
}) => {
  const { t, project, world, height } = useFilm();
  const density = Math.max(0, sampleTrack(overlay.density, t));
  const deflect = Math.min(1, Math.max(0, sampleTrack(overlay.deflect, t)));
  const sun = world.sun;
  const [e1, e2] = basis(sun);
  const unit = height / 1920;

  const position = (index: number, time: number): Vec3 | null => {
    const angle = random(`sw-a-${index}`) * Math.PI * 2;
    const rho0 = Math.sqrt(random(`sw-r-${index}`)) * 5.2;
    const speed = 2.6 + random(`sw-s-${index}`) * 1.2;
    const span = 26;
    const z =
      14 -
      ((((random(`sw-z-${index}`) * span + time * speed) % span) + span) %
        span);
    const mp = z < STANDOFF ? Math.sqrt(1.2 * STANDOFF * (STANDOFF - z)) : 0;
    const rho = Math.sqrt(rho0 * rho0 + deflect * mp * mp);
    const p = add(
      scale(sun, z),
      add(scale(e1, rho * Math.cos(angle)), scale(e2, rho * Math.sin(angle))),
    );
    // Absorbed where it meets the upper atmosphere.
    if (Math.hypot(p[0], p[1], p[2]) < 1.03 || (z < 0 && rho < 1.0)) {
      return null;
    }
    return p;
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    if (density <= 0) {
      return;
    }
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < overlay.count; i++) {
      const head = position(i, t);
      const tail = position(i, t - 0.1);
      if (!head || !tail) {
        continue;
      }
      const a = project(head);
      const b = project(tail);
      if (!a.visible || !b.visible || a.depth < 0.1) {
        continue;
      }
      const length = Math.hypot(a.x - b.x, a.y - b.y);
      if (length > 260 * unit) {
        continue;
      }
      const near = Math.min(1.5, 3.2 / Math.max(a.depth, 0.5));
      const alpha =
        density * (0.3 + 0.6 * random(`sw-b-${i}`)) * Math.min(1, near);
      // A soft wide stroke under a fine bright one: a streak of light, not
      // a hairline.
      for (const [width, strength] of [
        [4.2, 0.22],
        [1.5, 1],
      ] as const) {
        ctx.strokeStyle = `rgba(255, 210, 150, ${Math.min(1, alpha * strength)})`;
        ctx.lineWidth = Math.max(1, width * Math.max(0.7, near) * unit);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(a.x, a.y);
        ctx.stroke();
      }
    }
  };
  return <Canvas draw={draw} />;
};

/** Satellites as sunlit points on their orbits. */
export const Satellites: React.FC<{ readonly overlay: Of<"satellites"> }> = ({
  overlay,
}) => {
  const { t, project, world, height } = useFilm();
  const amount = Math.min(1, Math.max(0, sampleTrack(overlay.amount, t)));
  const stress = Math.min(1, Math.max(0, sampleTrack(overlay.stress, t)));
  const unit = height / 1920;

  const draw = (ctx: CanvasRenderingContext2D) => {
    if (amount <= 0) {
      return;
    }
    ctx.globalCompositeOperation = "lighter";
    overlay.orbits.forEach((orbit, orbitIndex) => {
      const inc = orbit.inclination * DEG;
      const node = orbit.node * DEG;
      const at = (angle: number): Vec3 => {
        const x = Math.cos(angle);
        const y = Math.sin(angle);
        // In the orbital plane, then tilted and turned about the pole.
        const px = x;
        const py = y * Math.sin(inc);
        const pz = -y * Math.cos(inc);
        return [
          orbit.radius * (px * Math.cos(node) + pz * Math.sin(node)),
          orbit.radius * py,
          orbit.radius * (-px * Math.sin(node) + pz * Math.cos(node)),
        ];
      };
      if (orbit.trail) {
        ctx.lineWidth = 1.2 * unit;
        let previous: { x: number; y: number; ok: boolean } | null = null;
        for (let i = 0; i <= 180; i++) {
          const p = project(at((i / 180) * Math.PI * 2));
          const current = { x: p.x, y: p.y, ok: p.visible && p.depth > 0.05 };
          if (previous?.ok && current.ok) {
            ctx.strokeStyle = `rgba(160, 200, 255, ${0.13 * amount})`;
            ctx.beginPath();
            ctx.moveTo(previous.x, previous.y);
            ctx.lineTo(current.x, current.y);
            ctx.stroke();
          }
          previous = current;
        }
      }
      for (let k = 0; k < orbit.count; k++) {
        const id = `sat-${orbitIndex}-${k}`;
        const angle =
          ((k + random(`${id}-p`) * 0.3) / orbit.count) * Math.PI * 2 +
          (t / orbit.period) * Math.PI * 2;
        const point = at(angle);
        const p = project(point);
        if (!p.visible || p.depth < 0.05) {
          continue;
        }
        // In the planet's shadow a satellite is dark.
        const along = dot(point, world.sun);
        const miss = Math.hypot(
          point[0] - world.sun[0] * along,
          point[1] - world.sun[1] * along,
          point[2] - world.sun[2] * along,
        );
        // In the planet's shadow a real satellite is dark; here it stays as a
        // dimmer marker, because the layer is a labelled visualisation.
        const lit = along > 0 || miss > 1 ? 1 : 0.6;
        const faulty = random(`${id}-f`) < stress;
        const flicker = faulty
          ? 0.25 + 0.75 * (random(`${id}-${Math.floor(t * 9)}`) > 0.45 ? 1 : 0)
          : 1;
        const size = Math.max(1.8, (7.5 / Math.max(p.depth, 0.6)) * unit);
        const alpha = amount * lit * flicker;
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * 4);
        const tone = faulty ? "255, 150, 90" : "235, 244, 255";
        glow.addColorStop(0, `rgba(${tone}, ${0.95 * alpha})`);
        glow.addColorStop(0.25, `rgba(${tone}, ${0.35 * alpha})`);
        glow.addColorStop(1, `rgba(${tone}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  };
  return <Canvas draw={draw} />;
};
