import type React from "react";
import { withAlpha } from "../../../engine/color";
import { EASE } from "../../../engine/easing";
import type { PlanOverlay } from "../../plan/schema";
import { fromLatLon, type Vec3 } from "../../world/math";
import { presence, span, useFilm } from "../context";
import { Plate } from "./text";

type Of<T extends PlanOverlay["type"]> = Extract<PlanOverlay, { type: T }>;

const LabelText: React.FC<{
  readonly title: string;
  readonly detail?: string;
  readonly align: "left" | "right";
  readonly reveal: number;
}> = ({ title, detail, align, reveal }) => {
  const { plan } = useFilm();
  const { palette } = plan.visualBible;
  return (
    <div
      style={{
        textAlign: align,
        whiteSpace: "nowrap",
        opacity: reveal,
        translate: `${((1 - reveal) * (align === "left" ? -14 : 14)).toFixed(2)}px 0`,
        textShadow: `0 2px 4px ${withAlpha(palette.night, 0.8)}, 0 0 22px ${withAlpha(palette.night, 0.85)}`,
      }}
    >
      <div
        style={{
          fontSize: 30,
          fontWeight: 700,
          letterSpacing: "0.14em",
          color: palette.accent,
        }}
      >
        {title}
      </div>
      {detail ? (
        <div
          style={{
            marginTop: 6,
            fontSize: 27,
            fontWeight: 520,
            color: withAlpha(palette.ice, 0.92),
          }}
        >
          {detail}
        </div>
      ) : null}
    </div>
  );
};

/** Label, leader line and anchor dot for a point given in pixels. */
const Callout: React.FC<{
  readonly x: number;
  readonly y: number;
  readonly offset: readonly [number, number];
  readonly title: string;
  readonly detail?: string;
  readonly from: number;
  readonly to: number;
  readonly dim?: number;
}> = ({ x, y, offset, title, detail, from, to, dim = 1 }) => {
  const { t, plan, width, height } = useFilm();
  const { palette } = plan.visualBible;
  const { exit } = presence(t, from, to, 0.6, 0.4);
  const dot = span(t, from, from + 0.45, EASE.overshoot);
  const line = span(t, from + 0.15, from + 0.7, EASE.outExpo);
  const text = span(t, from + 0.4, from + 1.0, EASE.outExpo);
  const lx = x + offset[0];
  const ly = y + offset[1];
  const align = offset[0] >= 0 ? "left" : "right";
  const pulse = 1 + (0.9 * ((t - from) % 1.6)) / 1.6;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: (1 - exit) * dim }}>
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        <line
          x1={x}
          y1={y}
          x2={x + offset[0] * line}
          y2={y + offset[1] * line}
          stroke={withAlpha(palette.ice, 0.75)}
          strokeWidth={2}
        />
        <circle
          cx={x}
          cy={y}
          r={9 * pulse * dot}
          fill="none"
          stroke={withAlpha(palette.accent, 0.8 * (2 - pulse))}
          strokeWidth={2}
        />
        <circle cx={x} cy={y} r={6 * dot} fill={palette.accent} />
      </svg>
      <div
        style={{
          position: "absolute",
          left: align === "left" ? lx + 14 : undefined,
          right: align === "right" ? width - lx + 14 : undefined,
          top: ly,
          translate: "0 -50%",
        }}
      >
        <LabelText title={title} detail={detail} align={align} reveal={text} />
      </div>
    </div>
  );
};

/** A label pinned to a place in the world. It follows the camera. */
export const AnchorLabel: React.FC<{ readonly overlay: Of<"anchorLabel"> }> = ({
  overlay,
}) => {
  const { project } = useFilm();
  const { anchor } = overlay;
  const point: Vec3 =
    "ringRadius" in anchor
      ? fromLatLon(0, anchor.lon, anchor.ringRadius)
      : fromLatLon(anchor.lat, anchor.lon, 1 + anchor.alt);
  const p = project(point);
  if (p.depth <= 0) {
    return null;
  }
  return (
    <Callout
      x={p.x}
      y={p.y}
      offset={overlay.offset}
      title={overlay.title}
      detail={overlay.detail}
      from={overlay.from}
      to={overlay.to}
      dim={p.visible ? 1 : 0.35}
    />
  );
};

/** Splits a projected polyline into runs that are in front of the planet. */
const runs = (
  points: readonly { x: number; y: number; ok: boolean }[],
  want: boolean,
) => {
  const out: string[] = [];
  let current: string[] = [];
  for (const p of points) {
    if (p.ok === want) {
      current.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    } else if (current.length) {
      out.push(current.join(" "));
      current = [];
    }
  }
  if (current.length) {
    out.push(current.join(" "));
  }
  return out.filter((r) => r.includes(" "));
};

/** A circle in the planet's equatorial plane: an orbit, a limit. */
export const OrbitCircle: React.FC<{ readonly overlay: Of<"orbitCircle"> }> = ({
  overlay,
}) => {
  const { t, plan, project, width, height } = useFilm();
  const { palette } = plan.visualBible;
  const { exit } = presence(t, overlay.from, overlay.to, 0.6, 0.6);
  const draw = span(t, overlay.from, overlay.from + 1.5, EASE.inOutSoft);
  const STEPS = 240;
  const points: { x: number; y: number; ok: boolean }[] = [];
  const last = Math.floor(STEPS * draw);
  for (let i = 0; i <= last; i++) {
    // Draw outwards in both directions from the label.
    const side = i % 2 === 0 ? 1 : -1;
    const lon = overlay.labelLon + side * (i / STEPS) * 180;
    const p = project(fromLatLon(0, lon, overlay.radius));
    const item = { x: p.x, y: p.y, ok: p.visible && p.depth > 0.05 };
    if (side === 1) {
      points.push(item);
    } else {
      points.unshift(item);
    }
  }
  const label = project(fromLatLon(0, overlay.labelLon, overlay.radius));
  return (
    <>
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, opacity: 1 - exit }}
      >
        {runs(points, true).map((d, i) => (
          <polyline
            key={`v${i}`}
            points={d}
            fill="none"
            stroke={withAlpha(palette.accent, 0.95)}
            strokeWidth={3}
            strokeDasharray="14 12"
            strokeLinecap="round"
          />
        ))}
        {runs(points, false).map((d, i) => (
          <polyline
            key={`h${i}`}
            points={d}
            fill="none"
            stroke={withAlpha(palette.accent, 0.22)}
            strokeWidth={2}
            strokeDasharray="6 14"
          />
        ))}
      </svg>
      {label.depth > 0 ? (
        <Callout
          x={label.x}
          y={label.y}
          offset={overlay.offset}
          title={overlay.title}
          detail={overlay.detail}
          from={overlay.from + 0.5}
          to={overlay.to}
        />
      ) : null}
    </>
  );
};

/** Highlights the belt of latitudes around the equator. */
export const LatitudeBand: React.FC<{
  readonly overlay: Of<"latitudeBand">;
}> = ({ overlay }) => {
  const { t, plan, world, project, width, height } = useFilm();
  const { palette } = plan.visualBible;
  const { enter, exit } = presence(t, overlay.from, overlay.to, 0.8, 0.5);
  const grow = span(t, overlay.from, overlay.from + 1.1, EASE.outExpo);

  // The visible part of each parallel, sampled starting behind the planet so
  // the part facing the camera is one unbroken run.
  const visibleRun = (lat: number) => {
    const points: { x: number; y: number }[] = [];
    for (let i = 0; i <= 240; i++) {
      const lon = world.camera.lon + 180 + (i / 240) * 360;
      const p = project(fromLatLon(lat, lon, 1.003));
      if (p.visible) {
        points.push({ x: p.x, y: p.y });
      }
    }
    return points;
  };
  const half = overlay.lat * grow;
  const parallels: { x: number; y: number }[][] = [];
  for (let i = 0; i <= 12; i++) {
    parallels.push(visibleRun(half - (i / 12) * 2 * half));
  }
  const usable = parallels.filter((run) => run.length > 1);
  // Belt outline: northern edge, down the limb, southern edge, up the limb.
  const outline =
    usable.length > 1
      ? [
          ...usable[0],
          ...usable.slice(1, -1).map((run) => run[run.length - 1]),
          ...[...usable[usable.length - 1]].reverse(),
          ...usable
            .slice(1, -1)
            .reverse()
            .map((run) => run[0]),
        ]
      : [];
  const path = (points: readonly { x: number; y: number }[]) =>
    points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <>
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, opacity: 1 - exit }}
      >
        {outline.length > 2 ? (
          <polygon
            points={path(outline)}
            fill={withAlpha(palette.accent, 0.26 * enter)}
          />
        ) : null}
        {usable.length > 1
          ? [usable[0], usable[usable.length - 1]].map((run, i) => (
              <polyline
                key={i}
                points={path(run)}
                fill="none"
                stroke={withAlpha(palette.accent, 0.95)}
                strokeWidth={3.5}
                strokeLinecap="round"
              />
            ))
          : null}
      </svg>
      <div
        style={{
          position: "absolute",
          left: 90,
          right: 90,
          top: overlay.y,
          opacity: enter * (1 - exit),
          translate: `0 ${((1 - enter) * 18).toFixed(2)}px`,
        }}
      >
        <Plate night={palette.night} strength={0.5} />
        <div style={{ position: "relative" }}>
          <LabelText
            title={overlay.title}
            detail={overlay.detail}
            align="left"
            reveal={1}
          />
        </div>
      </div>
    </>
  );
};
