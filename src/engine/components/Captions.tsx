import type { Caption } from "@remotion/captions";
import type React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, ease } from "../easing";

/** One caption page: a phrase that is on screen as a unit. */
export type CaptionPage = {
  readonly startMs: number;
  readonly endMs: number;
  readonly tokens: readonly Caption[];
};

/**
 * Documentary-style subtitles: one phrase at a time, centred, each word
 * lighting up as it is spoken. Timing comes from `Caption` tokens, so the
 * same data can be exported as an .srt.
 */
export const Captions: React.FC<{
  readonly pages: readonly CaptionPage[];
  /** Vertical centre of the caption line in px. */
  readonly y: number;
  readonly maxWidth: number;
  readonly fontSize?: number;
  readonly color: string;
  /** Colour of the word being spoken. */
  readonly highlight: string;
}> = ({ pages, y, maxWidth, fontSize = 40, color, highlight }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const ms = (frame / fps) * 1000;

  // A page appears a touch before its first word and stays until the next
  // page needs the space (or a moment after its last word).
  const LEAD = 90;
  const HOLD = 380;
  const index = pages.findIndex((page, i) => {
    const next = pages[i + 1];
    const end = next
      ? Math.min(page.endMs + HOLD, next.startMs - LEAD)
      : page.endMs + HOLD;
    return ms >= page.startMs - LEAD && ms < end;
  });
  if (index === -1) {
    return null;
  }
  const page = pages[index];
  const next = pages[index + 1];
  const pageEnd = next
    ? Math.min(page.endMs + HOLD, next.startMs - LEAD)
    : page.endMs + HOLD;

  const enter = interpolate(
    ms,
    [page.startMs - LEAD, page.startMs + 130],
    [0, 1],
    ease(EASE.outCubic),
  );
  const exit = interpolate(
    ms,
    [pageEnd - 110, pageEnd],
    [1, 0],
    ease(EASE.inCubic),
  );

  return (
    <div
      style={{
        position: "absolute",
        left: (width - maxWidth) / 2,
        top: y,
        width: maxWidth,
        translate: `0 calc(-50% + ${((1 - enter) * 10).toFixed(2)}px)`,
        opacity: enter * exit,
        textAlign: "center",
        fontSize,
        fontWeight: 600,
        lineHeight: 1.22,
        letterSpacing: "-0.012em",
        textShadow:
          "0 2px 3px rgba(0,0,0,0.75), 0 0 22px rgba(0,0,0,0.85), 0 0 44px rgba(0,0,0,0.6)",
        whiteSpace: "pre-wrap",
      }}
    >
      {page.tokens.map((token, i) => {
        const spoken = interpolate(
          ms,
          [token.startMs - 60, token.startMs + 60],
          [0, 1],
          ease(EASE.outCubic),
        );
        const active = ms >= token.startMs - 60 && ms < token.endMs;
        return (
          <span
            key={i}
            style={{
              color: active ? highlight : color,
              opacity: 0.42 + 0.58 * spoken,
            }}
          >
            {token.text}
          </span>
        );
      })}
    </div>
  );
};
