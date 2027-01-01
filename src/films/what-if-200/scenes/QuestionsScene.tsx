import { fitText } from "@remotion/layout-utils";
import type React from "react";
import { AbsoluteFill, random, useVideoConfig } from "remotion";
import { softGlow, withAlpha } from "../../../engine/color";
import { DepthParallax } from "../../../engine/components/DepthParallax";
import { TrackSlide } from "../../../engine/components/Reveal";
import { EASE } from "../../../engine/easing";
import { REELS_SAFE } from "../../../engine/format";
import { FONT_FAMILY } from "../../../engine/fonts";
import type { Palette, WhatIf200Props } from "../schema";
import {
  LABEL_TRACKING,
  LAYERS_DIR,
  lerp,
  span,
  STILLS,
  useClock,
} from "../shared";

/** A question lands on each of these (with a hit in the score). */
const CUES = [21.75, 23.85, 25.95];
const BLOCKS = [356, 614, 872];
const CHART = { width: 900, height: 96 };
const TEXT_TRACKING = "-0.035em";

type ChartProps = {
  readonly progress: number;
  readonly palette: Palette;
};

/** Two curves that drift apart: people, and the homes built for them. */
const PopulationChart: React.FC<ChartProps> = ({ progress, palette }) => {
  const { width, height } = CHART;
  const steps = 48;
  const curve = (power: number, top: number) => {
    const points: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const p = i / steps;
      if (p > progress) {
        break;
      }
      const y = height - 8 - (height - 16) * top * p ** power;
      points.push(`${(p * (width - 150)).toFixed(1)},${y.toFixed(1)}`);
    }
    return points.join(" ");
  };
  const end = (power: number, top: number) => ({
    x: progress * (width - 150),
    y: height - 8 - (height - 16) * top * progress ** power,
  });
  const people = end(1.7, 1);
  const homes = end(1.15, 0.4);
  const labels = span(progress, 0.6, 1, EASE.outCubic);

  return (
    <svg width={width} height={height} style={{ overflow: "visible" }}>
      <line
        x1={0}
        x2={width}
        y1={height - 8}
        y2={height - 8}
        stroke={withAlpha(palette.ice, 0.2)}
        strokeWidth={2}
      />
      <polyline
        points={curve(1.15, 0.4)}
        fill="none"
        stroke={palette.ice}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points={curve(1.7, 1)}
        fill="none"
        stroke={palette.gold}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          filter: `drop-shadow(0 0 10px ${withAlpha(palette.gold, 0.7)})`,
        }}
      />
      <circle cx={people.x} cy={people.y} r={8} fill={palette.gold} />
      <circle cx={homes.x} cy={homes.y} r={7} fill={palette.ice} />
      <text
        x={people.x + 20}
        y={people.y + 9}
        fontSize={26}
        fontWeight={600}
        fill={palette.gold}
        opacity={labels}
      >
        nüfus
      </text>
      <text
        x={homes.x + 20}
        y={homes.y + 9}
        fontSize={26}
        fontWeight={600}
        fill={palette.ice}
        opacity={labels}
      >
        konut
      </text>
    </svg>
  );
};

const CELLS = 36;
const CELL_ORDER = new Array(CELLS)
  .fill(0)
  .map((_, i) => i + (random(`cell-${i}`) - 0.5) * 5);

/** A reserve that runs down, cell by cell. */
const ResourcesChart: React.FC<ChartProps> = ({ progress, palette }) => {
  const { width, height } = CHART;
  const gap = 6;
  const cell = (width - gap * (CELLS - 1)) / CELLS;
  const appear = span(progress, 0, 0.25, EASE.outCubic);
  // Drains from the right down to about a third.
  const drained = span(progress, 0.25, 1, EASE.inOutSoft) * CELLS * 0.66;

  return (
    <svg width={width} height={height} style={{ overflow: "visible" }}>
      {CELL_ORDER.map((order, i) => {
        const fromRight = CELLS - 1 - order;
        const off = Math.max(0, Math.min(1, drained - fromRight));
        const on = i / CELLS <= appear ? 1 : 0;
        return (
          <rect
            key={i}
            x={i * (cell + gap)}
            y={18}
            width={cell}
            height={height - 36}
            rx={5}
            fill={off > 0.5 ? withAlpha(palette.ice, 0.14) : palette.blue}
            opacity={on * (off > 0 && off < 1 ? 0.55 : 1)}
            style={
              off > 0.5
                ? undefined
                : {
                    filter: `drop-shadow(0 0 8px ${withAlpha(palette.blue, 0.7)})`,
                  }
            }
          />
        );
      })}
    </svg>
  );
};

/** A working life on the 200-year scale: where does retirement go? */
const RetirementChart: React.FC<ChartProps> = ({ progress, palette }) => {
  const { width, height } = CHART;
  const y = height - 30;
  const x = (age: number) => (age / 200) * width;
  const axis = span(progress, 0, 0.3, EASE.outCubic);
  const slide = span(progress, 0.3, 1, EASE.inOutSoft);
  const marker = lerp(x(65), x(150), slide);
  const unknown = slide > 0.12;

  return (
    <svg width={width} height={height} style={{ overflow: "visible" }}>
      <line
        x1={0}
        x2={width * axis}
        y1={y}
        y2={y}
        stroke={withAlpha(palette.ice, 0.3)}
        strokeWidth={3}
        strokeLinecap="round"
      />
      {[0, 50, 100, 150, 200].map((age) => (
        <g key={age} opacity={axis}>
          <line
            x1={x(age)}
            x2={x(age)}
            y1={y - 9}
            y2={y + 9}
            stroke={withAlpha(palette.ice, 0.45)}
            strokeWidth={2}
          />
          <text
            x={x(age)}
            y={y + 36}
            fontSize={22}
            fontWeight={500}
            textAnchor={age === 0 ? "start" : age === 200 ? "end" : "middle"}
            fill={withAlpha(palette.ice, 0.55)}
          >
            {age}
          </text>
        </g>
      ))}
      {/* Working years so far */}
      <line
        x1={x(20)}
        x2={Math.max(x(20), marker * axis)}
        y1={y}
        y2={y}
        stroke={palette.gold}
        strokeWidth={7}
        strokeLinecap="round"
        style={{
          filter: `drop-shadow(0 0 10px ${withAlpha(palette.gold, 0.7)})`,
        }}
      />
      <g opacity={axis}>
        <line
          x1={marker}
          x2={marker}
          y1={y - 46}
          y2={y + 2}
          stroke={palette.gold}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <circle cx={marker} cy={y} r={9} fill={palette.gold} />
        <text
          x={marker}
          y={y - 56}
          fontSize={34}
          fontWeight={800}
          textAnchor="middle"
          fill={palette.gold}
        >
          {unknown ? "?" : "65"}
        </text>
      </g>
    </svg>
  );
};

/**
 * 21-28 s. The mood turns. Back above the Earth, three open questions land
 * one after another, each with its own small diagram. They are drawn without
 * scales or figures on purpose: these are questions, not forecasts.
 */
export const QuestionsScene: React.FC<{
  readonly startsAt: number;
  readonly copy: WhatIf200Props["questions"];
  readonly palette: Palette;
}> = ({ startsAt, copy, palette }) => {
  const { t, at, fps } = useClock(startsAt);
  const { width } = useVideoConfig();
  const left = REELS_SAFE.left;

  // --- Camera: a slow roll in orbit -----------------------------------------
  const move = span(t, 20.55, 28.45, EASE.linear);
  const camera = {
    x: lerp(-14, 14, move),
    y: lerp(10, -6, move),
    zoom: lerp(1.24, 1.12, move),
    roll: lerp(-3, 2, move),
  };
  const darken = lerp(0.4, 0.7, span(t, 21, 27.5, EASE.linear));

  const items = [copy.population, copy.resources, copy.retirement];
  const size = Math.min(
    92,
    ...items.map(
      (item) =>
        fitText({
          text: item.text,
          withinWidth: 880,
          fontFamily: FONT_FAMILY,
          fontWeight: 700,
          letterSpacing: TEXT_TRACKING,
        }).fontSize,
    ),
  );
  const charts = [PopulationChart, ResourcesChart, RetirementChart];

  return (
    <AbsoluteFill style={{ backgroundColor: palette.night }}>
      <DepthParallax
        dir={LAYERS_DIR}
        layers={STILLS["earth-issues"].layers}
        camera={camera}
        strength={0.9}
        dolly={0.04}
        focus={0.84}
        aperture={0.6}
        haze={0.25}
      />
      <AbsoluteFill
        style={{ backgroundColor: palette.night, opacity: darken }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: softGlow(palette.blue, 0.22, width / 2, 700, 1000),
          mixBlendMode: "screen",
        }}
      />

      {items.map((item, i) => {
        const cue = CUES[i];
        const next = CUES[i + 1];
        const show = span(t, cue - 0.1, cue + 0.5, EASE.outExpo);
        // Earlier questions step back when the next one lands.
        const recede = next
          ? span(t, next - 0.1, next + 0.5, EASE.outCubic)
          : 0;
        const Chart = charts[i];
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left,
              top: BLOCKS[i],
              width: CHART.width,
              opacity: show * lerp(1, 0.42, recede),
            }}
          >
            <div
              style={{
                fontSize: 22,
                fontWeight: 600,
                letterSpacing: LABEL_TRACKING,
                color: withAlpha(palette.ice, 0.6),
                translate: `${((1 - show) * -30).toFixed(2)}px 0`,
              }}
            >
              {item.label}
            </div>
            <div style={{ marginTop: 12, height: CHART.height }}>
              <Chart
                progress={span(t, cue + 0.05, cue + 1.5, EASE.linear)}
                palette={palette}
              />
            </div>
            <div
              style={{
                marginTop: 10,
                fontSize: size,
                fontWeight: 700,
                lineHeight: 1.05,
                color: palette.ice,
                textShadow: `0 4px 30px ${withAlpha(palette.night, 0.9)}`,
              }}
            >
              <TrackSlide
                at={at(cue)}
                duration={fps * 0.7}
                distance={220}
                trackingFrom={0.1}
                trackingTo={-0.035}
              >
                {item.text}
              </TrackSlide>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
