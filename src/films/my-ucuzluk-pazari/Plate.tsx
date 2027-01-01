import type React from "react";
import type { MasterFilmPlan } from "../../studio/plan/schema";
import { type Film, FilmProvider } from "../../studio/film/context";
import { DepthPlate } from "../../studio/film/overlays/media";

type PlateOverlay = Extract<
  MasterFilmPlan["overlays"][number],
  { type: "plate" }
>;
type Track = PlateOverlay["zoom"];

const CENTRE = { zoom: 1, cx: 0.5, cy: 0.5 } as const;

export type PlateMove = {
  readonly zoom?: Track;
  readonly panX?: Track;
  readonly panY?: Track;
  readonly dolly?: Track;
  readonly heading?: readonly [number, number];
  readonly parallax?: number;
  readonly handheld?: number;
  readonly brightness?: number;
  readonly contrast?: number;
  readonly saturation?: number;
  readonly focus?: number;
  readonly blur?: number;
  readonly flutter?: number;
};

/** Which part of the picture fills the box: magnification and centre (0..1). */
export type PlateView = {
  readonly zoom: number;
  readonly cx: number;
  readonly cy: number;
};

/**
 * One of the shop's photographs as a 2.5D plate, framed inside a box.
 *
 * The studio's plate renderer takes its clock and canvas size from the film
 * context, so this hands it a context of its own: `t` is the shot's clock in
 * seconds and the tracks in `move` are keyed to it.
 *
 * Framing and camera travel are kept apart. In the renderer a pan is camera
 * travel: it slides near things against far ones, so a large pan used only
 * to choose a crop would bend the picture. Here the plate is drawn on a
 * `canvas` of its own (the whole photograph, or the box) and `view` places
 * that canvas in the box with a plain transform; `move` carries only the
 * small travel that gives the shot its depth.
 */
export const Plate: React.FC<{
  readonly id: string;
  readonly t: number;
  readonly box: readonly [number, number];
  readonly canvas?: readonly [number, number];
  readonly view?: PlateView;
  readonly move?: PlateMove;
  readonly style?: React.CSSProperties;
}> = ({ id, t, box, canvas = box, view = CENTRE, move = {}, style }) => {
  const [width, height] = canvas;
  const scale = Math.max(box[0] / width, box[1] / height) * view.zoom;
  const place = (centre: number, size: number, room: number) =>
    Math.min(0, Math.max(room - size, room / 2 - centre * size));
  const x = place(view.cx, width * scale, box[0]);
  const y = place(view.cy, height * scale, box[1]);
  const overlay: PlateOverlay = {
    type: "plate",
    from: 0,
    to: 1e6,
    image: `studio/plates/${id}.jpg`,
    depth: `studio/plates/${id}-depth.png`,
    opacity: [[0, 1]],
    zoom: move.zoom ?? [[0, 1]],
    panX: move.panX ?? [[0, 0]],
    panY: move.panY ?? [[0, 0]],
    parallax: move.parallax ?? 0.03,
    skyFlow: 0,
    twinkle: 0,
    aurora: [[0, 0]],
    brightness: move.brightness ?? 1,
    contrast: move.contrast ?? 1.04,
    saturation: move.saturation ?? 1.1,
    dolly: move.dolly ?? [[0, 0]],
    heading: [move.heading?.[0] ?? 0.5, move.heading?.[1] ?? 0.5],
    focus: [[0, move.focus ?? 0.5]],
    blur: move.blur ?? 0,
    haze: [[0, 0]],
    hazeColor: "#d9c9ae",
    rays: [[0, 0]],
    raysFrom: -0.6,
    depthMode: "displace",
    handheld: move.handheld ?? 0.25,
    flutter: move.flutter ?? 0,
    waterFrom: 0,
    water: 0,
  };
  // The renderer reads only the clock and the canvas size.
  const film = { t, fps: 30, width, height } as unknown as Film;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: box[0],
        height: box[1],
        overflow: "hidden",
        ...style,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width,
          height,
          transformOrigin: "0 0",
          transform: `translate(${x}px, ${y}px) scale(${scale})`,
        }}
      >
        <FilmProvider value={film}>
          <DepthPlate overlay={overlay} />
        </FilmProvider>
      </div>
    </div>
  );
};
