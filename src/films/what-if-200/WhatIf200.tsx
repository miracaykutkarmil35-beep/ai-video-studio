import type { Caption } from "@remotion/captions";
import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import type React from "react";
import {
  AbsoluteFill,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { softGlow } from "../../engine/color";
import { Captions, type CaptionPage } from "../../engine/components/Captions";
import { Dust, type DustKeyframe } from "../../engine/components/Dust";
import { Grain, Vignette } from "../../engine/components/Grain";
import { MotionBlur } from "../../engine/components/MotionBlur";
import { SafeAreaGuides } from "../../engine/components/SafeAreaGuides";
import { CLAMP } from "../../engine/easing";
import { FONT_STACK, FontGate } from "../../engine/fonts";
import { REELS_SAFE } from "../../engine/format";
import {
  irisOpen,
  pullBack,
  softDissolve,
  tiltUp,
} from "../../engine/transitions/presentations";
import { NARRATION } from "./narration.generated";
import type { WhatIf200Props } from "./schema";
import { CareersScene } from "./scenes/CareersScene";
import { FamilyScene } from "./scenes/FamilyScene";
import { FinaleScene } from "./scenes/FinaleScene";
import { HookScene } from "./scenes/HookScene";
import { LIFESPAN_END, LifespanScene } from "./scenes/LifespanScene";
import { QuestionsScene } from "./scenes/QuestionsScene";
import { SeriesTag } from "./SeriesTag";
import { buildTimeline, CUT } from "./timeline";

export const WHAT_IF_200_AUDIO = {
  score: "audio/what-if-200/score.wav",
  voiceover: "audio/what-if-200/voiceover.wav",
} as const;

/** Narration as caption pages, in the `@remotion/captions` token format. */
const CAPTION_PAGES: CaptionPage[] = NARRATION.flatMap((line) =>
  line.pages.map((page) => ({
    startMs: page.start * 1000,
    endMs: page.end * 1000,
    tokens: page.words.map(
      (word, i): Caption => ({
        text: (i === 0 ? "" : " ") + word.text,
        startMs: word.start * 1000,
        endMs: word.end * 1000,
        timestampMs: ((word.start + word.end) / 2) * 1000,
        confidence: null,
      }),
    ),
  })),
);

/** 1 while the narrator speaks, 0 otherwise, with short ramps. */
const narrating = (seconds: number) => {
  let level = 0;
  for (const line of NARRATION) {
    const up = interpolate(
      seconds,
      [line.start - 0.3, line.start],
      [0, 1],
      CLAMP,
    );
    const down = interpolate(
      seconds,
      [line.end, line.end + 0.45],
      [1, 0],
      CLAMP,
    );
    level = Math.max(level, Math.min(up, down));
  }
  return level;
};

/**
 * "Ya Şöyle Olsaydı? - Bölüm 01: What if people lived to 200?" A 35 s
 * vertical documentary-trailer. Storyboard:
 *
 *   0-4 s    Earth from orbit, the number, the question
 *   4-9 s    a lifetime as a line: 80 is not even half
 *   9-15 s   the city of the future: how many careers fit in a life?
 *   15-21 s  five generations and their family tree
 *   21-28 s  the other side: three open questions
 *   28-35 s  the real question, and the one to the viewer
 */
export const WhatIf200: React.FC<WhatIf200Props> = ({
  series,
  palette,
  hook,
  lifespan,
  careers,
  family,
  questions,
  finale,
  voiceover,
  music,
  captions,
  motionBlur,
  showSafeArea,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tl = buildTimeline(fps);
  const t = frame / fps;
  const f = (seconds: number) => Math.round(seconds * fps);

  const iceDust: DustKeyframe[] = [
    { frame: f(3.7), intensity: 0 },
    { frame: f(4.4), intensity: 0.7 },
    { frame: f(8.7), intensity: 0.7 },
    { frame: f(9.3), intensity: 0 },
    { frame: f(27.8), intensity: 0 },
    { frame: f(28.6), intensity: 0.35 },
    { frame: f(34.9), intensity: 0.35 },
  ];
  const goldDust: DustKeyframe[] = [
    { frame: f(9.0), intensity: 0 },
    { frame: f(9.8), intensity: 0.45 },
    { frame: f(14.7), intensity: 0.45 },
    { frame: f(15.4), intensity: 0.9 },
    { frame: f(20.6), intensity: 0.9 },
    { frame: f(21.5), intensity: 0 },
  ];

  // A warm light leak carries the cut from the city to the family.
  const leak = interpolate(
    t,
    [CUT.family - 0.55, CUT.family, CUT.family + 0.6],
    [0, 1, 0],
    CLAMP,
  );
  const leakX = interpolate(
    t,
    [CUT.family - 0.55, CUT.family + 0.6],
    [-0.2, 1.2],
    CLAMP,
  );

  // The music only makes room when there is a narrator to make room for.
  const duck = (audioFrame: number) =>
    music.volume *
    (voiceover.enabled
      ? 1 - (1 - music.duck) * narrating(audioFrame / fps)
      : 1);
  const safeBottom = height - REELS_SAFE.bottom;

  return (
    <FontGate>
      <AbsoluteFill
        lang="tr"
        style={{
          backgroundColor: palette.night,
          color: palette.ice,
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
          background={palette.night}
        >
          <TransitionSeries>
            <TransitionSeries.Sequence
              name="1 · 200"
              durationInFrames={tl.hook.duration}
            >
              <HookScene
                startsAt={tl.hook.startsAt}
                copy={hook}
                palette={palette}
              />
            </TransitionSeries.Sequence>
            <TransitionSeries.Transition
              presentation={tiltUp()}
              timing={linearTiming({ durationInFrames: tl.overlap.toLifespan })}
            />
            <TransitionSeries.Sequence
              name="2 · Yaşam çizgisi"
              durationInFrames={tl.lifespan.duration}
            >
              <LifespanScene
                startsAt={tl.lifespan.startsAt}
                copy={lifespan}
                palette={palette}
              />
            </TransitionSeries.Sequence>
            <TransitionSeries.Transition
              presentation={irisOpen({
                originX: (LIFESPAN_END.x / width) * 100,
                originY: (LIFESPAN_END.y / height) * 100,
              })}
              timing={linearTiming({ durationInFrames: tl.overlap.toCareers })}
            />
            <TransitionSeries.Sequence
              name="3 · Kariyerler"
              durationInFrames={tl.careers.duration}
            >
              <CareersScene
                startsAt={tl.careers.startsAt}
                copy={careers}
                palette={palette}
              />
            </TransitionSeries.Sequence>
            <TransitionSeries.Transition
              presentation={softDissolve({ blur: 24 })}
              timing={linearTiming({ durationInFrames: tl.overlap.toFamily })}
            />
            <TransitionSeries.Sequence
              name="4 · Aile"
              durationInFrames={tl.family.duration}
            >
              <FamilyScene
                startsAt={tl.family.startsAt}
                copy={family}
                palette={palette}
              />
            </TransitionSeries.Sequence>
            <TransitionSeries.Transition
              presentation={pullBack()}
              timing={linearTiming({
                durationInFrames: tl.overlap.toQuestions,
              })}
            />
            <TransitionSeries.Sequence
              name="5 · Sorular"
              durationInFrames={tl.questions.duration}
            >
              <QuestionsScene
                startsAt={tl.questions.startsAt}
                copy={questions}
                palette={palette}
              />
            </TransitionSeries.Sequence>
            <TransitionSeries.Transition
              presentation={softDissolve({ dip: true, blur: 16 })}
              timing={linearTiming({ durationInFrames: tl.overlap.toFinale })}
            />
            <TransitionSeries.Sequence
              name="6 · Final"
              durationInFrames={tl.finale.duration}
            >
              <FinaleScene
                startsAt={tl.finale.startsAt}
                copy={finale}
                series={series}
                number={hook.number}
                palette={palette}
              />
            </TransitionSeries.Sequence>
          </TransitionSeries>

          <Dust color={palette.ice} keyframes={iceDust} count={70} seed="ice" />
          <Dust
            color={palette.gold}
            keyframes={goldDust}
            count={70}
            seed="gold"
          />
          {leak > 0.002 ? (
            <AbsoluteFill
              style={{
                backgroundImage: `${softGlow(palette.gold, 0.75 * leak, width * leakX, height * 0.42, width * 1.1)}, ${softGlow(palette.goldDeep, 0.5 * leak, width * (leakX - 0.25), height * 0.7, width * 0.9)}`,
                mixBlendMode: "screen",
              }}
            />
          ) : null}

          <SeriesTag
            series={series}
            palette={palette}
            from={2.5}
            to={32.4}
            questions={[CUT.questions + 0.2, CUT.finale + 0.2]}
          />
          {captions ? (
            <Captions
              pages={CAPTION_PAGES}
              y={safeBottom - 54}
              maxWidth={860}
              fontSize={40}
              color={palette.ice}
              highlight={palette.gold}
            />
          ) : null}
        </MotionBlur>

        <Vignette strength={0.5} />
        <Grain opacity={0.3} />
        {showSafeArea ? <SafeAreaGuides /> : null}
        {music.enabled ? (
          <Audio
            name="Müzik"
            src={staticFile(WHAT_IF_200_AUDIO.score)}
            volume={duck}
          />
        ) : null}
        {voiceover.enabled ? (
          <Audio
            name="Seslendirme"
            src={staticFile(WHAT_IF_200_AUDIO.voiceover)}
            volume={voiceover.volume}
          />
        ) : null}
      </AbsoluteFill>
    </FontGate>
  );
};
