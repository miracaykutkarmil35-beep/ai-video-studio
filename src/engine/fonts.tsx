import { loadFont } from "@remotion/fonts";
import type React from "react";
import { useEffect, useState } from "react";
import { staticFile, useDelayRender } from "remotion";

/**
 * Inter (SIL Open Font License) ships with the repo, so renders never depend
 * on a font CDN. The variable file covers weights 100-900, the optical size
 * axis (large text automatically gets the Display cut) and the full Turkish
 * alphabet.
 */
export const FONT_FAMILY = "Inter Variable";

export const FONT_STACK = `"${FONT_FAMILY}", "Inter", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif`;

let fontPromise: Promise<void> | null = null;

const loadStudioFonts = (): Promise<void> => {
  if (!fontPromise) {
    fontPromise = loadFont({
      family: FONT_FAMILY,
      url: staticFile("fonts/InterVariable.woff2"),
      weight: "100 900",
      style: "normal",
    });
  }
  return fontPromise;
};

/**
 * Blocks rendering and mounting of children until the studio fonts are ready.
 * Everything below it may measure text synchronously.
 */
export const FontGate: React.FC<{ readonly children: React.ReactNode }> = ({
  children,
}) => {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("Loading studio fonts"));

  useEffect(() => {
    loadStudioFonts()
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch((err) => cancelRender(err));
  }, [handle, continueRender, cancelRender]);

  return ready ? <>{children}</> : null;
};
