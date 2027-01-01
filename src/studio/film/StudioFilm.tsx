import type React from "react";
import { useCallback, useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { z } from "zod";
import { Grain, Vignette } from "../../engine/components/Grain";
import { SafeAreaGuides } from "../../engine/components/SafeAreaGuides";
import { FONT_STACK, FontGate } from "../../engine/fonts";
import {
  masterFilmPlanSchema,
  narrationTimingSchema,
  type PlanOverlay,
} from "../plan/schema";
import { estimateNarration } from "../plan/timing";
import { project as projectPoint } from "../world/camera";
import type { Vec3 } from "../world/math";
import { WorldStage } from "../world/WorldStage";
import { CoverTitle, Header, Subtitles } from "./chrome";
import { FilmProvider, type Film } from "./context";
import { AnchorLabel, LatitudeBand, OrbitCircle } from "./overlays/anchored";
import { Foreground } from "./overlays/Foreground";
import { RingParticles } from "./overlays/RingParticles";
import { Birds, Clip, DepthPlate, Motes } from "./overlays/media";
import { FieldLines, Satellites, SolarWind } from "./overlays/space";
import {
  EndCard,
  HookTitle,
  LocationTag,
  Outro,
  Notice,
  Provenance,
  Stat,
  Veil,
} from "./overlays/text";
import { resolveWorld } from "./resolve";

export const studioFilmSchema = z.object({
  plan: masterFilmPlanSchema,
  /** Timing of the recorded narration. Estimated from the text if absent. */
  narration: narrationTimingSchema.nullable(),
  captions: z.boolean(),
  /** Hide all type: used for clean plates. */
  clean: z.boolean(),
  /** Draw the Instagram cover instead of the film's own type. */
  cover: z.boolean(),
  showSafeArea: z.boolean(),
});
export type StudioFilmProps = z.infer<typeof studioFilmSchema>;

/** Vertical centre of the subtitles. Bottom edge of the Reels safe area. */
const SUBTITLE_Y = 1150;

/** Layers below the type, in paint order. */
const WORLD_LAYERS = new Set<PlanOverlay["type"]>([
  "ringParticles",
  "foreground",
  "fieldLines",
  "solarWind",
  "satellites",
  "clip",
  "plate",
  "birds",
  "motes",
]);

const renderOverlay = (overlay: PlanOverlay, key: number) => {
  switch (overlay.type) {
    case "hookTitle":
      return <HookTitle key={key} overlay={overlay} />;
    case "anchorLabel":
      return <AnchorLabel key={key} overlay={overlay} />;
    case "orbitCircle":
      return <OrbitCircle key={key} overlay={overlay} />;
    case "stat":
      return <Stat key={key} overlay={overlay} />;
    case "latitudeBand":
      return <LatitudeBand key={key} overlay={overlay} />;
    case "locationTag":
      return <LocationTag key={key} overlay={overlay} />;
    case "ringParticles":
      return <RingParticles key={key} overlay={overlay} />;
    case "foreground":
      return <Foreground key={key} overlay={overlay} />;
    case "veil":
      return <Veil key={key} overlay={overlay} />;
    case "outro":
      return <Outro key={key} overlay={overlay} />;
    case "fieldLines":
      return <FieldLines key={key} overlay={overlay} />;
    case "solarWind":
      return <SolarWind key={key} overlay={overlay} />;
    case "satellites":
      return <Satellites key={key} overlay={overlay} />;
    case "clip":
      return <Clip key={key} overlay={overlay} />;
    case "plate":
      return <DepthPlate key={key} overlay={overlay} />;
    case "birds":
      return <Birds key={key} overlay={overlay} />;
    case "motes":
      return <Motes key={key} overlay={overlay} />;
    case "notice":
      return <Notice key={key} overlay={overlay} />;
    case "provenance":
      return <Provenance key={key} overlay={overlay} />;
    case "endCard":
      return <EndCard key={key} overlay={overlay} />;
    default:
      return null;
  }
};

/**
 * One film, drawn from its Master Film Plan.
 *
 * There is exactly one timeline: the composition's frame counter. Camera,
 * light, grade, overlays and subtitles are all functions of it. The film has
 * no scenes in the React tree - no <Sequence>, no per-scene clock that could
 * restart - so a render segment boundary is just another frame.
 */
export const StudioFilm: React.FC<StudioFilmProps> = ({
  plan,
  narration,
  captions,
  clean,
  cover,
  showSafeArea,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const world = useMemo(() => resolveWorld(plan, t), [plan, t]);
  const timing = useMemo(
    () => narration ?? estimateNarration(plan),
    [narration, plan],
  );
  const project = useCallback(
    (point: Vec3) => projectPoint(world.camera, point, width, height),
    [world, width, height],
  );
  const film: Film = { plan, t, fps, width, height, world, project };
  const active = plan.overlays
    .map((overlay, index) => ({ overlay, index }))
    .filter(({ overlay }) => t >= overlay.from && t < overlay.to);
  const { palette, grain, vignette } = plan.visualBible;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000", fontFamily: FONT_STACK }}>
      <FontGate>
        <FilmProvider value={film}>
          {plan.world.stage === "none" ? null : (
            <WorldStage
              state={world}
              width={width}
              height={height}
              ringSeed={plan.world.ringSeed}
            />
          )}
          {active
            .filter(({ overlay }) => WORLD_LAYERS.has(overlay.type))
            .map(({ overlay, index }) => renderOverlay(overlay, index))}
          <Vignette strength={vignette} />
          {active
            .filter(
              ({ overlay }) =>
                overlay.type === "veil" && overlay.kind !== "black",
            )
            .map(({ overlay, index }) => renderOverlay(overlay, index))}
          {cover ? <CoverTitle /> : null}
          {clean || cover ? null : (
            <AbsoluteFill style={{ color: palette.ice }}>
              {active
                .filter(
                  ({ overlay }) =>
                    !WORLD_LAYERS.has(overlay.type) && overlay.type !== "veil",
                )
                .map(({ overlay, index }) => renderOverlay(overlay, index))}
              <Header timing={timing} />
              {captions ? <Subtitles timing={timing} y={SUBTITLE_Y} /> : null}
            </AbsoluteFill>
          )}
          {/* The closing fade covers the type as well. */}
          {active
            .filter(
              ({ overlay }) =>
                overlay.type === "veil" && overlay.kind === "black",
            )
            .map(({ overlay, index }) => renderOverlay(overlay, index))}
          <Grain opacity={grain} />
          {showSafeArea ? <SafeAreaGuides /> : null}
        </FilmProvider>
      </FontGate>
    </AbsoluteFill>
  );
};
