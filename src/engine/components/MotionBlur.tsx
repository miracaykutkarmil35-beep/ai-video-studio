import type React from "react";
import { AbsoluteFill, Freeze, useCurrentFrame } from "remotion";

/**
 * Real, sampled motion blur: the subtree is rendered at several sub-frame
 * times while the "shutter" is open, and the samples are averaged - the same
 * thing a film camera or After Effects does.
 *
 * The average is built from plain stacked DOM layers: sample `k` is drawn at
 * opacity `1 / k`, which turns normal alpha compositing into a running mean.
 * Compared to the alternatives this
 *   - is deterministic without a GPU (cloud containers, CI runners), where
 *     the canvas-based `<HtmlInCanvasMotionBlur>` intermittently returned
 *     empty frames in our tests, and
 *   - reproduces anything that does not move bit-exactly, so dark gradients
 *     do not band (additive blending of 1/N-weighted samples does).
 *
 * The running mean is only correct for opaque samples, hence the required
 * `background`. Everything inside is mounted `samples` times, so keep
 * per-frame random textures (grain) and audio outside.
 */
export const MotionBlur: React.FC<{
  readonly enabled: boolean;
  /** Sub-frame samples per frame. More = smoother streaks, slower render. */
  readonly samples?: number;
  /** 360 = shutter open for the whole frame, 180 = half of it (film look). */
  readonly shutterAngle?: number;
  /** Opaque base colour painted behind every sample. */
  readonly background: string;
  readonly children: React.ReactNode;
}> = ({ enabled, samples = 16, shutterAngle = 180, background, children }) => {
  const frame = useCurrentFrame();

  if (!enabled || samples <= 1 || shutterAngle <= 0) {
    return (
      <AbsoluteFill style={{ backgroundColor: background }}>
        {children}
      </AbsoluteFill>
    );
  }

  const shutter = shutterAngle / 360;

  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      {new Array(samples).fill(0).map((_, i) => {
        // Samples are spread evenly over the open shutter, centred on the
        // frame so blurred and unblurred renders stay in sync.
        const offset = ((i + 0.5) / samples - 0.5) * shutter;
        return (
          <AbsoluteFill
            key={i}
            style={{ backgroundColor: background, opacity: 1 / (i + 1) }}
          >
            <Freeze frame={frame + offset}>{children}</Freeze>
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};
