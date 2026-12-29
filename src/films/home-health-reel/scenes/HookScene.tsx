import { fitText } from "@remotion/layout-utils";
import type React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { MaskRise } from "../../../engine/components/Reveal";
import { EASE, ease } from "../../../engine/easing";
import { FONT_FAMILY } from "../../../engine/fonts";
import { LINE, pointsToPath, pulseLinePoints } from "../pulse";
import { PulseLine } from "../PulseLine";
import type { Palette, Phrase } from "../schema";

const WEIGHT = 700;
const TRACKING = "-0.045em";
/** Widest the type may get before the camera push, to stay in the safe area. */
const FIT_WIDTH = 800;
const BLOCK_CENTER_Y = 670;

/**
 * 0-4 s. The question builds one word per beat while the camera pushes in.
 * A line draws under it; the type shoots upwards and the camera follows the
 * line down into the next scene.
 */
export const HookScene: React.FC<{
  readonly words: readonly Phrase[];
  readonly palette: Palette;
}> = ({ words, palette }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const f = (n: number) => (n * fps) / 30;

  const starts = words.map((_, i) => f(8) + i * f(15));
  const lastStart = starts[starts.length - 1];
  const exitAt = f(96);

  const fontSize = Math.min(
    190,
    ...words.map(
      (w) =>
        fitText({
          text: w.text,
          withinWidth: FIT_WIDTH,
          fontFamily: FONT_FAMILY,
          fontWeight: WEIGHT,
          letterSpacing: TRACKING,
        }).fontSize,
    ),
  );
  const lineHeight = fontSize * 1.07;

  // The stack re-centres itself each time a line lands.
  const revealed = starts.reduce(
    (sum, start) =>
      sum +
      interpolate(
        frame,
        [start - f(2), start + f(16)],
        [0, 1],
        ease(EASE.outExpo),
      ),
    0,
  );
  const stackShift = ((words.length - revealed) * lineHeight) / 2;

  // Camera: a steady push-in with a punch on the last word.
  const push = interpolate(
    frame,
    [0, exitAt],
    [0.965, 1.045],
    ease(EASE.linear),
  );
  const punch =
    0.055 *
    spring({
      frame: frame - lastStart,
      fps,
      config: { damping: 13, stiffness: 170, mass: 0.7 },
    });

  const flat = pointsToPath(pulseLinePoints({ width, beats: [] }));
  const lineDraw = interpolate(
    frame,
    [f(74), f(96)],
    [0, 1],
    ease(EASE.inOutCine),
  );
  const lineY = interpolate(
    frame,
    [f(101), f(118)],
    [LINE.hookY, LINE.y],
    ease(EASE.inOutCine),
  );

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          transformOrigin: `50% ${BLOCK_CENTER_Y}px`,
          scale: String(push + punch),
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            width,
            top: BLOCK_CENTER_Y - (words.length * lineHeight) / 2,
            translate: `0 ${stackShift}px`,
            fontSize,
            fontWeight: WEIGHT,
            letterSpacing: TRACKING,
            lineHeight: `${lineHeight}px`,
            textAlign: "center",
          }}
        >
          {words.map((word, i) => {
            const leave = interpolate(
              frame,
              [exitAt + i * f(1), exitAt + f(13) + i * f(1)],
              [0, 1],
              // Cubic, not expo: the peak speed stays low enough for the
              // motion blur samples to overlap into a continuous smear.
              ease(EASE.inCubic),
            );
            return (
              <div
                key={i}
                style={{
                  height: lineHeight,
                  color:
                    word.tone === "strong" ? palette.foreground : palette.muted,
                  translate: `0 ${-leave * 1250}px`,
                  opacity:
                    1 - interpolate(leave, [0.5, 1], [0, 1], ease(EASE.linear)),
                }}
              >
                <MaskRise at={starts[i]} duration={f(22)} tilt={6}>
                  {word.text}
                </MaskRise>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      {lineDraw > 0 ? (
        <AbsoluteFill style={{ translate: `0 ${lineY - LINE.y}px` }}>
          <PulseLine
            d={flat}
            color={palette.clinical}
            glow={palette.clinical}
            clipRight={lineDraw * (width + LINE.overscan)}
          />
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
