import { fitText } from "@remotion/layout-utils";
import type React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  random,
  spring,
  useVideoConfig,
} from "remotion";
import { softGlow, withAlpha } from "../../../engine/color";
import { MaskRise } from "../../../engine/components/Reveal";
import { EASE } from "../../../engine/easing";
import { FONT_FAMILY } from "../../../engine/fonts";
import type { Palette, WhatIf200Props } from "../schema";
import {
  DISPLAY_TRACKING,
  LABEL_TRACKING,
  lerp,
  span,
  useClock,
} from "../shared";

const MAX_AGE = 200;
const TODAY = 80;
const MARKERS = [20, 40, 80, 120, 160, 200];
/** Vertical position of the lifeline. */
const LINE_Y = 1010;
/** Pixels per year: close-up while the years race by, then the whole life. */
const CLOSE = 20;
const WIDE = 4.1;

const RUN = { from: 4.25, to: 5.55 };
const PULL = { from: 5.85, to: 6.85 };
const HEAD = { from: 6.55, to: 7.9 };

/** Where the 200 marker ends up on screen, for the transition out. */
export const LIFESPAN_END = {
  x: 540 + (MAX_AGE - 100) * WIDE,
  y: LINE_Y,
};

const STREAKS = new Array(46).fill(0).map((_, i) => ({
  age: -30 + random(`streak-a-${i}`) * 190,
  y: 300 + random(`streak-y-${i}`) * 960,
  depth: 0.35 + random(`streak-d-${i}`) * 1.5,
  size: 3 + random(`streak-s-${i}`) * 5,
}));

const SPARKS = new Array(22).fill(0).map((_, i) => ({
  angle: random(`spark-a-${i}`) * Math.PI * 2,
  reach: 70 + random(`spark-r-${i}`) * 190,
  size: 4 + random(`spark-s-${i}`) * 6,
}));

/** A ring of sparks thrown off when the line hits a milestone. */
const Burst: React.FC<{
  readonly x: number;
  readonly y: number;
  readonly since: number;
  readonly color: string;
}> = ({ x, y, since, color }) => {
  if (since < 0 || since > 1.1) {
    return null;
  }
  const out = 1 - Math.exp(-since * 5.5);
  const fade = 1 - span(since, 0.15, 1.05, EASE.linear);
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: x,
          top: y,
          width: 40 + out * 260,
          height: 40 + out * 260,
          translate: "-50% -50%",
          borderRadius: "50%",
          border: `2px solid ${withAlpha(color, 0.8 * fade)}`,
        }}
      />
      {SPARKS.map((spark, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x + Math.cos(spark.angle) * spark.reach * out,
            top: y + Math.sin(spark.angle) * spark.reach * out,
            width: spark.size,
            height: spark.size,
            translate: "-50% -50%",
            borderRadius: "50%",
            backgroundColor: color,
            opacity: fade,
          }}
        />
      ))}
    </>
  );
};

/**
 * 4-9 s. A lifetime as a line. The camera races along it to 80, stops, and
 * pulls back to show that 80 is not even half of 200.
 */
export const LifespanScene: React.FC<{
  readonly startsAt: number;
  readonly copy: WhatIf200Props["lifespan"];
  readonly palette: Palette;
}> = ({ startsAt, copy, palette }) => {
  const { t, at, fps } = useClock(startsAt);
  const { width } = useVideoConfig();
  const cx = width / 2;

  // --- Virtual camera over the lifeline ------------------------------------
  const run = span(t, RUN.from, RUN.to, Easing.inOut(Easing.quad));
  const pull = span(t, PULL.from, PULL.to, EASE.inOutCine);
  const centre = lerp(0, TODAY, run) + (100 - TODAY) * pull;
  const zoom = interpolate(pull, [0, 1], [CLOSE, WIDE], {
    output: "perceptual-scale",
  });
  const sx = (age: number) => cx + (age - centre) * zoom;

  // The light that carries on from 80 to 200.
  const head = lerp(TODAY, MAX_AGE, span(t, HEAD.from, HEAD.to, EASE.linear));
  const reached = t < HEAD.from ? centre : head;
  const lit = Math.min(reached, t < PULL.from ? centre : MAX_AGE);

  // --- Counter -------------------------------------------------------------
  const value = Math.round(t < HEAD.from ? Math.min(centre, TODAY) : head);
  const follow = span(t, PULL.from, PULL.to, EASE.inOutCine);
  const hitToday = spring({
    frame: (t - RUN.to) * fps,
    fps,
    config: { damping: 9, stiffness: 190, mass: 0.6 },
  });
  const hitEnd = spring({
    frame: (t - HEAD.to) * fps,
    fps,
    config: { damping: 9, stiffness: 190, mass: 0.6 },
  });
  const punch =
    1 +
    0.12 * Math.sin(Math.min(1, hitToday) * Math.PI) +
    0.16 * Math.sin(Math.min(1, hitEnd) * Math.PI);
  const counterX = lerp(cx, Math.min(sx(lit), width - 180), follow);
  const counterY = lerp(760, LINE_Y - 108, follow);
  const counterScale = lerp(1, 0.36, follow) * punch;
  const counterIn = span(t, 4.02, 4.3, EASE.outCubic);
  const golden = t >= RUN.to - 0.02 && t < HEAD.from + 0.1;

  // --- Headline ------------------------------------------------------------
  const headline = Math.min(
    112,
    ...copy.lines.map(
      (line) =>
        fitText({
          text: line,
          withinWidth: 840,
          fontFamily: FONT_FAMILY,
          fontWeight: 700,
          letterSpacing: DISPLAY_TRACKING,
        }).fontSize,
    ),
  );

  const lineIn = span(t, 3.9, 4.5, EASE.outExpo);
  const ticks: number[] = [];
  for (let age = 0; age <= MAX_AGE; age += 5) {
    ticks.push(age);
  }
  const halfIn = span(t, 6.75, 7.2, EASE.outExpo);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: palette.night,
        backgroundImage: `${softGlow(palette.blue, 0.3, cx, LINE_Y, 900)}, ${softGlow(palette.gold, 0.1 * follow, cx, 430, 700)}`,
      }}
    >
      {/* Particles anchored in the world: they streak past as the years do. */}
      {STREAKS.map((streak, i) => {
        const x = cx + (streak.age - centre) * zoom * streak.depth;
        if (x < -40 || x > width + 40) {
          return null;
        }
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: streak.y,
              width: streak.size,
              height: streak.size,
              translate: "-50% -50%",
              borderRadius: "50%",
              backgroundColor: i % 5 === 0 ? palette.gold : palette.ice,
              opacity: (0.16 + 0.3 * (streak.depth / 1.85)) * lineIn,
            }}
          />
        );
      })}

      {/* The lifeline */}
      <svg
        width={width}
        height={1920}
        style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
      >
        <line
          x1={sx(0)}
          x2={lerp(sx(0), sx(MAX_AGE), lineIn)}
          y1={LINE_Y}
          y2={LINE_Y}
          stroke={withAlpha(palette.ice, 0.22)}
          strokeWidth={3}
          strokeLinecap="round"
        />
        {ticks.map((age) => {
          const x = sx(age);
          if (x < -20 || x > width + 20) {
            return null;
          }
          const major = MARKERS.includes(age);
          const h = major ? 30 : age % 10 === 0 ? 18 : 10;
          const on = age <= lit + 0.01;
          return (
            <line
              key={age}
              x1={x}
              x2={x}
              y1={LINE_Y - h}
              y2={LINE_Y + h}
              stroke={
                on
                  ? age <= TODAY
                    ? palette.gold
                    : palette.ice
                  : withAlpha(palette.ice, 0.3)
              }
              strokeWidth={major ? 3 : 2}
              strokeLinecap="round"
              opacity={lineIn}
            />
          );
        })}
        {/* Lived years: gold up to 80, ice beyond. */}
        <line
          x1={sx(0)}
          x2={sx(Math.min(lit, TODAY))}
          y1={LINE_Y}
          y2={LINE_Y}
          stroke={palette.gold}
          strokeWidth={7}
          strokeLinecap="round"
          style={{
            filter: `drop-shadow(0 0 14px ${withAlpha(palette.gold, 0.8)})`,
          }}
        />
        {lit > TODAY ? (
          <line
            x1={sx(TODAY)}
            x2={sx(lit)}
            y1={LINE_Y}
            y2={LINE_Y}
            stroke={palette.ice}
            strokeWidth={7}
            strokeLinecap="round"
            style={{
              filter: `drop-shadow(0 0 14px ${withAlpha(palette.blue, 0.9)})`,
            }}
          />
        ) : null}
        {/* Half of the new lifetime */}
        <line
          x1={sx(100)}
          x2={sx(100)}
          y1={LINE_Y - 74 * halfIn}
          y2={LINE_Y + 74 * halfIn}
          stroke={withAlpha(palette.ice, 0.75)}
          strokeWidth={2}
          strokeDasharray="6 9"
          opacity={halfIn}
        />
        {/* Head of the line */}
        <circle
          cx={sx(lit)}
          cy={LINE_Y}
          r={11}
          fill={lit <= TODAY ? palette.gold : palette.ice}
          opacity={counterIn}
          style={{
            filter: `drop-shadow(0 0 18px ${lit <= TODAY ? palette.gold : palette.ice})`,
          }}
        />
      </svg>

      {/* Age labels under the line */}
      {MARKERS.map((age) => {
        const x = sx(age);
        if (x < -80 || x > width + 80) {
          return null;
        }
        const on = age <= lit + 0.01;
        return (
          <div
            key={age}
            style={{
              position: "absolute",
              left: x,
              top: LINE_Y + 62,
              translate: "-50% -50%",
              fontSize: 34,
              fontWeight: on ? 700 : 500,
              fontVariantNumeric: "tabular-nums",
              color: on
                ? age <= TODAY
                  ? palette.gold
                  : palette.ice
                : withAlpha(palette.ice, 0.4),
              opacity: lineIn,
            }}
          >
            {age}
          </div>
        );
      })}
      <div
        style={{
          position: "absolute",
          left: sx(100),
          top: LINE_Y + 112,
          translate: "-50% -50%",
          fontSize: 24,
          fontWeight: 600,
          letterSpacing: LABEL_TRACKING,
          color: withAlpha(palette.ice, 0.75),
          opacity: halfIn,
          whiteSpace: "nowrap",
        }}
      >
        {copy.halfLabel}
      </div>

      <Burst x={sx(TODAY)} y={LINE_Y} since={t - RUN.to} color={palette.gold} />
      <Burst
        x={sx(MAX_AGE)}
        y={LINE_Y}
        since={t - HEAD.to}
        color={palette.ice}
      />

      {/* Counter: fills the frame while the years run, then rides the head. */}
      <div
        style={{
          position: "absolute",
          left: counterX,
          top: counterY,
          translate: "-50% -50%",
          scale: String(counterScale),
          textAlign: "center",
          opacity: counterIn,
          color: golden ? palette.gold : palette.ice,
          whiteSpace: "nowrap",
        }}
      >
        <div
          style={{
            fontSize: 30,
            fontWeight: 600,
            letterSpacing: "0.34em",
            marginRight: "-0.34em",
            color: withAlpha(palette.ice, 0.6),
            opacity: 1 - follow,
          }}
        >
          {copy.unitLabel}
        </div>
        <div
          style={{
            fontSize: 270,
            fontWeight: 800,
            letterSpacing: "-0.05em",
            lineHeight: 1,
            fontVariantNumeric: "tabular-nums",
            textShadow: `0 0 70px ${withAlpha(golden ? palette.gold : palette.blue, 0.55)}`,
          }}
        >
          {value}
        </div>
      </div>

      {/* Headline */}
      <div
        style={{
          position: "absolute",
          left: 0,
          width,
          top: 600,
          translate: "0 -50%",
          textAlign: "center",
          lineHeight: 1.1,
          letterSpacing: DISPLAY_TRACKING,
        }}
      >
        <div
          style={{
            fontSize: headline * 1.12,
            fontWeight: 800,
            color: palette.gold,
          }}
        >
          <MaskRise at={at(6.2)} duration={fps * 0.6}>
            {copy.lead}
          </MaskRise>
        </div>
        {copy.lines.map((line, i) => (
          <div
            key={i}
            style={{ fontSize: headline, fontWeight: 700, color: palette.ice }}
          >
            <MaskRise at={at(6.86 + i * 0.42)} duration={fps * 0.65}>
              {line}
            </MaskRise>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
