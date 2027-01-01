import type React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";

export type DepthLayer = {
  readonly src: string;
  /** Pre-blurred copy of the layer, used for depth of field. */
  readonly blurSrc?: string;
  /** 0 = farthest, 1 = nearest. */
  readonly depth: number;
};

export type DepthCamera = {
  /** Truck (px). Positive moves the camera right, so the scene slides left. */
  readonly x: number;
  /** Pedestal (px). Positive moves the camera down. */
  readonly y: number;
  /** 1 = the still fills the frame exactly. Keep above 1 when moving. */
  readonly zoom: number;
  /** Roll in degrees. */
  readonly roll?: number;
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * 2.5D still: a photo cut into depth slices (see
 * `scripts/build-depth-layers.py`) that slide and scale against each other
 * as a virtual camera moves, like a multiplane animation stand.
 *
 * Near slices travel further and grow faster than far ones. With `aperture`
 * above zero, slices away from the `focus` depth dissolve into their
 * pre-blurred copies - a rack focus without a single CSS blur filter.
 */
export const DepthParallax: React.FC<{
  /** Folder below `public/` that holds the layer files. */
  readonly dir: string;
  readonly layers: readonly DepthLayer[];
  readonly camera: DepthCamera;
  /** Extra travel of the nearest slice relative to the farthest (1 = 2x). */
  readonly strength?: number;
  /** Extra zoom of the nearest slice, e.g. 0.05 = 5 % (a dolly, not a zoom). */
  readonly dolly?: number;
  /** Depth that is in focus, 0..1. */
  readonly focus?: number;
  /** 0 = everything sharp. 2 = half a depth range away is fully defocused. */
  readonly aperture?: number;
  /** Extra defocus on every slice, 0..1. Takes the whole still out of focus. */
  readonly haze?: number;
  readonly style?: React.CSSProperties;
}> = ({
  dir,
  layers,
  camera,
  strength = 1,
  dolly = 0.05,
  focus = 0,
  aperture = 0,
  haze = 0,
  style,
}) => {
  return (
    <AbsoluteFill style={style}>
      {layers.map((layer) => {
        const travel = 1 + layer.depth * strength;
        const scale = camera.zoom * (1 + layer.depth * dolly);
        const defocus =
          layer.blurSrc && (aperture > 0 || haze > 0)
            ? clamp01(Math.abs(layer.depth - focus) * aperture + haze)
            : 0;
        const layerStyle: React.CSSProperties = {
          position: "absolute",
          left: 0,
          top: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          translate: `${(-camera.x * travel).toFixed(3)}px ${(-camera.y * travel).toFixed(3)}px`,
          scale: scale.toFixed(5),
          rotate: camera.roll ? `${camera.roll.toFixed(4)}deg` : undefined,
        };
        return (
          <AbsoluteFill key={layer.src}>
            {defocus < 0.999 ? (
              <Img src={staticFile(`${dir}/${layer.src}`)} style={layerStyle} />
            ) : null}
            {defocus > 0.001 && layer.blurSrc ? (
              <Img
                src={staticFile(`${dir}/${layer.blurSrc}`)}
                style={{ ...layerStyle, opacity: defocus }}
              />
            ) : null}
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};
