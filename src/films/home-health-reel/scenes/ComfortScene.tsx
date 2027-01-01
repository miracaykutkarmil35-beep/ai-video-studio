import { fitText } from "@remotion/layout-utils";
import type React from "react";
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { withAlpha } from "../../../engine/color";
import { BlurFade } from "../../../engine/components/Reveal";
import { EASE, ease } from "../../../engine/easing";
import { FONT_FAMILY } from "../../../engine/fonts";
import { REELS_SAFE, safeRect } from "../../../engine/format";
import type { Palette, Phrase } from "../schema";

const STRONG_WEIGHT = 620;
const STRONG_TRACKING = "-0.04em";

/** Light falling through a window: four warm panes, soft and slowly moving. */
const WindowLight: React.FC<{ readonly palette: Palette }> = ({ palette }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const drift = interpolate(frame, [0, durationInFrames], [0, 1]);
  const appear = interpolate(frame, [0, 40], [0, 1], ease(EASE.outCubic));
  const pane = (dx: number, dy: number) => (
    <div
      style={{
        position: "absolute",
        left: dx,
        top: dy,
        width: 330,
        height: 520,
        backgroundImage: `linear-gradient(160deg, ${withAlpha(palette.warm, 0.95)} 0%, ${withAlpha(palette.warmDeep, 0.5)} 100%)`,
      }}
    />
  );

  return (
    <AbsoluteFill style={{ opacity: 0.2 * appear }}>
      <div
        style={{
          position: "absolute",
          left: 250 + drift * 90,
          top: 250 + drift * 50,
          width: 700,
          height: 1080,
          transform: `rotate(${-13 + drift * 2}deg) skewX(${-20 + drift * 3}deg)`,
          filter: "blur(46px)",
        }}
      >
        {pane(0, 0)}
        {pane(366, 0)}
        {pane(0, 556)}
        {pane(366, 556)}
      </div>
    </AbsoluteFill>
  );
};

/**
 * 17-21 s. The calm beat: window light, slow camera, lines surfacing softly
 * one after another.
 */
export const ComfortScene: React.FC<{
  readonly lines: readonly Phrase[];
  readonly palette: Palette;
}> = ({ lines, palette }) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const f = (n: number) => (n * fps) / 30;
  const safe = safeRect(width, height, REELS_SAFE);

  const strongSize = Math.min(
    150,
    ...lines
      .filter((l) => l.tone === "strong")
      .map(
        (l) =>
          fitText({
            text: l.text,
            withinWidth: safe.width - 50,
            fontFamily: FONT_FAMILY,
            fontWeight: STRONG_WEIGHT,
            letterSpacing: STRONG_TRACKING,
          }).fontSize,
      ),
  );
  const softSize = Math.round(strongSize * 0.66);
  const heights = lines.map((l) =>
    l.tone === "strong" ? strongSize * 1.14 : softSize * 1.3,
  );
  const blockHeight = heights.reduce((a, b) => a + b, 0);

  return (
    <AbsoluteFill>
      <WindowLight palette={palette} />
      <AbsoluteFill
        style={{
          transformOrigin: `50% ${safe.centerY}px`,
          scale: String(
            interpolate(frame, [0, durationInFrames], [1.07, 1], {
              ...ease(EASE.outCubic),
              output: "perceptual-scale",
            }),
          ),
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            width,
            top: safe.centerY - blockHeight / 2,
            textAlign: "center",
          }}
        >
          {lines.map((line, i) => (
            <div
              key={i}
              style={{
                height: heights[i],
                lineHeight: `${heights[i]}px`,
                fontSize: line.tone === "strong" ? strongSize : softSize,
                fontWeight: line.tone === "strong" ? STRONG_WEIGHT : 300,
                letterSpacing:
                  line.tone === "strong" ? STRONG_TRACKING : "-0.015em",
                color:
                  line.tone === "strong"
                    ? palette.foreground
                    : withAlpha(palette.foreground, 0.62),
              }}
            >
              <BlurFade at={f(10) + i * f(9)} duration={f(32)} distance={46}>
                {line.text}
              </BlurFade>
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
