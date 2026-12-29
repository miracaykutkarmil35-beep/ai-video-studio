import type React from "react";
import { useMemo } from "react";
import { random } from "remotion";
import type { PlanOverlay } from "../../plan/schema";
import { cross, dot, normalize, type Vec3 } from "../../world/math";
import { lerp, span, useFilm } from "../context";

const WIDTH = 2600;
const DEPTH = 900;
/** The artwork is drawn small and scaled up to fill the frame. */
const SCALE = 1.55;

const mixColor = (night: string, day: string, p: number) => {
  const parse = (hex: string) => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
  const a = parse(night);
  const b = parse(day);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], p))).join(",")})`;
};

/** A ridge line from layered value noise, as an SVG path closed downwards. */
const ridge = (
  seed: string,
  base: number,
  amplitude: number,
  detail: number,
) => {
  const noise = (x: number, scale: number, salt: string) => {
    const p = x / scale;
    const i = Math.floor(p);
    const f = p - i;
    const u = f * f * (3 - 2 * f);
    return lerp(
      random(`${seed}-${salt}-${i}`),
      random(`${seed}-${salt}-${i + 1}`),
      u,
    );
  };
  let d = `M0 ${DEPTH}`;
  for (let x = 0; x <= WIDTH; x += 8) {
    const h =
      noise(x, 420, "a") * 0.6 +
      noise(x, 150, "b") * 0.28 +
      noise(x, detail, "c") * 0.12;
    d += ` L${x} ${(-(base + h * amplitude)).toFixed(1)}`;
  }
  return `${d} L${WIDTH} ${DEPTH} Z`;
};

type Building = { x: number; w: number; h: number };

const mosque = (cx: number, size: number) => {
  // Central dome on a drum, half domes stepping down, slender minarets.
  const dome = (x: number, y: number, r: number) =>
    `M${x - r} ${y} A${r} ${r * 0.92} 0 0 1 ${x + r} ${y} Z`;
  const minaret = (x: number, h: number) => {
    const w = size * 0.035;
    return (
      `M${x - w} 0 L${x - w} ${-h * 0.62} L${x - w * 1.7} ${-h * 0.64} L${x - w * 1.7} ${-h * 0.68} ` +
      `L${x - w * 0.8} ${-h * 0.7} L${x - w * 0.8} ${-h * 0.86} L${x} ${-h} ` +
      `L${x + w * 0.8} ${-h * 0.86} L${x + w * 0.8} ${-h * 0.7} L${x + w * 1.7} ${-h * 0.68} ` +
      `L${x + w * 1.7} ${-h * 0.64} L${x + w} ${-h * 0.62} L${x + w} 0 Z`
    );
  };
  const body = `M${cx - size * 0.62} 0 L${cx - size * 0.62} ${-size * 0.22} L${cx + size * 0.62} ${-size * 0.22} L${cx + size * 0.62} 0 Z`;
  return [
    body,
    dome(cx, -size * 0.36, size * 0.3),
    `M${cx - size * 0.3} ${-size * 0.2} L${cx - size * 0.3} ${-size * 0.37} L${cx + size * 0.3} ${-size * 0.37} L${cx + size * 0.3} ${-size * 0.2} Z`,
    dome(cx - size * 0.36, -size * 0.2, size * 0.2),
    dome(cx + size * 0.36, -size * 0.2, size * 0.2),
    dome(cx - size * 0.58, -size * 0.12, size * 0.11),
    dome(cx + size * 0.58, -size * 0.12, size * 0.11),
    minaret(cx - size * 0.74, size * 0.98),
    minaret(cx + size * 0.74, size * 0.98),
    minaret(cx - size * 0.5, size * 0.8),
    minaret(cx + size * 0.5, size * 0.8),
  ].join(" ");
};

/**
 * The ground, when the camera lands: layered silhouettes sitting exactly on
 * the true horizon of the 3D world, so sky and land read as one place.
 * The skyline is drawn here, procedurally - it is a stylised old-city
 * silhouette, not a depiction of real buildings.
 */
export const Foreground: React.FC<{
  readonly overlay: Extract<PlanOverlay, { type: "foreground" }>;
}> = ({ overlay }) => {
  const { t, world, width, height } = useFilm();
  const { camera, daylight } = world;

  const art = useMemo(() => {
    const seed = overlay.seed;
    const buildings: Building[] = [];
    let x = 0;
    let i = 0;
    while (x < WIDTH) {
      const w = 26 + random(`${seed}-bw-${i}`) * 54;
      const h = 20 + random(`${seed}-bh-${i}`) ** 2 * 64;
      buildings.push({ x, w, h });
      x += w + random(`${seed}-bg-${i}`) * 6;
      i++;
    }
    const windows: { x: number; y: number; a: number }[] = [];
    for (let n = 0; n < 520; n++) {
      const b =
        buildings[Math.floor(random(`${seed}-wb-${n}`) * buildings.length)];
      windows.push({
        x: b.x + 4 + random(`${seed}-wx-${n}`) * (b.w - 8),
        y: -(4 + random(`${seed}-wy-${n}`) * Math.max(6, b.h - 8)),
        a: 0.35 + random(`${seed}-wa-${n}`) * 0.65,
      });
    }
    const trees: string[] = [];
    for (let n = 0; n < 46; n++) {
      const tx = random(`${seed}-tx-${n}`) * WIDTH;
      const th = 60 + random(`${seed}-th-${n}`) * 120;
      const tw = 11 + random(`${seed}-tw-${n}`) * 9;
      // Cypress: a narrow flame shape.
      trees.push(
        `M${tx - tw} 60 Q${tx - tw * 1.2} ${-th * 0.45} ${tx} ${-th} Q${tx + tw * 1.2} ${-th * 0.45} ${tx + tw} 60 Z`,
      );
    }
    return {
      far: ridge(`${seed}-far`, 26, 70, 40),
      mid: ridge(`${seed}-mid`, 6, 46, 30),
      near: ridge(`${seed}-near`, -150, 90, 60),
      buildings,
      windows,
      trees: trees.join(" "),
      mosques: [mosque(WIDTH * 0.39, 250), mosque(WIDTH * 0.63, 190)].join(" "),
    };
  }, [overlay.seed]);

  // How close to the ground the camera is: the land rises as it lands.
  const altitude = Math.log10(camera.altitude);
  const landed = 1 - span(altitude, -4.2, -2.4);
  const present =
    landed *
    span(t, overlay.from, overlay.from + 0.01) *
    (1 - span(t, overlay.to - 0.01, overlay.to));
  if (present <= 0.001) {
    return null;
  }

  // True horizon in pixels, from the camera of the 3D world.
  const pitch = Math.asin(
    Math.min(1, Math.max(-1, dot(camera.forward, camera.zenith))),
  );
  const pxPerUnit = height / 2 / camera.tanHalfFov;
  const horizon =
    height / 2 + Math.tan(pitch) * pxPerUnit - (camera.shift * height) / 2;
  // Compass bearing of the view, for panning the silhouette.
  const northPole: Vec3 = [0, 1, 0];
  const east = normalize(cross(northPole, camera.zenith));
  const north = cross(camera.zenith, east);
  const bearing = Math.atan2(
    dot(camera.forward, east),
    dot(camera.forward, north),
  );
  const pan = ((bearing - Math.PI + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const rollDeg =
    (Math.atan2(
      dot(camera.right, camera.zenith),
      dot(camera.up, camera.zenith),
    ) *
      180) /
    Math.PI;
  const dx = -pan * pxPerUnit;
  const sink = (1 - landed) * 900;

  const layer = (depth: number, extraY: number): React.CSSProperties => ({
    position: "absolute",
    left: width / 2 - (WIDTH * SCALE) / 2 + dx * depth,
    top: horizon - 400 * SCALE + extraY * SCALE + sink * (0.5 + depth),
    width: WIDTH * SCALE,
    height: (DEPTH + 400) * SCALE,
    overflow: "visible",
  });
  const day = daylight;
  const haze = mixColor("#0b1220", "#8fa3bf", day);
  const farFill = mixColor("#070c16", "#5f7391", day);
  const cityFill = mixColor("#04070d", "#2f3c50", day);
  const nearFill = mixColor("#020409", "#141c28", day);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: Math.min(1, present * 3),
        rotate: `${(-rollDeg).toFixed(3)}deg`,
      }}
    >
      <svg style={layer(1, 0)} viewBox={`0 -400 ${WIDTH} ${DEPTH + 400}`}>
        <path d={art.far} fill={farFill} />
      </svg>
      {/* Aerial haze between the hills and the city. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          width,
          top: horizon - 150 + sink,
          height: 200,
          background: `linear-gradient(to bottom, transparent, ${haze} 85%)`,
          opacity: 0.4 * landed,
        }}
      />
      <svg style={layer(1, 26)} viewBox={`0 -400 ${WIDTH} ${DEPTH + 400}`}>
        <path d={art.mid} fill={cityFill} />
        {art.buildings.map((b, i) => (
          <rect
            key={i}
            x={b.x}
            y={-b.h}
            width={b.w}
            height={b.h + 40}
            fill={cityFill}
          />
        ))}
        <path d={art.mosques} fill={cityFill} />
        <rect x={0} y={0} width={WIDTH} height={DEPTH} fill={cityFill} />
        <g opacity={(1 - day) * 0.95}>
          {art.windows.map((w, i) => (
            <rect
              key={i}
              x={w.x}
              y={w.y}
              width={2.6}
              height={3.4}
              fill={`rgba(255, 206, 128, ${w.a.toFixed(2)})`}
            />
          ))}
        </g>
      </svg>
      <svg style={layer(1.08, 60)} viewBox={`0 -400 ${WIDTH} ${DEPTH + 400}`}>
        <path d={art.near} fill={nearFill} />
        <path d={art.trees} fill={nearFill} transform="translate(0 150)" />
        <rect x={0} y={170} width={WIDTH} height={DEPTH} fill={nearFill} />
      </svg>
    </div>
  );
};
