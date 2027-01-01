import type React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { REELS_SAFE, type SafeInsets } from "../format";

/**
 * QC overlay: tints everything outside the platform safe area. Never enable
 * for a final render.
 */
export const SafeAreaGuides: React.FC<{ readonly insets?: SafeInsets }> = ({
  insets = REELS_SAFE,
}) => {
  const { width, height } = useVideoConfig();
  const tint = "rgba(255, 0, 80, 0.22)";
  const line = "2px dashed rgba(255, 255, 255, 0.7)";

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width,
          height: insets.top,
          background: tint,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          width,
          height: insets.bottom,
          background: tint,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: insets.top,
          width: insets.left,
          height: height - insets.top - insets.bottom,
          background: tint,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: 0,
          top: insets.top,
          width: insets.right,
          height: height - insets.top - insets.bottom,
          background: tint,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: insets.left,
          top: insets.top,
          width: width - insets.left - insets.right,
          height: height - insets.top - insets.bottom,
          outline: line,
        }}
      />
    </AbsoluteFill>
  );
};
