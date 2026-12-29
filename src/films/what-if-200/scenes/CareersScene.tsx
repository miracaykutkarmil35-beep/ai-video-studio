import { fitText } from "@remotion/layout-utils";
import type React from "react";
import { AbsoluteFill, spring, useVideoConfig } from "remotion";
import { withAlpha } from "../../../engine/color";
import { DepthParallax } from "../../../engine/components/DepthParallax";
import { LightRays } from "../../../engine/components/LightRays";
import { CharCascade, MaskRise } from "../../../engine/components/Reveal";
import { EASE } from "../../../engine/easing";
import { REELS_SAFE } from "../../../engine/format";
import { FONT_FAMILY } from "../../../engine/fonts";
import { CareerGlyph } from "../careerIcons";
import type { Palette, WhatIf200Props } from "../schema";
import {
  DISPLAY_TRACKING,
  LABEL_TRACKING,
  LAYERS_DIR,
  lerp,
  span,
  STILLS,
  useClock,
} from "../shared";

/** Where the setting sun sits in the city still, in frame pixels. */
const SUN = { x: 912, y: 540 };
/** First career lights up here; one more every STEP seconds. */
const FIRST = 10.4;
const STEP = 0.55;

const PANEL = { top: 812, height: 318 };

/**
 * 9-15 s. The city of the future: the camera cranes up while focus racks
 * from the terrace to the skyline, and one long working life fills with
 * careers.
 */
export const CareersScene: React.FC<{
  readonly startsAt: number;
  readonly copy: WhatIf200Props["careers"];
  readonly palette: Palette;
}> = ({ startsAt, copy, palette }) => {
  const { t, at, fps } = useClock(startsAt);
  const { width } = useVideoConfig();
  const left = REELS_SAFE.left;
  const inner = width - REELS_SAFE.left - REELS_SAFE.right;

  // --- Camera: crane up and truck right, with a rack focus ------------------
  const move = span(t, 8.65, 15.4, EASE.inOutSoft);
  const camera = {
    x: lerp(-22, 22, move),
    y: lerp(30, -14, move),
    zoom: lerp(1.15, 1.085, move),
  };
  const rack = span(t, 9.9, 11.7, EASE.inOutSoft);

  const headline = Math.min(
    118,
    ...copy.lines.map(
      (line) =>
        fitText({
          text: line,
          withinWidth: 880,
          fontFamily: FONT_FAMILY,
          fontWeight: 700,
          letterSpacing: DISPLAY_TRACKING,
        }).fontSize,
    ),
  );

  const count = copy.items.length;
  const gapX = 14;
  const slot = (inner - 56 - gapX * (count - 1)) / count;
  const panelIn = span(t, 9.95, 10.5, EASE.outExpo);
  const glint = span(t, 13.4, 14.3, EASE.inOutSoft);

  return (
    <AbsoluteFill style={{ backgroundColor: palette.night }}>
      <DepthParallax
        dir={LAYERS_DIR}
        layers={STILLS.city.layers}
        camera={camera}
        strength={1.2}
        dolly={0.06}
        focus={lerp(0.62, 0.02, rack)}
        aperture={2.3}
      />
      <LightRays
        x={SUN.x - camera.x}
        y={SUN.y - camera.y}
        color={palette.gold}
        intensity={0.5}
        angle={236}
        spread={120}
        reach={1500}
        seed={2}
      />
      {/* Night falls on the top for the headline, on the bottom for the panel. */}
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(180deg, ${withAlpha(palette.night, 0.9)} 0%, ${withAlpha(palette.night, 0.74)} 22%, ${withAlpha(palette.night, 0.2)} 40%, ${withAlpha(palette.night, 0)} 48%, ${withAlpha(palette.night, 0.55)} 66%, ${withAlpha(palette.night, 0.86)} 100%)`,
        }}
      />

      {/* Headline */}
      <div
        style={{
          position: "absolute",
          left,
          width: inner,
          top: 352,
          lineHeight: 1.08,
          letterSpacing: DISPLAY_TRACKING,
          color: palette.ice,
          textShadow: `0 4px 40px ${withAlpha(palette.night, 0.9)}`,
        }}
      >
        <div
          style={{
            fontSize: headline * 0.66,
            fontWeight: 500,
            letterSpacing: "-0.02em",
            color: withAlpha(palette.ice, 0.85),
            marginBottom: 6,
          }}
        >
          <MaskRise at={at(9.45)} duration={fps * 0.6}>
            {copy.lead}
          </MaskRise>
        </div>
        {copy.lines.map((line, i) => (
          <div
            key={i}
            style={{
              fontSize: headline,
              fontWeight: 700,
              color: i === 0 ? palette.gold : palette.ice,
            }}
          >
            <CharCascade
              text={line}
              at={at(9.75 + i * 0.4)}
              stagger={fps * 0.022}
              duration={fps * 0.5}
            />
          </div>
        ))}
      </div>

      {/* One working life, filled with careers */}
      <div
        style={{
          position: "absolute",
          left,
          width: inner,
          top: PANEL.top,
          height: PANEL.height,
          borderRadius: 30,
          backgroundColor: withAlpha(palette.night, 0.62),
          border: `1.5px solid ${withAlpha(palette.ice, 0.16)}`,
          boxShadow: `0 30px 80px ${withAlpha("#000000", 0.45)}`,
          opacity: panelIn,
          translate: `0 ${((1 - panelIn) * 50).toFixed(2)}px`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 28,
            right: 28,
            top: 26,
            display: "flex",
            justifyContent: "space-between",
            fontSize: 24,
            fontWeight: 600,
            letterSpacing: LABEL_TRACKING,
            color: withAlpha(palette.ice, 0.6),
          }}
        >
          <span>{copy.spanLabel}</span>
          <span style={{ color: palette.gold }}>{copy.totalLabel}</span>
        </div>

        {copy.items.map((item, i) => {
          const start = FIRST + i * STEP;
          const fill = span(t, start, start + 0.5, EASE.outCubic);
          const pop = spring({
            frame: (t - start) * fps,
            fps,
            config: { damping: 11, stiffness: 170, mass: 0.7 },
          });
          const draw = span(t, start, start + 0.6, EASE.outCubic);
          const x = 28 + i * (slot + gapX);
          const color = i % 2 === 0 ? palette.gold : palette.ice;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: x,
                top: 76,
                width: slot,
              }}
            >
              <div
                style={{
                  height: 92,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  scale: String(lerp(0.5, 1, pop)),
                  opacity: Math.min(1, draw * 3),
                }}
              >
                <CareerGlyph
                  icon={item.icon}
                  size={78}
                  color={color}
                  progress={draw}
                />
              </div>
              {/* Segment of the life bar */}
              <div
                style={{
                  marginTop: 18,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: withAlpha(palette.ice, 0.14),
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${(fill * 100).toFixed(2)}%`,
                    height: "100%",
                    borderRadius: 6,
                    backgroundColor: color,
                    boxShadow: `0 0 18px ${withAlpha(color, 0.8)}`,
                  }}
                />
              </div>
              <div
                style={{
                  marginTop: 18,
                  textAlign: "center",
                  fontSize: 26,
                  fontWeight: 600,
                  letterSpacing: "-0.01em",
                  color: withAlpha(palette.ice, 0.92),
                  opacity: fill,
                  translate: `0 ${((1 - fill) * 12).toFixed(2)}px`,
                  whiteSpace: "nowrap",
                }}
              >
                {item.label}
              </div>
            </div>
          );
        })}

        {/* A glint runs along the finished life. */}
        <div
          style={{
            position: "absolute",
            left: 28 + glint * (inner - 56 - 120),
            top: 186 - 14,
            width: 120,
            height: 40,
            backgroundImage: `radial-gradient(ellipse closest-side, ${withAlpha("#ffffff", 0.85)} 0%, ${withAlpha("#ffffff", 0)} 100%)`,
            opacity: Math.sin(glint * Math.PI),
            mixBlendMode: "screen",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
