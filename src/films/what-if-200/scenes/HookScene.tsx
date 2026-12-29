import { fitText, measureText } from "@remotion/layout-utils";
import type React from "react";
import { AbsoluteFill, interpolate, spring, useVideoConfig } from "remotion";
import { softGlow, withAlpha } from "../../../engine/color";
import { DepthParallax } from "../../../engine/components/DepthParallax";
import { LightRays } from "../../../engine/components/LightRays";
import { MaskRise } from "../../../engine/components/Reveal";
import { EASE } from "../../../engine/easing";
import { FONT_FAMILY } from "../../../engine/fonts";
import type { Palette, WhatIf200Props } from "../schema";
import {
  DISPLAY_TRACKING,
  LAYERS_DIR,
  lerp,
  span,
  STILLS,
  useClock,
} from "../shared";

const NUMBER_TRACKING = "-0.05em";
/** Where the sun sits in the Earth still, in frame pixels. */
const SUN = { x: 896, y: 574 };
const CENTRE_Y = 730;
const HIT = 0.4;

/**
 * 0-4 s. Earth from orbit; on the bass hit the number lands, then shrinks
 * into its place in the question.
 */
export const HookScene: React.FC<{
  readonly startsAt: number;
  readonly copy: WhatIf200Props["hook"];
  readonly palette: Palette;
}> = ({ startsAt, copy, palette }) => {
  const { t, at, fps } = useClock(startsAt);
  const { width } = useVideoConfig();
  const cx = width / 2;

  // --- Camera: a slow orbital drift, with a jolt on the hit ----------------
  const drift = span(t, 0, 4.3, EASE.outCubic);
  const jolt = t >= HIT ? Math.exp(-(t - HIT) * 7) : 0;
  const camera = {
    x: lerp(-20, 12, drift),
    y: lerp(26, -8, drift),
    zoom: lerp(1.2, 1.09, drift) + jolt * 0.03,
    roll: lerp(-2.4, 0, drift),
  };

  // --- Type metrics --------------------------------------------------------
  const size = Math.min(
    132,
    fitText({
      text: copy.after,
      withinWidth: 860,
      fontFamily: FONT_FAMILY,
      fontWeight: 700,
      letterSpacing: DISPLAY_TRACKING,
    }).fontSize,
  );
  const big = Math.min(
    470,
    fitText({
      text: copy.number,
      withinWidth: 800,
      fontFamily: FONT_FAMILY,
      fontWeight: 800,
      letterSpacing: NUMBER_TRACKING,
    }).fontSize,
  );
  const lineHeight = size * 1.14;
  const numberWidth = measureText({
    text: copy.number,
    fontFamily: FONT_FAMILY,
    fontSize: size,
    fontWeight: 800,
    letterSpacing: NUMBER_TRACKING,
  }).width;
  const unitWidth = measureText({
    text: copy.unit,
    fontFamily: FONT_FAMILY,
    fontSize: size,
    fontWeight: 700,
    letterSpacing: DISPLAY_TRACKING,
  }).width;
  const gap = size * 0.24;
  const rowWidth = numberWidth + gap + unitWidth;
  // Where the number comes to rest inside the sentence.
  const slot = { x: cx - rowWidth / 2 + numberWidth / 2, y: CENTRE_Y };

  // --- The number ----------------------------------------------------------
  const land = spring({
    frame: (t - HIT) * fps,
    fps,
    config: { damping: 15, stiffness: 150, mass: 0.9 },
  });
  const morph = span(t, 1.45, 2.15, EASE.inOutCine);
  const numberScale =
    lerp(1.5, 1, land) *
    interpolate(morph, [0, 1], [1, size / big], {
      output: "perceptual-scale",
    });
  const sharpen = (1 - span(t, HIT, HIT + 0.3, EASE.outCubic)) * 26;
  const numberX = lerp(cx, slot.x, morph);
  const numberY = lerp(CENTRE_Y - 10, slot.y, morph);

  const textOut = 1 - span(t, 3.62, 3.95, EASE.inCubic);
  const flash = t >= HIT ? Math.exp(-(t - HIT) * 5.5) : 0;
  const reveal = interpolate(t, [0, HIT, HIT + 0.12], [0.32, 0.5, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dim = interpolate(t, [HIT + 0.1, 1.1, 1.7, 2.5], [0, 0.34, 0.34, 0.5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <DepthParallax
        dir={LAYERS_DIR}
        layers={STILLS.earth.layers}
        camera={camera}
        strength={1.1}
        dolly={0.07}
        style={{ opacity: reveal }}
      />
      <LightRays
        x={SUN.x - camera.x}
        y={SUN.y - camera.y}
        color={palette.gold}
        intensity={0.32 + flash * 0.5}
        angle={232}
        spread={130}
        reach={1500}
      />
      <AbsoluteFill
        style={{
          backgroundImage: softGlow(
            palette.gold,
            0.3 + flash * 0.35,
            SUN.x - camera.x,
            SUN.y - camera.y,
            420 + flash * 260,
          ),
          mixBlendMode: "screen",
        }}
      />
      {/* Darkens the planet behind the type. */}
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(ellipse 80% 42% at 50% ${CENTRE_Y}px, ${withAlpha(palette.night, 0.9)} 0%, ${withAlpha(palette.night, 0.55)} 55%, ${withAlpha(palette.night, 0)} 100%)`,
          opacity: dim * 1.6,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundColor: palette.ice,
          opacity: flash * 0.22,
          mixBlendMode: "screen",
        }}
      />

      <AbsoluteFill style={{ opacity: textOut }}>
        {/* Line 1 */}
        <div
          style={{
            position: "absolute",
            left: 0,
            width,
            top: CENTRE_Y - lineHeight,
            translate: "0 -50%",
            textAlign: "center",
            fontSize: size * 0.78,
            fontWeight: 500,
            letterSpacing: "-0.03em",
            lineHeight: 1,
            color: withAlpha(palette.ice, 0.82),
          }}
        >
          <MaskRise at={at(2.02)} duration={fps * 0.6}>
            {copy.before}
          </MaskRise>
        </div>

        {/* The number: lands huge, then takes its place in line 2. */}
        <div
          style={{
            position: "absolute",
            left: numberX,
            top: numberY,
            translate: "-50% -50%",
            scale: String(numberScale),
            fontSize: big,
            fontWeight: 800,
            letterSpacing: NUMBER_TRACKING,
            lineHeight: 1,
            whiteSpace: "nowrap",
            fontVariantNumeric: "tabular-nums",
            color: palette.gold,
            textShadow: `0 0 ${lerp(120, 40, morph).toFixed(0)}px ${withAlpha(palette.gold, 0.45 + flash * 0.4)}`,
            filter: sharpen > 0.1 ? `blur(${sharpen.toFixed(2)}px)` : undefined,
            visibility: t < HIT ? "hidden" : "visible",
          }}
        >
          {Array.from(copy.number).map((digit, i) => (
            <MaskRise
              key={i}
              at={at(HIT) + i * fps * 0.045}
              duration={fps * 0.5}
              tilt={0}
            >
              {digit}
            </MaskRise>
          ))}
        </div>

        {/* Line 2, right of the number */}
        <div
          style={{
            position: "absolute",
            left: slot.x + numberWidth / 2 + gap,
            top: CENTRE_Y,
            translate: "0 -50%",
            fontSize: size,
            fontWeight: 700,
            letterSpacing: DISPLAY_TRACKING,
            lineHeight: 1,
            color: palette.ice,
          }}
        >
          <MaskRise at={at(2.1)} duration={fps * 0.6}>
            {copy.unit}
          </MaskRise>
        </div>

        {/* Line 3 */}
        <div
          style={{
            position: "absolute",
            left: 0,
            width,
            top: CENTRE_Y + lineHeight,
            translate: "0 -50%",
            textAlign: "center",
            fontSize: size,
            fontWeight: 700,
            letterSpacing: DISPLAY_TRACKING,
            lineHeight: 1,
            color: palette.ice,
          }}
        >
          <MaskRise at={at(2.24)} duration={fps * 0.65}>
            {copy.after}
          </MaskRise>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
