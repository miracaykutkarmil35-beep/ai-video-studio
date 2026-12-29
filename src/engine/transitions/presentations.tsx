import type {
  TransitionPresentation,
  TransitionPresentationComponentProps,
} from "@remotion/transitions";
import type React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { EASE, ease } from "../easing";

type ZoomThroughProps = {
  /** Point the camera flies into, in percent of the frame. */
  readonly originX: number;
  readonly originY: number;
  readonly exitScale: number;
};

const ZoomThroughPresentation: React.FC<
  TransitionPresentationComponentProps<ZoomThroughProps>
> = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}) => {
  const p = presentationProgress;

  if (presentationDirection === "exiting") {
    const scale = interpolate(p, [0, 1], [1, passedProps.exitScale], {
      ...ease(EASE.inExpo),
      output: "perceptual-scale",
    });
    return (
      <AbsoluteFill
        style={{
          transformOrigin: `${passedProps.originX}% ${passedProps.originY}%`,
          scale: String(scale),
          opacity: interpolate(p, [0.5, 0.92], [1, 0], ease(EASE.inCubic)),
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        transformOrigin: "50% 40%",
        scale: String(
          interpolate(p, [0.2, 1], [0.6, 1], {
            ...ease(EASE.outExpo),
            output: "perceptual-scale",
          }),
        ),
        opacity: interpolate(p, [0.35, 0.85], [0, 1], ease(EASE.outCubic)),
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** The camera flies through a point of the outgoing scene into the next. */
export const zoomThrough = (
  props: Partial<ZoomThroughProps> = {},
): TransitionPresentation<ZoomThroughProps> => ({
  component: ZoomThroughPresentation,
  props: { originX: 50, originY: 50, exitScale: 9, ...props },
});

type SoftDissolveProps = {
  /** Fully clear the outgoing scene before the incoming one appears. */
  readonly dip: boolean;
  readonly blur: number;
};

const SoftDissolvePresentation: React.FC<
  TransitionPresentationComponentProps<SoftDissolveProps>
> = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}) => {
  const p = presentationProgress;
  const exiting = presentationDirection === "exiting";
  const range: [number, number] = passedProps.dip
    ? exiting
      ? [0, 0.55]
      : [0.45, 1]
    : [0, 1];
  const local = interpolate(p, range, [0, 1], ease(EASE.inOutSoft));
  const visible = exiting ? 1 - local : local;
  const blur = (1 - visible) * passedProps.blur;

  return (
    <AbsoluteFill
      style={{
        opacity: visible,
        scale: String(exiting ? 1 + 0.05 * local : 0.96 + 0.04 * local),
        filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Defocus dissolve: scenes melt into one another through a soft blur. */
export const softDissolve = (
  props: Partial<SoftDissolveProps> = {},
): TransitionPresentation<SoftDissolveProps> => ({
  component: SoftDissolvePresentation,
  props: { dip: false, blur: 22, ...props },
});
