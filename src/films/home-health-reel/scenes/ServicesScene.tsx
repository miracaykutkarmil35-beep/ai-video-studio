import { fitText } from "@remotion/layout-utils";
import type React from "react";
import {
  AbsoluteFill,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { softGlow, withAlpha } from "../../../engine/color";
import {
  BlurFade,
  CharCascade,
  MaskRise,
  TrackSlide,
  WeightBloom,
} from "../../../engine/components/Reveal";
import { CLAMP, EASE, ease } from "../../../engine/easing";
import { FONT_FAMILY } from "../../../engine/fonts";
import { ICONS } from "../icons";
import type { Palette, Service } from "../schema";
import type { Timeline } from "../timeline";

const TITLE_WEIGHT = 700;
const TITLE_TRACKING = -0.045;
const ICON_SIZE = 400;
const ICON_TOP = 296;

/** Each station gets its own type animation, cycled in this order. */
const VARIANTS = ["rise", "slide", "cascade", "bloom"] as const;
type Variant = (typeof VARIANTS)[number];

/** Camera path between stations: right, down, left, down, ... */
const STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, 1],
];
/** Vertical distance between stations, as a fraction of the frame height. */
const ROW_PITCH = 0.62;

const pad = (n: number) => String(n).padStart(2, "0");

const ServiceCard: React.FC<{
  readonly service: Service;
  readonly index: number;
  readonly total: number;
  readonly variant: Variant;
  readonly titleSize: number;
  readonly palette: Palette;
  /** Frames (at 30 fps) to wait for the camera to arrive. */
  readonly settle: number;
  /** Camera offset from this station, for parallax. */
  readonly offsetX: number;
  readonly offsetY: number;
}> = ({
  service,
  index,
  total,
  variant,
  titleSize,
  palette,
  settle,
  offsetX,
  offsetY,
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const f = (n: number) => (n * fps) / 30;
  const Icon = ICONS[service.icon];

  const iconStart = f(settle - 6);
  const textStart = f(settle - 2);
  const iconIn = spring({
    frame: frame - iconStart,
    fps,
    config: { damping: 15, stiffness: 120, mass: 0.8 },
  });
  const glowIn = interpolate(
    frame,
    [iconStart, iconStart + f(30)],
    [0, 1],
    ease(EASE.outCubic),
  );

  const titleStyle: React.CSSProperties = {
    fontSize: titleSize,
    fontWeight: TITLE_WEIGHT,
    letterSpacing: `${TITLE_TRACKING}em`,
    lineHeight: `${Math.round(titleSize * 1.12)}px`,
    color: palette.foreground,
  };
  const leadStyle: React.CSSProperties = {
    fontSize: 76,
    fontWeight: 400,
    letterSpacing: "-0.022em",
    lineHeight: "92px",
    color: palette.muted,
  };

  let lead: React.ReactNode;
  let title: React.ReactNode;
  if (variant === "rise") {
    lead = (
      <MaskRise at={textStart} duration={f(22)}>
        {service.lead}
      </MaskRise>
    );
    title = (
      <MaskRise at={textStart + f(4)} duration={f(26)} tilt={6}>
        {service.title}
      </MaskRise>
    );
  } else if (variant === "slide") {
    lead = (
      <TrackSlide
        at={textStart}
        distance={130}
        trackingFrom={0.1}
        trackingTo={-0.022}
      >
        {service.lead}
      </TrackSlide>
    );
    title = (
      <TrackSlide
        at={textStart + f(3)}
        duration={f(30)}
        distance={240}
        trackingFrom={0.1}
        trackingTo={TITLE_TRACKING}
      >
        {service.title}
      </TrackSlide>
    );
  } else if (variant === "cascade") {
    lead = (
      <MaskRise at={textStart} duration={f(22)} from="top" tilt={0}>
        {service.lead}
      </MaskRise>
    );
    title = (
      <CharCascade
        text={service.title}
        at={textStart + f(3)}
        stagger={f(1.5)}
      />
    );
  } else {
    lead = (
      <BlurFade at={textStart} duration={f(30)} distance={26}>
        {service.lead}
      </BlurFade>
    );
    title = (
      <WeightBloom
        at={textStart + f(3)}
        duration={f(36)}
        weightTo={TITLE_WEIGHT}
      >
        {service.title}
      </WeightBloom>
    );
  }

  return (
    <>
      {/* Light behind the icon. Lags the camera a little: deepest layer. */}
      <AbsoluteFill
        style={{
          translate: `${offsetX * 0.22}px ${offsetY * 0.22}px`,
          backgroundImage: softGlow(
            service.accent,
            0.3 * glowIn,
            width / 2,
            ICON_TOP + ICON_SIZE / 2,
            540,
          ),
        }}
      />

      {/* Icon. Sits on a nearer plane than the type, so it leads in a pan. */}
      <div
        style={{
          position: "absolute",
          left: (width - ICON_SIZE) / 2,
          top: ICON_TOP,
          width: ICON_SIZE,
          height: ICON_SIZE,
          translate: `${-offsetX * 0.16}px ${-offsetY * 0.16}px`,
          scale: String(0.8 + 0.2 * iconIn),
          rotate: `${(1 - iconIn) * -9}deg`,
        }}
      >
        <svg
          width={ICON_SIZE}
          height={ICON_SIZE}
          viewBox="0 0 240 240"
          style={{
            overflow: "visible",
            filter: `drop-shadow(0 0 22px ${withAlpha(service.accent, 0.35)})`,
          }}
        >
          <Icon
            frame={frame - iconStart}
            fps={fps}
            stroke={palette.foreground}
            accent={service.accent}
          />
        </svg>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          width,
          top: 742,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: 34,
            fontWeight: 500,
            letterSpacing: "0.16em",
            lineHeight: "44px",
            fontVariantNumeric: "tabular-nums",
            color: palette.muted,
            opacity: interpolate(
              frame,
              [textStart, textStart + f(18)],
              [0, 1],
              ease(EASE.outCubic),
            ),
          }}
        >
          <span style={{ color: service.accent }}>{pad(index + 1)}</span>
          {` / ${pad(total)}`}
        </div>
        <div style={{ ...leadStyle, marginTop: 14 }}>{lead}</div>
        <div style={titleStyle}>{title}</div>
      </div>
    </>
  );
};

/** Story-style progress: one segment per service, fixed to the lens. */
const Progress: React.FC<{
  readonly count: number;
  readonly marks: readonly number[];
  readonly color: string;
  readonly accents: readonly string[];
}> = ({ count, marks, color, accents }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const segment = 58;
  const gap = 12;
  const total = count * segment + (count - 1) * gap;

  return (
    <div
      style={{
        position: "absolute",
        left: (width - total) / 2,
        top: 1178,
        display: "flex",
        gap,
        opacity: interpolate(
          frame,
          [(14 * fps) / 30, (30 * fps) / 30],
          [0, 1],
          ease(EASE.outCubic),
        ),
      }}
    >
      {new Array(count).fill(0).map((_, i) => (
        <div
          key={i}
          style={{
            width: segment,
            height: 5,
            borderRadius: 3,
            backgroundColor: withAlpha(color, 0.2),
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${interpolate(frame, [marks[i], marks[i + 1]], [0, 100], CLAMP)}%`,
              height: "100%",
              borderRadius: 3,
              backgroundColor: accents[i],
            }}
          />
        </div>
      ))}
    </div>
  );
};

/**
 * 8-17 s. The services live side by side on one large artboard. A virtual
 * camera whips from one to the next, so every cut is a real move: the layers
 * shift against each other and the motion blur comes for free.
 */
export const ServicesScene: React.FC<{
  readonly services: readonly Service[];
  readonly palette: Palette;
  readonly timeline: Timeline;
}> = ({ services, palette, timeline }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const count = services.length;
  const sceneDuration = timeline.services.duration;

  const positions: Array<[number, number]> = [[0, 0]];
  for (let k = 1; k < count; k++) {
    const [dx, dy] = STEPS[(k - 1) % STEPS.length];
    positions.push([
      positions[k - 1][0] + dx * width,
      positions[k - 1][1] + dy * height * ROW_PITCH,
    ]);
  }

  let camX = 0;
  let camY = 0;
  let dip = 0;
  for (let k = 1; k < count; k++) {
    const start = timeline.whipStart(k);
    const p = interpolate(
      frame,
      [start, start + timeline.whipDuration],
      [0, 1],
      ease(EASE.inOutCine),
    );
    camX += (positions[k][0] - positions[k - 1][0]) * p;
    camY += (positions[k][1] - positions[k - 1][1]) * p;
    dip += Math.sin(Math.PI * p);
  }

  const titleSize = Math.min(
    172,
    ...services.map(
      (s) =>
        fitText({
          text: s.title,
          withinWidth: 880,
          fontFamily: FONT_FAMILY,
          fontWeight: TITLE_WEIGHT,
          letterSpacing: `${TITLE_TRACKING}em`,
        }).fontSize,
    ),
  );

  // Frames at which each station has the lens, for the progress segments.
  const marks = services.map((_, k) =>
    k === 0
      ? timeline.overlap.toServices
      : timeline.whipStart(k) + timeline.whipDuration,
  );
  marks.push(sceneDuration - timeline.overlap.toComfort);

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          transformOrigin: "50% 40%",
          scale: String(1 - 0.07 * dip),
        }}
      >
        <AbsoluteFill style={{ translate: `${-camX}px ${-camY}px` }}>
          {services.map((service, k) => {
            const from = timeline.stationStart(k);
            const until =
              k < count - 1
                ? timeline.whipStart(k + 1) + timeline.whipDuration
                : sceneDuration;
            return (
              <Sequence
                key={k}
                name={`${service.lead} ${service.title}`}
                from={from}
                durationInFrames={until - from}
                layout="none"
              >
                <div
                  style={{
                    position: "absolute",
                    left: positions[k][0],
                    top: positions[k][1],
                    width,
                    height,
                  }}
                >
                  <ServiceCard
                    service={service}
                    index={k}
                    total={count}
                    variant={VARIANTS[k % VARIANTS.length]}
                    titleSize={titleSize}
                    palette={palette}
                    settle={k === 0 ? 12 : 8}
                    offsetX={camX - positions[k][0]}
                    offsetY={camY - positions[k][1]}
                  />
                </div>
              </Sequence>
            );
          })}
        </AbsoluteFill>
      </AbsoluteFill>

      <Progress
        count={count}
        marks={marks}
        color={palette.foreground}
        accents={services.map((s) => s.accent)}
      />
    </AbsoluteFill>
  );
};
