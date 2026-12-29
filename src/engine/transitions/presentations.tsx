import type {
  TransitionPresentation,
  TransitionPresentationComponentProps,
} from "@remotion/transitions";
import type React from "react";
import { AbsoluteFill, interpolate, useVideoConfig } from "remotion";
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

type TiltProps = {
  /** Distance travelled, in percent of the frame height. */
  readonly distance: number;
};

const TiltPresentation: React.FC<
  TransitionPresentationComponentProps<TiltProps>
> = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}) => {
  const p = interpolate(
    presentationProgress,
    [0, 1],
    [0, 1],
    ease(EASE.inOutCine),
  );
  const exiting = presentationDirection === "exiting";
  const offset = exiting
    ? p * passedProps.distance
    : (p - 1) * passedProps.distance;

  return (
    <AbsoluteFill
      style={{
        translate: `0 ${offset.toFixed(3)}%`,
        opacity: exiting
          ? interpolate(p, [0.35, 0.9], [1, 0], ease(EASE.linear))
          : interpolate(p, [0.1, 0.65], [0, 1], ease(EASE.linear)),
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** The camera tilts up: the old scene drops away, the new one comes down. */
export const tiltUp = (
  props: Partial<TiltProps> = {},
): TransitionPresentation<TiltProps> => ({
  component: TiltPresentation,
  props: { distance: 42, ...props },
});

type IrisProps = {
  /** Centre of the iris in percent of the frame. */
  readonly originX: number;
  readonly originY: number;
  readonly rim: string;
};

const IrisPresentation: React.FC<
  TransitionPresentationComponentProps<IrisProps>
> = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}) => {
  const { originX, originY, rim } = passedProps;
  const { width, height } = useVideoConfig();
  if (presentationDirection === "exiting") {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  // Far enough to clear the corner furthest from the iris centre.
  const cx = (originX / 100) * width;
  const cy = (originY / 100) * height;
  const reach = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));
  const radius = interpolate(presentationProgress, [0, 1], [0, reach * 1.04], {
    ...ease(EASE.inOutCine),
  });
  const glow = interpolate(
    presentationProgress,
    [0, 0.25, 1],
    [0, 1, 0],
    ease(EASE.linear),
  );
  const at = `${cx.toFixed(1)}px ${cy.toFixed(1)}px`;

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          clipPath: `circle(${radius.toFixed(2)}px at ${at})`,
          // Scale from the iris centre, as if the lens pushes through.
          transformOrigin: at,
          scale: String(
            interpolate(presentationProgress, [0, 1], [1.12, 1], {
              ...ease(EASE.outCubic),
            }),
          ),
        }}
      >
        {children}
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(circle at ${at}, transparent ${Math.max(0, radius - 60).toFixed(2)}px, ${rim} ${radius.toFixed(2)}px, transparent ${(radius + 170).toFixed(2)}px)`,
          opacity: glow,
          mixBlendMode: "screen",
        }}
      />
    </AbsoluteFill>
  );
};

/** The next scene opens out of a point of light. */
export const irisOpen = (
  props: Partial<IrisProps> = {},
): TransitionPresentation<IrisProps> => ({
  component: IrisPresentation,
  props: {
    originX: 50,
    originY: 50,
    rim: "rgba(255, 255, 255, 0.9)",
    ...props,
  },
});

type PullBackProps = {
  readonly exitScale: number;
  readonly enterScale: number;
};

const PullBackPresentation: React.FC<
  TransitionPresentationComponentProps<PullBackProps>
> = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}) => {
  const p = presentationProgress;
  if (presentationDirection === "exiting") {
    return (
      <AbsoluteFill
        style={{
          scale: String(
            interpolate(p, [0, 1], [1, passedProps.exitScale], {
              ...ease(EASE.inOutSoft),
              output: "perceptual-scale",
            }),
          ),
          opacity: interpolate(p, [0.15, 0.75], [1, 0], ease(EASE.inOutSoft)),
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill
      style={{
        scale: String(
          interpolate(p, [0, 1], [passedProps.enterScale, 1], {
            ...ease(EASE.outCubic),
            output: "perceptual-scale",
          }),
        ),
        opacity: interpolate(p, [0.3, 0.95], [0, 1], ease(EASE.inOutSoft)),
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Both scenes recede: the camera pulls back to the bigger picture. */
export const pullBack = (
  props: Partial<PullBackProps> = {},
): TransitionPresentation<PullBackProps> => ({
  component: PullBackPresentation,
  props: { exitScale: 0.78, enterScale: 1.28, ...props },
});
