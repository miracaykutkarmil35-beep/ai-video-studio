import type React from "react";
import {
  AbsoluteFill,
  interpolate,
  interpolateColors,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { softGlow } from "../../../engine/color";
import { MaskRise } from "../../../engine/components/Reveal";
import { CLAMP, EASE, ease } from "../../../engine/easing";
import {
  HOUSE,
  LINE,
  miniBeatPath,
  pointsToPath,
  pulseLinePoints,
} from "../pulse";
import { PulseLine } from "../PulseLine";
import type { Palette } from "../schema";

/** Point the camera flies into at the end of the scene, in percent. */
export const HOUSE_DOOR = {
  x: 50,
  y: ((LINE.y - HOUSE.wall * 0.5) / 1920) * 100,
} as const;

/**
 * 4-8 s. Two heartbeats run along the line. The second one stops in the
 * middle and morphs into a house; the loose ends retract, the floor closes
 * and the heartbeat moves in.
 */
export const PulseHomeScene: React.FC<{
  readonly lead: string;
  readonly headline: string;
  readonly palette: Palette;
}> = ({ lead, headline, palette }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const f = (n: number) => (n * fps) / 30;
  const cx = width / 2;
  const hw = HOUSE.width / 2;

  // --- Heartbeats -----------------------------------------------------------
  const beatOneX = interpolate(
    frame,
    [f(3), f(33)],
    [-300, width + 300],
    CLAMP,
  );
  const beatTwoX = interpolate(
    frame,
    [f(24), f(52)],
    [-300, cx],
    ease(EASE.outQuint),
  );

  // --- Morph: heartbeat -> house -------------------------------------------
  const morphStart = f(50);
  const morphDuration = f(22);
  const morphStagger = f(9);
  const morph = (u: number) => {
    // The centre of the line (the R peak) leads, the walls follow.
    const delay = Math.abs(u - 0.5) * 2 * morphStagger;
    return interpolate(
      frame,
      [morphStart + delay, morphStart + delay + morphDuration],
      [0, 1],
      ease(EASE.overshoot),
    );
  };
  const morphing = frame >= morphStart;

  const d = pointsToPath(
    pulseLinePoints({
      width,
      beats: [
        { x: beatOneX, amplitude: 250 },
        { x: beatTwoX, amplitude: 300 },
      ],
      morph: morphing ? morph : undefined,
    }),
  );

  const warmth = interpolate(
    frame,
    [f(50), f(78)],
    [0, 1],
    ease(EASE.outCubic),
  );
  const lineColor = interpolateColors(
    warmth,
    [0, 1],
    [palette.clinical, palette.foreground],
  );
  const glowColor = interpolateColors(
    warmth,
    [0, 1],
    [palette.clinical, palette.warm],
  );

  // --- Loose ends retract, floor closes ------------------------------------
  const retract = interpolate(
    frame,
    [f(74), f(94)],
    [0, 1],
    ease(EASE.inOutCine),
  );
  const clipLeft = retract * (cx - hw - LINE.strokeWidth / 2);
  const clipRight = width - retract * (cx - hw - LINE.strokeWidth / 2);
  const floor = interpolate(
    frame,
    [f(78), f(96)],
    [0, 1],
    ease(EASE.inOutSoft),
  );

  // --- The heartbeat moves in ----------------------------------------------
  const innerY = LINE.y - HOUSE.wall * 0.46;
  const inner = miniBeatPath({
    fromX: cx - 104,
    toX: cx + 104,
    y: innerY,
    amplitude: 62,
    centerX: cx,
    halfWidth: 92,
  });
  const innerDraw = interpolate(
    frame,
    [f(84), f(104)],
    [0, 1],
    ease(EASE.inOutSoft),
  );
  const heartbeat =
    spring({
      frame: frame - f(100),
      fps,
      config: { damping: 9, stiffness: 190, mass: 0.6 },
    }) -
    spring({
      frame: frame - f(103),
      fps,
      config: { damping: 16, stiffness: 120, mass: 0.8 },
    });

  const glow = interpolate(frame, [f(54), f(92)], [0, 1], ease(EASE.outCubic));

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          backgroundImage:
            glow > 0.002
              ? softGlow(
                  palette.warm,
                  (0.34 + heartbeat * 0.1) * glow,
                  cx,
                  LINE.y - HOUSE.wall * 0.6,
                  620,
                )
              : undefined,
        }}
      />

      <AbsoluteFill
        style={{
          transformOrigin: `${cx}px ${LINE.y - HOUSE.wall * 0.5}px`,
          scale: String(1 + heartbeat * 0.035),
        }}
      >
        <PulseLine
          d={d}
          color={lineColor}
          glow={glowColor}
          clipLeft={clipLeft}
          clipRight={clipRight}
          edgeFade={1 - retract}
        >
          {floor > 0 ? (
            <>
              <path
                d={`M${cx - hw} ${LINE.y} H${cx - hw + hw * floor}`}
                stroke={lineColor}
                strokeWidth={LINE.strokeWidth}
                strokeLinecap="round"
                fill="none"
              />
              <path
                d={`M${cx + hw} ${LINE.y} H${cx + hw - hw * floor}`}
                stroke={lineColor}
                strokeWidth={LINE.strokeWidth}
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : null}
        </PulseLine>

        {innerDraw > 0 ? (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{ position: "absolute", overflow: "visible" }}
          >
            <defs>
              <linearGradient id="pulse-home-warm" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor={palette.warm} />
                <stop offset="100%" stopColor={palette.warmDeep} />
              </linearGradient>
            </defs>
            <path
              d={inner}
              fill="none"
              stroke="url(#pulse-home-warm)"
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - innerDraw}
            />
          </svg>
        ) : null}
      </AbsoluteFill>

      <div
        style={{
          position: "absolute",
          left: 0,
          width,
          top: LINE.y + 92,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: 78,
            fontWeight: 400,
            letterSpacing: "-0.02em",
            lineHeight: "96px",
            color: palette.muted,
          }}
        >
          <MaskRise at={f(62)} duration={f(24)} tilt={4}>
            {lead}
          </MaskRise>
        </div>
        <div
          style={{
            fontSize: 152,
            fontWeight: 700,
            letterSpacing: "-0.045em",
            lineHeight: "168px",
            color: palette.foreground,
          }}
        >
          <MaskRise at={f(68)} duration={f(26)} tilt={5}>
            {headline}
          </MaskRise>
        </div>
      </div>
    </AbsoluteFill>
  );
};
