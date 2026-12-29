import { fitText } from "@remotion/layout-utils";
import { zColor } from "@remotion/zod-types";
import type React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { z } from "zod";
import { softGlow, withAlpha } from "../../engine/color";
import { DepthParallax } from "../../engine/components/DepthParallax";
import { Grain, Vignette } from "../../engine/components/Grain";
import { LightRays } from "../../engine/components/LightRays";
import { FONT_FAMILY, FONT_STACK, FontGate } from "../../engine/fonts";
import { DISPLAY_TRACKING, LAYERS_DIR, STILLS } from "./shared";

export const whatIf200CoverSchema = z.object({
  series: z.string(),
  episode: z.string(),
  before: z.string(),
  number: z.string(),
  after: z.string(),
  disclaimer: z.string(),
  night: zColor(),
  ice: zColor(),
  gold: zColor(),
});

/**
 * Reels cover. Instagram crops covers to 3:4 in the profile grid and to 1:1
 * in some surfaces, so everything that matters sits in the central square.
 */
export const WhatIf200Cover: React.FC<z.infer<typeof whatIf200CoverSchema>> = ({
  series,
  episode,
  before,
  number,
  after,
  disclaimer,
  night,
  ice,
  gold,
}) => {
  const { width, height } = useVideoConfig();
  const cy = height / 2;
  const after_ = fitText({
    text: after,
    withinWidth: 860,
    fontFamily: FONT_FAMILY,
    fontWeight: 700,
    letterSpacing: DISPLAY_TRACKING,
  }).fontSize;
  const afterSize = Math.min(118, after_);

  return (
    <FontGate>
      <AbsoluteFill
        lang="tr"
        style={{
          backgroundColor: "#000",
          color: ice,
          fontFamily: FONT_STACK,
          textRendering: "geometricPrecision",
          WebkitFontSmoothing: "antialiased",
        }}
      >
        <DepthParallax
          dir={LAYERS_DIR}
          layers={STILLS.earth.layers}
          camera={{ x: 0, y: 0, zoom: 1.1, roll: -1 }}
        />
        <LightRays
          x={896}
          y={574}
          color={gold}
          intensity={0.45}
          angle={232}
          spread={130}
          reach={1500}
        />
        <AbsoluteFill
          style={{
            backgroundImage: softGlow(gold, 0.4, 896, 574, 520),
            mixBlendMode: "screen",
          }}
        />
        <AbsoluteFill
          style={{
            backgroundImage: `radial-gradient(ellipse 85% 34% at 50% ${cy}px, ${withAlpha(night, 0.92)} 0%, ${withAlpha(night, 0.6)} 60%, ${withAlpha(night, 0)} 100%)`,
          }}
        />

        <div
          style={{
            position: "absolute",
            left: 0,
            width,
            top: cy,
            translate: "0 -50%",
            textAlign: "center",
            lineHeight: 1,
          }}
        >
          <div
            style={{
              display: "inline-block",
              padding: "12px 26px 12px 30px",
              borderRadius: 999,
              border: `2px solid ${withAlpha(gold, 0.6)}`,
              backgroundColor: withAlpha(night, 0.5),
              fontSize: 28,
              fontWeight: 600,
              letterSpacing: "0.22em",
              color: gold,
            }}
          >
            {series} · {episode}
          </div>
          <div
            style={{
              marginTop: 54,
              fontSize: afterSize * 0.74,
              fontWeight: 500,
              letterSpacing: "-0.03em",
              color: withAlpha(ice, 0.88),
            }}
          >
            {before}
          </div>
          <div
            style={{
              marginTop: 4,
              fontSize: 400,
              fontWeight: 800,
              letterSpacing: "-0.05em",
              color: gold,
              textShadow: `0 0 110px ${withAlpha(gold, 0.55)}`,
            }}
          >
            {number}
          </div>
          <div
            style={{
              marginTop: 10,
              fontSize: afterSize,
              fontWeight: 700,
              letterSpacing: DISPLAY_TRACKING,
              lineHeight: 1.08,
              whiteSpace: "pre-line",
            }}
          >
            {after}
          </div>
          <div
            style={{
              marginTop: 50,
              fontSize: 24,
              fontWeight: 600,
              letterSpacing: "0.24em",
              color: withAlpha(ice, 0.7),
            }}
          >
            {disclaimer}
          </div>
        </div>

        <Vignette strength={0.55} />
        <Grain opacity={0.28} />
      </AbsoluteFill>
    </FontGate>
  );
};
