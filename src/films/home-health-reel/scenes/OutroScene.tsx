import { fitText } from "@remotion/layout-utils";
import type React from "react";
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { withAlpha } from "../../../engine/color";
import { BlurFade, MaskRise } from "../../../engine/components/Reveal";
import { CLAMP, EASE, ease } from "../../../engine/easing";
import { FONT_FAMILY } from "../../../engine/fonts";
import { miniBeatPath } from "../pulse";
import type { Palette } from "../schema";

const NAME_WEIGHT = 650;
const NAME_TRACKING = "-0.05em";
const RULE_Y = 800;
const RULE_HALF = 290;

/** The hairline under the name: one last heartbeat travels along it. */
const BeatingRule: React.FC<{ readonly palette: Palette }> = ({ palette }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const f = (n: number) => (n * fps) / 30;
  const cx = width / 2;

  const grow = interpolate(frame, [f(16), f(44)], [0, 1], ease(EASE.outExpo));
  const travel = interpolate(frame, [f(62), f(92)], [0, 1], CLAMP);
  const envelope = Math.sin(Math.PI * travel);
  const half = RULE_HALF * grow;
  const beatX = cx - RULE_HALF + travel * RULE_HALF * 2;

  const d = miniBeatPath({
    fromX: cx - half,
    toX: cx + half,
    y: RULE_Y,
    amplitude: 56 * envelope,
    centerX: beatX,
    halfWidth: 86,
  });

  if (grow <= 0) {
    return null;
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ position: "absolute", overflow: "visible" }}
    >
      <defs>
        <linearGradient
          id="outro-rule"
          gradientUnits="userSpaceOnUse"
          x1={beatX - 150}
          x2={beatX + 150}
          y1="0"
          y2="0"
        >
          <stop offset="0%" stopColor={withAlpha(palette.foreground, 0.42)} />
          <stop
            offset="50%"
            stopColor={palette.warm}
            stopOpacity={0.42 + 0.58 * envelope}
          />
          <stop offset="100%" stopColor={withAlpha(palette.foreground, 0.42)} />
        </linearGradient>
      </defs>
      <path
        d={d}
        fill="none"
        stroke={
          envelope > 0.001
            ? "url(#outro-rule)"
            : withAlpha(palette.foreground, 0.42)
        }
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          filter:
            envelope > 0.01
              ? `drop-shadow(0 0 ${(14 * envelope).toFixed(1)}px ${withAlpha(palette.warm, 0.8 * envelope)})`
              : undefined,
        }}
      />
    </svg>
  );
};

/**
 * 21-25 s. Brand close in plain typography: the name rises out of a hairline,
 * the tagline drops out of it, the address follows. The film ends on black so
 * the Reel loops cleanly.
 */
export const OutroScene: React.FC<{
  readonly name: string;
  readonly tagline: string;
  readonly url: string;
  readonly palette: Palette;
}> = ({ name, tagline, url, palette }) => {
  const frame = useCurrentFrame();
  const { fps, width, durationInFrames } = useVideoConfig();
  const f = (n: number) => (n * fps) / 30;

  const nameSize = Math.min(
    178,
    fitText({
      text: name,
      withinWidth: 780,
      fontFamily: FONT_FAMILY,
      fontWeight: NAME_WEIGHT,
      letterSpacing: NAME_TRACKING,
    }).fontSize,
  );
  const taglineSize = Math.min(
    58,
    fitText({
      text: tagline,
      withinWidth: 760,
      fontFamily: FONT_FAMILY,
      fontWeight: 450,
      letterSpacing: "-0.012em",
    }).fontSize,
  );

  return (
    <AbsoluteFill
      style={{
        opacity: interpolate(
          frame,
          [durationInFrames - f(11), durationInFrames - f(1)],
          [1, 0],
          ease(EASE.inOutSoft),
        ),
      }}
    >
      <AbsoluteFill
        style={{
          transformOrigin: `50% ${RULE_Y}px`,
          scale: String(
            interpolate(frame, [0, durationInFrames], [1, 1.04], {
              ...CLAMP,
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
            bottom: 1920 - RULE_Y + 30,
            textAlign: "center",
            fontSize: nameSize,
            fontWeight: NAME_WEIGHT,
            letterSpacing: NAME_TRACKING,
            lineHeight: 1.05,
            color: palette.foreground,
          }}
        >
          <MaskRise at={f(20)} duration={f(34)} tilt={0}>
            {name}
          </MaskRise>
        </div>

        <BeatingRule palette={palette} />

        <div
          style={{
            position: "absolute",
            left: 0,
            width,
            top: RULE_Y + 36,
            textAlign: "center",
            fontSize: taglineSize,
            fontWeight: 450,
            letterSpacing: "-0.012em",
            lineHeight: 1.2,
            color: withAlpha(palette.foreground, 0.9),
          }}
        >
          <MaskRise at={f(36)} duration={f(32)} from="top" tilt={0}>
            {tagline}
          </MaskRise>
        </div>

        <div
          style={{
            position: "absolute",
            left: 0,
            width,
            top: RULE_Y + 36 + taglineSize * 1.2 + 64,
            textAlign: "center",
            fontSize: 44,
            fontWeight: 500,
            letterSpacing: "0.005em",
            lineHeight: 1.2,
            color: palette.muted,
          }}
        >
          <BlurFade at={f(52)} duration={f(30)} distance={22} blur={10}>
            {url}
          </BlurFade>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
