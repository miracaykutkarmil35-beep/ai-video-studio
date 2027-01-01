import type React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { withAlpha } from "../../engine/color";
import { EASE } from "../../engine/easing";
import { REELS_SAFE } from "../../engine/format";
import type { Palette, WhatIf200Props } from "./schema";
import { span } from "./shared";

/**
 * Running header: the series name and, always in view, the note that this
 * is a hypothetical scenario. While the open questions are on screen the
 * note says so explicitly.
 */
export const SeriesTag: React.FC<{
  readonly series: WhatIf200Props["series"];
  readonly palette: Palette;
  readonly from: number;
  readonly to: number;
  /** Film times between which the questions disclaimer is shown. */
  readonly questions: readonly [number, number];
}> = ({ series, palette, from, to, questions }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const t = frame / fps;
  const show =
    span(t, from, from + 0.7, EASE.outExpo) *
    (1 - span(t, to - 0.4, to, EASE.inCubic));
  if (show <= 0.001) {
    return null;
  }
  const swap =
    span(t, questions[0], questions[0] + 0.5, EASE.inOutSoft) *
    (1 - span(t, questions[1] - 0.5, questions[1], EASE.inOutSoft));

  const pill: React.CSSProperties = {
    position: "absolute",
    right: 0,
    top: "50%",
    padding: "9px 18px 9px 20px",
    borderRadius: 999,
    border: `1.5px solid ${withAlpha(palette.gold, 0.55)}`,
    backgroundColor: withAlpha(palette.night, 0.45),
    color: palette.gold,
    whiteSpace: "nowrap",
  };

  return (
    <div
      style={{
        position: "absolute",
        left: REELS_SAFE.left,
        width: width - REELS_SAFE.left - REELS_SAFE.right,
        top: REELS_SAFE.top + 6,
        height: 44,
        opacity: show,
        translate: `0 ${((1 - show) * -14).toFixed(2)}px`,
        fontSize: 21,
        fontWeight: 600,
        letterSpacing: "0.16em",
        textShadow: `0 2px 14px ${withAlpha(palette.night, 0.9)}`,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: "50%",
          translate: "0 -50%",
          color: withAlpha(palette.ice, 0.9),
          whiteSpace: "nowrap",
        }}
      >
        {series.title}
      </div>
      <div
        style={{
          ...pill,
          translate: `0 calc(-50% + ${(swap * -12).toFixed(2)}px)`,
          opacity: 1 - swap,
        }}
      >
        {series.disclaimer}
      </div>
      <div
        style={{
          ...pill,
          translate: `0 calc(-50% + ${((1 - swap) * 12).toFixed(2)}px)`,
          opacity: swap,
        }}
      >
        {series.questionsDisclaimer}
      </div>
    </div>
  );
};
