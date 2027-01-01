import type React from "react";
import { useLayoutEffect, useMemo, useRef } from "react";
import { random } from "remotion";
import type { PlanOverlay } from "../../plan/schema";
import { dot, fromLatLon, length, scale, sub } from "../../world/math";
import { buildRingProfile, ringDensityAt } from "../../world/ringProfile";
import { sampleTrack, trackSpeed } from "../../world/tracks";
import { span, useFilm } from "../context";

type Particle = {
  readonly radius: number;
  readonly delay: number;
  readonly height: number;
  readonly jitter: number;
  readonly size: number;
  readonly glow: number;
};

const easeOut = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

/**
 * A moon coming apart inside the Roche limit, and its debris shearing into
 * a ring. Each fragment keeps the angular speed of a circular orbit at its
 * own distance (Kepler: faster closer in), which is what smears the cloud
 * around the planet. Time is compressed - the real process takes far longer.
 *
 * Fragments settle on radii drawn from the same density profile the rendered
 * ring uses, so the debris hands over to the finished ring without a seam.
 */
export const RingParticles: React.FC<{
  readonly overlay: Extract<PlanOverlay, { type: "ringParticles" }>;
}> = ({ overlay }) => {
  const { t, plan, world, project, width, height } = useFilm();
  const canvas = useRef<HTMLCanvasElement>(null);
  const { tracks, ringSeed } = plan.world;

  const origin = useMemo(() => {
    const at = overlay.breakAt;
    return {
      radius: sampleTrack(tracks.moonDistance, at),
      lon: sampleTrack(tracks.moonLon, at),
      lat: sampleTrack(tracks.moonLat, at),
      // Degrees per second of the moon's own orbit when it breaks.
      speed: trackSpeed(tracks.moonLon, at),
      size: sampleTrack(tracks.moonRadius, at - 0.4),
      inner: sampleTrack(tracks.ringInner, overlay.to),
      outer: sampleTrack(tracks.ringOuter, overlay.to),
    };
  }, [overlay.breakAt, overlay.to, tracks]);

  const particles = useMemo(() => {
    const profile = buildRingProfile(ringSeed);
    const list: Particle[] = [];
    let attempt = 0;
    while (list.length < overlay.count && attempt < overlay.count * 40) {
      const u = random(`rp-u-${ringSeed}-${attempt}`);
      const keep = random(`rp-k-${ringSeed}-${attempt}`);
      attempt++;
      if (keep > ringDensityAt(profile, u) + 0.03) {
        continue;
      }
      const i = list.length;
      const big = random(`rp-b-${i}`) > 0.985;
      list.push({
        radius: origin.inner + u * (origin.outer - origin.inner),
        delay: random(`rp-d-${i}`) ** 1.6 * 1.3,
        height: (random(`rp-h-${i}`) - 0.5) * 2,
        jitter: (random(`rp-j-${i}`) - 0.5) * 2,
        size: big
          ? 2.6 + random(`rp-s-${i}`) * 2.6
          : 0.8 + random(`rp-s-${i}`) * 1.1,
        glow: 0.45 + random(`rp-g-${i}`) * 0.55,
      });
    }
    return list;
  }, [overlay.count, origin.inner, origin.outer, ringSeed]);

  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) {
      return;
    }
    ctx.clearRect(0, 0, width, height);
    const tau = t - overlay.breakAt;
    if (tau <= 0) {
      return;
    }
    const fade = 1 - span(t, overlay.fadeFrom, overlay.to);
    if (fade <= 0) {
      return;
    }
    ctx.globalCompositeOperation = "lighter";
    const focal = height / 2 / world.camera.tanHalfFov;
    const STEPS = 18;

    for (const particle of particles) {
      const age = tau - particle.delay;
      if (age <= 0) {
        continue;
      }
      // Radius relaxes from the moon's orbit to the fragment's own.
      const settle = (x: number) => easeOut(x / overlay.spread);
      const radiusAt = (x: number) =>
        origin.radius + (particle.radius - origin.radius) * settle(x);
      let lon = origin.lon + origin.speed * particle.delay;
      const dt = age / STEPS;
      for (let i = 0; i < STEPS; i++) {
        const r = radiusAt((i + 0.5) * dt);
        // Relative to the moon's own motion, the shear is time-compressed.
        lon +=
          origin.speed *
          (1 + ((r / origin.radius) ** -1.5 - 1) * overlay.shear) *
          dt;
      }
      const r = radiusAt(age);
      const scatter = Math.exp(-age / 1.1);
      const point = fromLatLon(
        origin.lat * scatter + particle.height * origin.size * 26 * scatter,
        lon + particle.jitter * origin.size * 22 * scatter,
        r + particle.jitter * origin.size * 0.8 * scatter,
      );
      const p = project(point);
      if (
        !p.visible ||
        p.x < -20 ||
        p.x > width + 20 ||
        p.y < -20 ||
        p.y > height + 20
      ) {
        continue;
      }
      // In the planet's shadow the debris goes dark.
      const along = dot(point, world.sun);
      const lit =
        along < 0 && length(sub(point, scale(world.sun, along))) < 1 ? 0.06 : 1;
      const size = Math.max(1.1, (particle.size * focal * 0.0042) / p.depth);
      const alpha =
        Math.min(1, age / 0.25) *
        fade *
        lit *
        particle.glow *
        (size > 4 ? 0.85 : 0.78);
      ctx.fillStyle = `rgba(236, 232, 222, ${alpha.toFixed(3)})`;
      if (size < 2.2) {
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [t, particles, overlay, origin, project, world, width, height]);

  return (
    <canvas
      ref={canvas}
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0 }}
    />
  );
};
