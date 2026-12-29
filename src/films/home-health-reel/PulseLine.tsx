import type React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { withAlpha } from "../../engine/color";
import { LINE } from "./pulse";

/**
 * Renders the pulse line. Shared by the opening scene and the reveal scene so
 * the cut between them is invisible.
 */
export const PulseLine: React.FC<{
  readonly d: string;
  readonly color: string;
  readonly glow: string;
  /** Hides the line left of / right of these x positions. */
  readonly clipLeft?: number;
  readonly clipRight?: number;
  /** Fade the line out towards the frame edges. */
  readonly edgeFade?: number;
  readonly children?: React.ReactNode;
}> = ({ d, color, glow, clipLeft, clipRight, edgeFade = 1, children }) => {
  const { width, height } = useVideoConfig();
  const left = Math.max(0, clipLeft ?? 0);
  const right = Math.max(0, width - (clipRight ?? width));
  const fadeStop = 14 * edgeFade;
  const mask =
    edgeFade > 0.001
      ? `linear-gradient(90deg, rgba(0,0,0,${1 - edgeFade}) 0%, #000 ${fadeStop}%, #000 ${100 - fadeStop}%, rgba(0,0,0,${1 - edgeFade}) 100%)`
      : undefined;

  return (
    <AbsoluteFill style={{ maskImage: mask, WebkitMaskImage: mask }}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          position: "absolute",
          overflow: "visible",
          clipPath:
            left > 0 || right > 0
              ? `inset(-200px ${right}px -200px ${left}px)`
              : undefined,
        }}
      >
        <path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={LINE.strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            filter: `drop-shadow(0 0 10px ${withAlpha(glow, 0.75)}) drop-shadow(0 0 34px ${withAlpha(glow, 0.45)})`,
          }}
        />
        {children}
      </svg>
    </AbsoluteFill>
  );
};
