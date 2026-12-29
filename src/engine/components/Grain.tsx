import type React from "react";
import { useEffect, useState } from "react";
import {
  AbsoluteFill,
  random,
  useCurrentFrame,
  useDelayRender,
} from "remotion";

const TILE = 256;

const makeNoiseTile = (): string | null => {
  if (typeof document === "undefined") {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = TILE;
  canvas.height = TILE;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }
  const image = ctx.createImageData(TILE, TILE);
  for (let i = 0; i < TILE * TILE; i++) {
    // Triangular distribution centred on mid grey: fine, even film grain.
    const v = (random(`grain-a-${i}`) + random(`grain-b-${i}`)) * 0.5 * 255;
    image.data[i * 4] = v;
    image.data[i * 4 + 1] = v;
    image.data[i * 4 + 2] = v;
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
};

/**
 * Film grain. Blended with `overlay`, so pure black stays pure black while
 * gradients get dithered - this is what keeps dark glows from banding after
 * H.264 compression.
 */
export const Grain: React.FC<{ readonly opacity?: number }> = ({
  opacity = 0.5,
}) => {
  const frame = useCurrentFrame();
  const { delayRender, continueRender } = useDelayRender();
  const [tile, setTile] = useState<string | null>(null);
  const [handle] = useState(() => delayRender("Generating film grain"));

  // The tile is decoded before the first frame is captured, so the CSS
  // background below never paints empty.
  useEffect(() => {
    const url = makeNoiseTile();
    if (!url) {
      continueRender(handle);
      return;
    }
    const image = new Image();
    image.src = url;
    image
      .decode()
      .catch(() => undefined)
      .then(() => {
        setTile(url);
        continueRender(handle);
      });
  }, [handle, continueRender]);

  if (!tile) {
    return null;
  }
  const x = Math.floor(random(`grain-x-${frame}`) * TILE);
  const y = Math.floor(random(`grain-y-${frame}`) * TILE);

  return (
    <AbsoluteFill
      style={{
        // A generated, already decoded data URL: nothing to wait for.
        // eslint-disable-next-line @remotion/no-background-image
        backgroundImage: `url(${tile})`,
        backgroundSize: `${TILE}px ${TILE}px`,
        backgroundPosition: `${x}px ${y}px`,
        mixBlendMode: "overlay",
        opacity,
        pointerEvents: "none",
      }}
    />
  );
};

/** Soft lens vignette. */
export const Vignette: React.FC<{ readonly strength?: number }> = ({
  strength = 0.55,
}) => (
  <AbsoluteFill
    style={{
      backgroundImage: `radial-gradient(ellipse 85% 70% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,${strength}) 100%)`,
      pointerEvents: "none",
    }}
  />
);
