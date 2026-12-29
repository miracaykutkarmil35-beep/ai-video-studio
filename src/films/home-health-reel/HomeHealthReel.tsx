import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import type React from "react";
import { AbsoluteFill, staticFile, useVideoConfig } from "remotion";
import {
  Backdrop,
  type BackdropKeyframe,
} from "../../engine/components/Backdrop";
import { Dust, type DustKeyframe } from "../../engine/components/Dust";
import { Grain, Vignette } from "../../engine/components/Grain";
import { MotionBlur } from "../../engine/components/MotionBlur";
import { SafeAreaGuides } from "../../engine/components/SafeAreaGuides";
import { FONT_STACK, FontGate } from "../../engine/fonts";
import {
  softDissolve,
  zoomThrough,
} from "../../engine/transitions/presentations";
import type { HomeHealthReelProps } from "./schema";
import { ComfortScene } from "./scenes/ComfortScene";
import { HookScene } from "./scenes/HookScene";
import { OutroScene } from "./scenes/OutroScene";
import { HOUSE_DOOR, PulseHomeScene } from "./scenes/PulseHomeScene";
import { ServicesScene } from "./scenes/ServicesScene";
import { buildTimeline } from "./timeline";

export const HOME_HEALTH_SOUNDTRACK = "audio/home-health-reel.wav";

/**
 * "Health is changing its address" - a 25 s vertical brand film for a home
 * healthcare provider. Storyboard:
 *
 *   0-4 s    the question, in kinetic type
 *   4-8 s    a heartbeat line morphs into a home
 *   8-17 s   the services, one camera move each
 *   17-21 s  the calm promise
 *   21-25 s  brand close
 */
export const HomeHealthReel: React.FC<HomeHealthReelProps> = ({
  brand,
  palette,
  hook,
  reveal,
  services,
  comfort,
  soundtrack,
  motionBlur,
  showSafeArea,
}) => {
  const { fps } = useVideoConfig();
  const t = buildTimeline(fps, services.length);
  const s = (n: number) => Math.round((n * fps) / 30);
  const black: [string, string, string] = [
    palette.background,
    palette.background,
    palette.background,
  ];
  const warm: [string, string, string] = [
    palette.warm,
    palette.warmDeep,
    palette.warm,
  ];

  // The backdrop carries the colour story across scenes: black for the
  // question, warm light once the line becomes a home, one hue per service,
  // back to warm, and out to black.
  const backdrop: BackdropKeyframe[] = [
    { frame: 0, intensity: 0, colors: black },
    { frame: t.pulse.from + s(54), intensity: 0, colors: warm },
    { frame: t.pulse.from + s(96), intensity: 0.5, colors: warm },
  ];
  services.forEach((service, k) => {
    const arrive =
      t.services.from +
      (k === 0 ? t.overlap.toServices : t.whipStart(k) + t.whipDuration);
    const leave =
      k < services.length - 1
        ? t.services.from + t.whipStart(k + 1)
        : t.comfort.from;
    const colors: [string, string, string] = [
      service.accent,
      k % 2 === 0 ? palette.warmDeep : palette.warm,
      service.accent,
    ];
    backdrop.push({ frame: arrive, intensity: 0.62, colors });
    backdrop.push({
      frame: Math.max(arrive + 1, leave),
      intensity: 0.62,
      colors,
    });
  });
  backdrop.push(
    {
      frame: t.comfort.from + t.overlap.toComfort,
      intensity: 0.85,
      colors: warm,
    },
    { frame: t.outro.from, intensity: 0.85, colors: warm },
    {
      frame: t.outro.from + t.overlap.toOutro + s(10),
      intensity: 0.2,
      colors: warm,
    },
    { frame: t.total - s(12), intensity: 0.2, colors: warm },
    { frame: t.total - s(1), intensity: 0, colors: warm },
  );

  const dust: DustKeyframe[] = [
    { frame: 0, intensity: 0 },
    { frame: t.pulse.from + s(60), intensity: 0 },
    { frame: t.pulse.from + s(100), intensity: 0.7 },
    { frame: t.services.from + t.overlap.toServices, intensity: 0.45 },
    { frame: t.comfort.from, intensity: 0.45 },
    { frame: t.comfort.from + s(40), intensity: 1 },
    { frame: t.outro.from, intensity: 1 },
    { frame: t.outro.from + s(40), intensity: 0.35 },
    { frame: t.total - s(12), intensity: 0.35 },
    { frame: t.total - s(1), intensity: 0 },
  ];

  return (
    <FontGate>
      <AbsoluteFill
        lang="tr"
        style={{
          backgroundColor: palette.background,
          color: palette.foreground,
          fontFamily: FONT_STACK,
          fontOpticalSizing: "auto",
          fontKerning: "normal",
          textRendering: "geometricPrecision",
          WebkitFontSmoothing: "antialiased",
        }}
      >
        {/* Everything that moves lives inside the shutter. */}
        <MotionBlur
          enabled={motionBlur.enabled}
          samples={motionBlur.samples}
          shutterAngle={motionBlur.shutterAngle}
          background={palette.background}
        >
          <Backdrop base={palette.background} keyframes={backdrop} />
          <Dust color={palette.warm} keyframes={dust} />
          <TransitionSeries>
            <TransitionSeries.Sequence
              name="1 · Soru"
              durationInFrames={t.hook.duration}
            >
              <HookScene words={hook} palette={palette} />
            </TransitionSeries.Sequence>
            <TransitionSeries.Sequence
              name="2 · Nabız → Ev"
              durationInFrames={t.pulse.duration}
            >
              <PulseHomeScene
                lead={reveal.lead}
                headline={reveal.headline}
                palette={palette}
              />
            </TransitionSeries.Sequence>
            <TransitionSeries.Transition
              presentation={zoomThrough({
                originX: HOUSE_DOOR.x,
                originY: HOUSE_DOOR.y,
                exitScale: 9,
              })}
              timing={linearTiming({
                durationInFrames: t.overlap.toServices,
              })}
            />
            <TransitionSeries.Sequence
              name="3 · Hizmetler"
              durationInFrames={t.services.duration}
            >
              <ServicesScene
                services={services}
                palette={palette}
                timeline={t}
              />
            </TransitionSeries.Sequence>
            <TransitionSeries.Transition
              presentation={softDissolve({ blur: 26 })}
              timing={linearTiming({
                durationInFrames: t.overlap.toComfort,
              })}
            />
            <TransitionSeries.Sequence
              name="4 · Konfor"
              durationInFrames={t.comfort.duration}
            >
              <ComfortScene lines={comfort} palette={palette} />
            </TransitionSeries.Sequence>
            <TransitionSeries.Transition
              presentation={softDissolve({ dip: true, blur: 18 })}
              timing={linearTiming({
                durationInFrames: t.overlap.toOutro,
              })}
            />
            <TransitionSeries.Sequence
              name="5 · Kapanış"
              durationInFrames={t.outro.duration}
            >
              <OutroScene
                name={brand.name}
                tagline={brand.tagline}
                url={brand.url}
                palette={palette}
              />
            </TransitionSeries.Sequence>
          </TransitionSeries>
        </MotionBlur>

        <Vignette strength={0.5} />
        <Grain opacity={0.34} />
        {showSafeArea ? <SafeAreaGuides /> : null}
        {soundtrack.enabled ? (
          <Audio
            name="Soundtrack"
            src={staticFile(HOME_HEALTH_SOUNDTRACK)}
            volume={soundtrack.volume}
          />
        ) : null}
      </AbsoluteFill>
    </FontGate>
  );
};
