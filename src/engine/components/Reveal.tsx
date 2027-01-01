import type React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { EASE, ease } from "../easing";

type EasingFn = (t: number) => number;

const MASK_PAD = "0.16em 0.08em 0.22em";
const MASK_PULL = "-0.16em -0.08em -0.22em";

/**
 * Mask reveal: the content rises out of an invisible slot. The slot is padded
 * so accents (Ğ, İ, Ş) and descenders are never clipped once settled.
 */
export const MaskRise: React.FC<{
  readonly at: number;
  readonly duration?: number;
  readonly from?: "bottom" | "top";
  readonly tilt?: number;
  readonly easing?: EasingFn;
  readonly style?: React.CSSProperties;
  readonly children: React.ReactNode;
}> = ({
  at,
  duration = 24,
  from = "bottom",
  tilt = 5,
  easing = EASE.outExpo,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + duration], [0, 1], ease(easing));
  const dir = from === "bottom" ? 1 : -1;

  return (
    <span
      style={{
        display: "inline-block",
        overflow: "hidden",
        padding: MASK_PAD,
        margin: MASK_PULL,
        verticalAlign: "top",
        ...style,
      }}
    >
      <span
        style={{
          display: "inline-block",
          whiteSpace: "pre",
          transformOrigin: from === "bottom" ? "0% 100%" : "0% 0%",
          translate: `0 ${(1 - p) * 135 * dir}%`,
          rotate: `${(1 - p) * tilt * dir}deg`,
          visibility: frame < at ? "hidden" : "visible",
        }}
      >
        {children}
      </span>
    </span>
  );
};

/** Calm reveal: fades up out of a soft blur. */
export const BlurFade: React.FC<{
  readonly at: number;
  readonly duration?: number;
  readonly distance?: number;
  readonly blur?: number;
  readonly style?: React.CSSProperties;
  readonly children: React.ReactNode;
}> = ({ at, duration = 30, distance = 44, blur = 18, style, children }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + duration], [0, 1], ease(EASE.outExpo));
  const o = interpolate(
    frame,
    [at, at + duration * 0.7],
    [0, 1],
    ease(EASE.outCubic),
  );
  const b = (1 - p) * blur;

  return (
    <span
      style={{
        display: "inline-block",
        whiteSpace: "pre",
        opacity: o,
        translate: `0 ${(1 - p) * distance}px`,
        filter: b > 0.05 ? `blur(${b.toFixed(2)}px)` : undefined,
        ...style,
      }}
    >
      {children}
    </span>
  );
};

const splitGraphemes = (text: string): string[] => {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter("tr", { granularity: "grapheme" });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
};

/** Per-character staggered mask reveal. */
export const CharCascade: React.FC<{
  readonly text: string;
  readonly at: number;
  readonly stagger?: number;
  readonly duration?: number;
  readonly style?: React.CSSProperties;
}> = ({ text, at, stagger = 1.4, duration = 20, style }) => {
  const frame = useCurrentFrame();
  const chars = splitGraphemes(text);

  return (
    <span
      style={{
        display: "inline-block",
        overflow: "hidden",
        padding: MASK_PAD,
        margin: MASK_PULL,
        verticalAlign: "top",
        whiteSpace: "pre",
        ...style,
      }}
    >
      {chars.map((char, i) => {
        const start = at + i * stagger;
        const p = interpolate(
          frame,
          [start, start + duration],
          [0, 1],
          ease(EASE.outExpo),
        );
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              translate: `0 ${(1 - p) * 135}%`,
              visibility: frame < start ? "hidden" : "visible",
            }}
          >
            {char}
          </span>
        );
      })}
    </span>
  );
};

/**
 * Slides in sideways while the tracking tightens. Reads as type catching up
 * with a camera pan.
 */
export const TrackSlide: React.FC<{
  readonly at: number;
  readonly duration?: number;
  readonly distance?: number;
  readonly trackingFrom?: number;
  readonly trackingTo: number;
  readonly style?: React.CSSProperties;
  readonly children: React.ReactNode;
}> = ({
  at,
  duration = 26,
  distance = 180,
  trackingFrom = 0.12,
  trackingTo,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + duration], [0, 1], ease(EASE.outExpo));
  const o = interpolate(
    frame,
    [at, at + duration * 0.45],
    [0, 1],
    ease(EASE.outCubic),
  );

  return (
    <span
      style={{
        display: "inline-block",
        whiteSpace: "pre",
        opacity: o,
        translate: `${(1 - p) * distance}px 0`,
        letterSpacing: `${trackingFrom + (trackingTo - trackingFrom) * p}em`,
        ...style,
      }}
    >
      {children}
    </span>
  );
};

/**
 * Variable-font reveal: sharpens out of blur while the weight grows from
 * light to its final value.
 */
export const WeightBloom: React.FC<{
  readonly at: number;
  readonly duration?: number;
  readonly weightFrom?: number;
  readonly weightTo: number;
  readonly style?: React.CSSProperties;
  readonly children: React.ReactNode;
}> = ({ at, duration = 34, weightFrom = 200, weightTo, style, children }) => {
  const frame = useCurrentFrame();
  const p = interpolate(
    frame,
    [at, at + duration],
    [0, 1],
    ease(EASE.outQuint),
  );
  const o = interpolate(
    frame,
    [at, at + duration * 0.5],
    [0, 1],
    ease(EASE.outCubic),
  );
  const b = (1 - p) * 22;

  return (
    <span
      style={{
        display: "inline-block",
        whiteSpace: "pre",
        opacity: o,
        scale: String(1.08 - 0.08 * p),
        filter: b > 0.05 ? `blur(${b.toFixed(2)}px)` : undefined,
        fontVariationSettings: `"wght" ${(weightFrom + (weightTo - weightFrom) * p).toFixed(1)}`,
        ...style,
      }}
    >
      {children}
    </span>
  );
};
