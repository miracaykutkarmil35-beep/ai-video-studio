import { fitText } from "@remotion/layout-utils";
import type React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { softGlow, withAlpha } from "../../../engine/color";
import { DepthParallax } from "../../../engine/components/DepthParallax";
import { LightRays } from "../../../engine/components/LightRays";
import {
  BlurFade,
  MaskRise,
  WeightBloom,
} from "../../../engine/components/Reveal";
import { EASE } from "../../../engine/easing";
import { REELS_SAFE } from "../../../engine/format";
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

/** The portrait and its question make way for the last one here. */
const TURN = 32.25;

/**
 * 28-35 s. The music thins out. A face that has seen a long life, and the
 * real question; then black, the question to the viewer, and the series
 * signature.
 */
export const FinaleScene: React.FC<{
  readonly startsAt: number;
  readonly copy: WhatIf200Props["finale"];
  readonly series: WhatIf200Props["series"];
  readonly number: string;
  readonly palette: Palette;
}> = ({ startsAt, copy, series, number, palette }) => {
  const { t, at, fps } = useClock(startsAt);
  const { width } = useVideoConfig();
  const left = REELS_SAFE.left;
  const inner = width - REELS_SAFE.left - REELS_SAFE.right;

  // --- Camera: a slow rise along the face -----------------------------------
  const move = span(t, 27.55, 33, EASE.linear);
  const camera = {
    x: lerp(8, -8, move),
    y: lerp(34, -18, move),
    zoom: 1.1,
  };
  const portrait =
    span(t, 27.8, 28.9, EASE.inOutSoft) *
    (1 - span(t, TURN, TURN + 0.55, EASE.inOutSoft));
  const partOne = 1 - span(t, TURN - 0.05, TURN + 0.35, EASE.inCubic);

  const question = Math.min(
    84,
    fitText({
      text: copy.question,
      withinWidth: 880,
      fontFamily: FONT_FAMILY,
      fontWeight: 700,
      letterSpacing: DISPLAY_TRACKING,
    }).fontSize,
  );
  const ask = Math.min(
    124,
    ...copy.ask.map(
      (line) =>
        fitText({
          text: line,
          withinWidth: 860,
          fontFamily: FONT_FAMILY,
          fontWeight: 700,
          letterSpacing: DISPLAY_TRACKING,
        }).fontSize,
    ),
  );
  const rule = span(t, 33.65, 34.5, EASE.outExpo);

  // The number inside the last question is set in gold.
  const withNumber = (line: string) => {
    const index = line.indexOf(number);
    if (index === -1) {
      return line;
    }
    return (
      <>
        {line.slice(0, index)}
        <span style={{ color: palette.gold }}>{number}</span>
        {line.slice(index + number.length)}
      </>
    );
  };

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <DepthParallax
        dir={LAYERS_DIR}
        layers={STILLS.elder.layers}
        camera={camera}
        strength={1.3}
        dolly={0.05}
        style={{ opacity: portrait * 0.9 }}
      />
      <LightRays
        x={-160}
        y={380}
        color={palette.gold}
        intensity={portrait * 0.34}
        angle={100}
        spread={64}
        reach={1900}
        seed={9}
      />
      {/* The coat falls into shadow, so the type has a quiet ground. */}
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 20%, rgba(0,0,0,0) 36%, rgba(0,0,0,0.88) 55%, rgba(0,0,0,0.96) 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: softGlow(
            palette.gold,
            0.1 * span(t, TURN + 0.2, 33.6, EASE.outCubic),
            width / 2,
            760,
            900,
          ),
        }}
      />

      {/* The real question */}
      <div
        style={{
          position: "absolute",
          left,
          width: inner,
          top: 1036,
          translate: "0 -50%",
          textAlign: "center",
          lineHeight: 1.16,
          opacity: partOne,
          color: palette.ice,
          textShadow: "0 2px 28px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,0.6)",
        }}
      >
        <div
          style={{
            fontSize: question * 0.78,
            letterSpacing: "-0.02em",
            color: withAlpha(palette.ice, 0.86),
          }}
        >
          <WeightBloom
            at={at(28.5)}
            duration={fps * 1.0}
            weightFrom={200}
            weightTo={450}
          >
            {copy.lead}
          </WeightBloom>
        </div>
        <div
          style={{
            marginTop: 10,
            fontSize: question,
            letterSpacing: DISPLAY_TRACKING,
          }}
        >
          <WeightBloom
            at={at(30.02)}
            duration={fps * 1.1}
            weightFrom={300}
            weightTo={700}
          >
            {copy.question}
          </WeightBloom>
        </div>
      </div>

      {/* To the viewer */}
      <div
        style={{
          position: "absolute",
          left,
          width: inner,
          top: 700,
          translate: "0 -50%",
          textAlign: "center",
          fontSize: ask,
          fontWeight: 700,
          lineHeight: 1.12,
          letterSpacing: DISPLAY_TRACKING,
          color: palette.ice,
        }}
      >
        <div>
          <MaskRise at={at(32.55)} duration={fps * 0.7}>
            {withNumber(copy.ask[0])}
          </MaskRise>
        </div>
        <div>
          <MaskRise at={at(33.0)} duration={fps * 0.7}>
            {withNumber(copy.ask[1])}
          </MaskRise>
        </div>
      </div>

      {/* Series signature */}
      <div
        style={{
          position: "absolute",
          left: width / 2,
          top: 936,
          width: 300 * rule,
          height: 2,
          translate: "-50% 0",
          backgroundColor: withAlpha(palette.gold, 0.9),
        }}
      />
      <div
        style={{
          position: "absolute",
          left,
          width: inner,
          top: 968,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: 34,
            fontWeight: 600,
            letterSpacing: "0.3em",
            marginRight: "-0.3em",
            color: palette.ice,
          }}
        >
          <BlurFade at={at(33.8)} duration={fps * 0.7} distance={18} blur={10}>
            {series.title}
          </BlurFade>
        </div>
        <div
          style={{
            marginTop: 16,
            fontSize: 26,
            fontWeight: 600,
            letterSpacing: "0.42em",
            marginRight: "-0.42em",
            color: palette.gold,
          }}
        >
          <BlurFade at={at(34.0)} duration={fps * 0.7} distance={18} blur={10}>
            {series.episode}
          </BlurFade>
        </div>
      </div>
    </AbsoluteFill>
  );
};
