import { fitText } from "@remotion/layout-utils";
import type React from "react";
import { AbsoluteFill, spring, useVideoConfig } from "remotion";
import { withAlpha } from "../../../engine/color";
import { DepthParallax } from "../../../engine/components/DepthParallax";
import { LightRays } from "../../../engine/components/LightRays";
import { BlurFade } from "../../../engine/components/Reveal";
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

/** The root appears here; one more generation every STEP seconds. */
const ROOT_AT = 17.75;
const STEP = 0.55;
const ROWS = [372, 480, 588, 696, 804];
const TREE = { left: 330, right: 990 };
const RADII = [17, 13, 10, 8, 6.5];

type Node = { readonly x: number; readonly y: number };

const generation = (g: number): Node[] => {
  const count = 2 ** g;
  return new Array(count).fill(0).map((_, i) => ({
    x: TREE.left + ((TREE.right - TREE.left) * (i + 0.5)) / count,
    y: ROWS[g],
  }));
};
const GENERATIONS = ROWS.map((_, g) => generation(g));

const branch = (from: Node, to: Node) => {
  const mid = (from.y + to.y) / 2;
  return `M ${from.x} ${from.y} C ${from.x} ${mid}, ${to.x} ${mid}, ${to.x} ${to.y}`;
};

/**
 * 15-21 s. Five generations in one room. The camera pulls back from the
 * family; the photo then falls out of focus and a family tree grows over it,
 * doubling with every generation.
 */
export const FamilyScene: React.FC<{
  readonly startsAt: number;
  readonly copy: WhatIf200Props["family"];
  readonly palette: Palette;
}> = ({ startsAt, copy, palette }) => {
  const { t, at, fps } = useClock(startsAt);
  const { width } = useVideoConfig();
  const left = REELS_SAFE.left;
  const inner = width - REELS_SAFE.left - REELS_SAFE.right;

  const move = span(t, 14.6, 21.45, EASE.outCubic);
  const camera = {
    x: lerp(12, -10, move),
    y: lerp(-22, 12, move),
    zoom: lerp(1.17, 1.07, move),
  };
  // The photo gives way to the tree.
  const recede = span(t, 17.2, 18.2, EASE.inOutSoft);

  const headline = Math.min(
    104,
    fitText({
      text: copy.headline,
      withinWidth: 880,
      fontFamily: FONT_FAMILY,
      fontWeight: 700,
      letterSpacing: DISPLAY_TRACKING,
    }).fontSize,
  );

  return (
    <AbsoluteFill style={{ backgroundColor: palette.night }}>
      <DepthParallax
        dir={LAYERS_DIR}
        layers={STILLS.family.layers}
        camera={camera}
        strength={1.4}
        dolly={0.05}
        focus={STILLS.family.layers[1].depth}
        aperture={1.5}
        haze={recede * 0.92}
      />
      {/* Warm grade */}
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(160deg, ${withAlpha(palette.gold, 0.32)} 0%, ${withAlpha(palette.goldDeep, 0.1)} 55%, ${withAlpha(palette.goldDeep, 0)} 100%)`,
          mixBlendMode: "soft-light",
        }}
      />
      <LightRays
        x={-120}
        y={-80}
        color={palette.gold}
        intensity={lerp(0.5, 0.3, recede)}
        angle={137}
        spread={70}
        reach={2100}
        seed={5}
      />
      {/* Evening settles over the photo while the tree grows. */}
      <AbsoluteFill
        style={{
          backgroundColor: "#0B0704",
          opacity: recede * 0.68,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(180deg, ${withAlpha("#0B0704", 0)} 44%, ${withAlpha("#0B0704", 0.82)} 62%, ${withAlpha("#0B0704", 0.9)} 100%)`,
        }}
      />

      {/* Family tree */}
      <svg
        width={width}
        height={1920}
        style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
      >
        {GENERATIONS.slice(1).map((nodes, index) => {
          const g = index + 1;
          const pop = ROOT_AT + g * STEP;
          return nodes.map((node, i) => {
            const parent = GENERATIONS[g - 1][Math.floor(i / 2)];
            // Branches leave the parent just before the children appear,
            // rippling outwards from the middle.
            const spread = Math.abs(i - (nodes.length - 1) / 2) / nodes.length;
            const draw = span(
              t,
              pop - 0.42 + spread * 0.16,
              pop + 0.02 + spread * 0.16,
              EASE.inOutSoft,
            );
            return (
              <path
                key={`${g}-${i}`}
                d={branch(parent, node)}
                pathLength={1}
                fill="none"
                stroke={g === 4 ? palette.gold : withAlpha(palette.ice, 0.75)}
                strokeWidth={g === 4 ? 2 : 2.5}
                strokeLinecap="round"
                strokeDasharray={1}
                strokeDashoffset={1 - draw}
                opacity={draw > 0 ? 0.9 : 0}
              />
            );
          });
        })}
        {GENERATIONS.map((nodes, g) => {
          const pop = ROOT_AT + g * STEP;
          const last = g === GENERATIONS.length - 1;
          return nodes.map((node, i) => {
            const spread = Math.abs(i - (nodes.length - 1) / 2) / nodes.length;
            const scale = spring({
              frame: (t - pop - spread * 0.16) * fps,
              fps,
              config: { damping: 10, stiffness: 200, mass: 0.6 },
            });
            const color = last || g === 0 ? palette.gold : palette.ice;
            return (
              <circle
                key={`${g}-${i}`}
                cx={node.x}
                cy={node.y}
                r={RADII[g] * scale}
                fill={color}
                style={{
                  filter: `drop-shadow(0 0 ${last ? 14 : 10}px ${withAlpha(color, 0.9)})`,
                }}
              />
            );
          });
        })}
      </svg>

      {/* Generation labels on a rail to the left of the tree */}
      {copy.generations.map((lines, g) => {
        const pop = ROOT_AT + g * STEP;
        const show = span(t, pop - 0.05, pop + 0.45, EASE.outExpo);
        const last = g === copy.generations.length - 1;
        return (
          <div
            key={g}
            style={{
              position: "absolute",
              left,
              top: ROWS[g],
              translate: `${((1 - show) * -24).toFixed(2)}px -50%`,
              opacity: show,
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: "0.14em",
              lineHeight: 1.3,
              color: last ? palette.gold : withAlpha(palette.ice, 0.72),
              whiteSpace: "nowrap",
            }}
          >
            {lines.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        );
      })}

      {/* Headline */}
      <div
        style={{
          position: "absolute",
          left,
          width: inner,
          top: 1012,
          translate: "0 -50%",
          textAlign: "center",
          lineHeight: 1.12,
          color: palette.ice,
          textShadow: `0 4px 34px ${withAlpha("#0B0704", 0.95)}`,
        }}
      >
        <div
          style={{
            fontSize: headline * 0.64,
            fontWeight: 500,
            letterSpacing: "-0.02em",
            color: withAlpha(palette.ice, 0.88),
          }}
        >
          <BlurFade at={at(15.75)} duration={fps * 0.9} distance={30}>
            {copy.lead}
          </BlurFade>
        </div>
        <div
          style={{
            fontSize: headline,
            fontWeight: 700,
            letterSpacing: DISPLAY_TRACKING,
          }}
        >
          <BlurFade at={at(16.2)} duration={fps * 1.0} distance={34}>
            {copy.headline}
          </BlurFade>
        </div>
      </div>
    </AbsoluteFill>
  );
};
