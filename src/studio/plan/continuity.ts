import { resolveWorld } from "../film/resolve";
import { dot } from "../world/math";
import { sampleTrack } from "../world/tracks";
import type { MasterFilmPlan, NarrationTiming } from "./schema";
import { estimateNarration } from "./timing";

/**
 * The Cinematic Continuity Engine, plan level.
 *
 * It walks the film's global timeline frame by frame - the same function the
 * renderer draws from - and records the state of camera, light and grade at
 * the start and end of every scene. It then checks that nothing jumps where
 * it should not: inside a take, across scene changes, and above all at the
 * moments where the renderer will cut the film into segments.
 *
 * It also audits the plan's bookkeeping: every stated fact has a source,
 * every asset a licence, every hypothetical image is flagged as such.
 *
 * Pure function of the plan: runs in the pipeline, in tests and in the panel.
 */

export type MomentState = {
  readonly t: number;
  readonly camera: {
    readonly lat: number;
    readonly lon: number;
    readonly altitudeRadii: number;
    readonly fov: number;
    readonly take: number;
    /** Degrees per second the view direction is turning. */
    readonly turnSpeed: number;
    /** Relative change of distance from the planet's centre, per second. */
    readonly travelSpeed: number;
  };
  readonly light: {
    readonly sunElevationAtCamera: number;
    readonly exposure: number;
    readonly warmth: number;
  };
  readonly world: {
    readonly ringOpacity: number;
    readonly skin: number;
  };
  readonly narration: string | null;
  readonly music: string | null;
};

export type ContinuityReport = {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly scenes: readonly {
    readonly id: string;
    readonly transitionIn: string;
    readonly start: MomentState;
    readonly end: MomentState;
  }[];
  /** What is carried across each render-segment boundary. */
  readonly boundaries: readonly {
    readonly t: number;
    readonly state: MomentState;
    readonly cameraMoving: boolean;
    readonly soundCrossing: readonly string[];
    readonly overlaysCrossing: readonly string[];
    readonly speechCrossing: string | null;
  }[];
  readonly maxima: {
    readonly turnPerFrame: number;
    readonly fovStep: number;
    readonly exposureStep: number;
  };
};

const deg = (rad: number) => (rad * 180) / Math.PI;
const round = (v: number, digits = 3) => Number(v.toFixed(digits));

export const checkContinuity = (
  plan: MasterFilmPlan,
  narration: NarrationTiming | null = null,
): ContinuityReport => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { fps, durationSeconds: duration, renderSegments } = plan.format;
  const frames = Math.round(duration * fps);
  const timing = narration ?? estimateNarration(plan);
  const { limits } = plan.continuity;

  const stateAt = (t: number): MomentState => {
    const clamped = Math.min(duration - 1 / fps, Math.max(0, t));
    const dt = 1 / fps;
    const a = resolveWorld(plan, Math.max(0, clamped - dt / 2));
    const b = resolveWorld(plan, Math.min(duration, clamped + dt / 2));
    const world = resolveWorld(plan, clamped);
    const turn = deg(
      Math.acos(
        Math.min(1, Math.max(-1, dot(a.camera.forward, b.camera.forward))),
      ),
    );
    const ra = 1 + a.camera.altitude;
    const rb = 1 + b.camera.altitude;
    const line = timing.lines.find(
      (l) => clamped * 1000 >= l.startMs && clamped * 1000 < l.endMs,
    );
    const section = plan.music.sections.find(
      (s) => clamped >= s.from && clamped < s.to,
    );
    const warmth = (world.grade.tint[0] - 1) / 0.07;
    return {
      t: round(clamped),
      camera: {
        lat: round(world.camera.lat, 2),
        lon: round(world.camera.lon, 2),
        altitudeRadii: Number(world.camera.altitude.toPrecision(4)),
        fov: round(world.camera.fov, 2),
        take: world.camera.take,
        turnSpeed: round(turn * fps, 2),
        travelSpeed: round(Math.abs(Math.log(rb / ra)) * fps, 3),
      },
      light: {
        sunElevationAtCamera: round(world.sunElevation, 1),
        exposure: round(world.exposure),
        warmth: round(warmth, 2),
      },
      world: {
        ringOpacity: round(world.rings.opacity),
        skin: round(world.skin),
      },
      narration: line?.id ?? null,
      music: section?.name ?? null,
    };
  };

  // --- Structure -----------------------------------------------------------
  const scenes = plan.scenes;
  if (scenes[0].from !== 0) {
    errors.push(`First scene starts at ${scenes[0].from} s, not at 0.`);
  }
  if (Math.abs(scenes[scenes.length - 1].to - duration) > 1e-6) {
    errors.push(
      `Last scene ends at ${scenes[scenes.length - 1].to} s, film is ${duration} s.`,
    );
  }
  scenes.forEach((scene, i) => {
    if (i > 0 && Math.abs(scene.from - scenes[i - 1].to) > 1e-6) {
      errors.push(
        `Gap or overlap between scenes ${scenes[i - 1].id} and ${scene.id}.`,
      );
    }
    if (i === 0 && scene.transitionIn.type !== "opening") {
      errors.push("The first scene must open the film.");
    }
    if (i > 0 && scene.transitionIn.type === "opening") {
      errors.push(
        `Scene ${scene.id} re-opens the film; only the first scene may.`,
      );
    }
  });
  const sections = plan.music.sections;
  sections.forEach((section, i) => {
    if (i > 0 && Math.abs(section.from - sections[i - 1].to) > 1e-6) {
      errors.push(`Music has a gap or overlap before "${section.name}".`);
    }
  });
  if (
    sections[0].from !== 0 ||
    Math.abs(sections[sections.length - 1].to - duration) > 1e-6
  ) {
    errors.push("Music does not cover the whole film.");
  }

  // --- Frame-by-frame walk ----------------------------------------------------
  // Footage or a plate that fills the frame hides the world behind it. The
  // world camera may change takes there: the viewer cannot see it happen.
  const covered = (t: number) =>
    plan.overlays.some(
      (o) =>
        (o.type === "clip" || o.type === "plate") &&
        t >= o.from &&
        t <= o.to &&
        sampleTrack(o.opacity, t) >= 0.999,
    );
  const takeStarts = plan.world.camera.takes
    .map((take) => take.keys[0].t)
    .slice(1);
  let maxTurn = 0;
  let maxFov = 0;
  let maxExposure = 1;
  let previous = resolveWorld(plan, 0);
  for (let frame = 1; frame < frames; frame++) {
    const t = frame / fps;
    const world = resolveWorld(plan, t);
    const cut = world.camera.take !== previous.camera.take;
    if (cut && !covered(t)) {
      const scene = scenes.find((s) => Math.abs(s.from - t) <= 1.5 / fps);
      if (!scene) {
        errors.push(
          `Camera cut at ${t.toFixed(2)} s does not fall on a scene change.`,
        );
      } else if (scene.transitionIn.type === "continuous") {
        errors.push(
          `Scene ${scene.id} is marked continuous but the camera cuts at ${t.toFixed(2)} s.`,
        );
      }
    } else if (!cut) {
      const turn = deg(
        Math.acos(
          Math.min(
            1,
            Math.max(-1, dot(previous.camera.forward, world.camera.forward)),
          ),
        ),
      );
      const fovStep = Math.abs(world.camera.fov - previous.camera.fov);
      maxTurn = Math.max(maxTurn, turn);
      maxFov = Math.max(maxFov, fovStep);
      if (turn > limits.maxTurnPerFrame) {
        errors.push(
          `Camera turns ${turn.toFixed(1)}° in one frame at ${t.toFixed(2)} s.`,
        );
      }
      if (fovStep > limits.maxFovStep) {
        errors.push(
          `Field of view jumps ${fovStep.toFixed(2)}° in one frame at ${t.toFixed(2)} s.`,
        );
      }
    }
    // Exposure is checked across cuts as well: a cut may change the shot,
    // not the brightness of the film.
    if (previous.exposure > 0.05 && world.exposure > 0.05) {
      const ratio = Math.max(
        world.exposure / previous.exposure,
        previous.exposure / world.exposure,
      );
      maxExposure = Math.max(maxExposure, ratio);
      if (ratio > limits.maxExposureStep) {
        errors.push(
          `Exposure jumps by ${ratio.toFixed(2)}x in one frame at ${t.toFixed(2)} s.`,
        );
      }
    }
    if (world.exposure < 0.15 && t > 1 && t < duration - 1) {
      errors.push(
        `The picture goes dark at ${t.toFixed(2)} s (exposure ${world.exposure.toFixed(2)}).`,
      );
    }
    previous = world;
  }

  // --- Render-segment boundaries ---------------------------------------------
  const boundaryTimes = Array.from(
    { length: renderSegments - 1 },
    (_, i) => ((i + 1) * duration) / renderSegments,
  );
  const boundaries = boundaryTimes.map((t) => {
    const state = stateAt(t);
    const near = (x: number, tolerance: number) => Math.abs(x - t) <= tolerance;
    for (const scene of scenes.slice(1)) {
      if (near(scene.from, 0.4)) {
        errors.push(
          `Scene ${scene.id} starts ${Math.abs(scene.from - t).toFixed(2)} s from the render boundary at ${t} s: the segmentation would shape the film.`,
        );
      }
    }
    for (const start of takeStarts) {
      if (near(start, 0.5)) {
        errors.push(`A camera cut sits on the render boundary at ${t} s.`);
      }
    }
    for (const section of sections.slice(1)) {
      if (near(section.from, 0.3)) {
        errors.push(
          `Music section "${section.name}" starts on the render boundary at ${t} s.`,
        );
      }
    }
    for (const overlay of plan.overlays) {
      if (
        overlay.type === "veil" &&
        overlay.kind === "black" &&
        overlay.from < t + 1 &&
        overlay.to > t - 1
      ) {
        errors.push(`A fade to black sits near the render boundary at ${t} s.`);
      }
      if (near(overlay.from, 2 / fps) || near(overlay.to, 2 / fps)) {
        warnings.push(
          `Overlay "${overlay.type}" starts or ends exactly on the render boundary at ${t} s.`,
        );
      }
    }
    const soundCrossing = plan.sfx
      .filter((cue) => cue.at < t && cue.at + (cue.duration ?? 0.8) > t)
      .map((cue) => `${cue.type} @ ${cue.at}`);
    const section = sections.find((s) => t > s.from && t < s.to);
    if (section) {
      soundCrossing.push(`music: ${section.name}`);
    }
    const overlaysCrossing = plan.overlays
      .filter((overlay) => overlay.from < t - 0.2 && overlay.to > t + 0.2)
      .map((overlay) => overlay.type);
    const speech = timing.lines.find(
      (l) => l.startMs < t * 1000 && l.endMs > t * 1000,
    );
    const cameraMoving =
      state.camera.turnSpeed > 0.05 || state.camera.travelSpeed > 0.002;
    if (!cameraMoving && overlaysCrossing.length === 0) {
      warnings.push(
        `Nothing in the picture carries across the render boundary at ${t} s.`,
      );
    }
    if (soundCrossing.length < 2) {
      warnings.push(
        `No sound cue bridges the render boundary at ${t} s besides the music.`,
      );
    }
    return {
      t,
      state,
      cameraMoving,
      soundCrossing,
      overlaysCrossing,
      speechCrossing: speech?.id ?? null,
    };
  });

  // --- Narration ----------------------------------------------------------------
  timing.lines.forEach((line, i) => {
    if (i > 0 && line.startMs < timing.lines[i - 1].endMs) {
      errors.push(
        `Narration lines ${timing.lines[i - 1].id} and ${line.id} overlap.`,
      );
    }
    if (line.endMs > duration * 1000) {
      // Before the voice exists the timing is an estimate, not a measurement.
      (narration ? errors : warnings).push(
        narration
          ? `Narration line ${line.id} runs past the end of the film.`
          : `Narration line ${line.id} is estimated to run past the end of the film.`,
      );
    }
    const planned = plan.narration.lines.find((l) => l.id === line.id);
    // Lines that share an anchor form one paragraph: only its first line is
    // expected at the anchor, the others follow at the narrator's own pace.
    const follows = i > 0 && planned?.at === plan.narration.lines[i - 1]?.at;
    if (planned && !follows && line.startMs / 1000 - planned.at > 0.5) {
      warnings.push(
        `Narration line ${line.id} starts ${(line.startMs / 1000 - planned.at).toFixed(2)} s later than planned.`,
      );
    }
    if (narration && !line.verified) {
      errors.push(
        `Narration line ${line.id} did not read back as written ("${line.heard}").`,
      );
    }
  });

  // --- Facts, sources, licences ---------------------------------------------------
  const sourceIds = new Set(plan.research.sources.map((s) => s.id));
  const factIds = new Set(plan.research.facts.map((f) => f.id));
  const inferenceIds = new Set(plan.research.inferences.map((i) => i.id));
  for (const fact of plan.research.facts) {
    for (const id of fact.sourceIds) {
      if (!sourceIds.has(id)) {
        errors.push(`Fact ${fact.id} cites unknown source "${id}".`);
      }
    }
  }
  for (const source of plan.research.sources) {
    if (!source.url.startsWith("https://")) {
      errors.push(`Source ${source.id} has no https address.`);
    }
  }
  for (const line of plan.narration.lines) {
    for (const id of line.basis) {
      if (!factIds.has(id) && !inferenceIds.has(id) && !sourceIds.has(id)) {
        errors.push(`Narration line ${line.id} rests on unknown item "${id}".`);
      }
    }
    if (
      (line.claim === "fact" || line.claim === "hypothesis") &&
      !line.basis.some((id) => factIds.has(id))
    ) {
      errors.push(
        `Narration line ${line.id} is presented as ${line.claim} without a sourced fact.`,
      );
    }
    if (
      line.claim === "hypothetical" &&
      line.basis.some((id) => factIds.has(id)) &&
      !line.basis.some((id) => inferenceIds.has(id))
    ) {
      warnings.push(
        `Narration line ${line.id} is hypothetical but cites only facts.`,
      );
    }
  }
  const sceneIds = new Set(scenes.map((s) => s.id));
  for (const asset of plan.assets) {
    if (!asset.licence.trim()) {
      errors.push(`Asset ${asset.id} has no licence on record.`);
    }
    for (const id of asset.usedIn) {
      if (!sceneIds.has(id)) {
        errors.push(`Asset ${asset.id} is listed for unknown scene "${id}".`);
      }
    }
  }
  if (!plan.assets.some((a) => a.depictsHypothetical)) {
    warnings.push("No asset is flagged as depicting a hypothetical scene.");
  }

  return {
    ok: errors.length === 0,
    errors: [...new Set(errors)],
    warnings: [...new Set(warnings)],
    scenes: scenes.map((scene) => ({
      id: scene.id,
      transitionIn: scene.transitionIn.type,
      start: stateAt(scene.from),
      end: stateAt(scene.to - 1 / fps),
    })),
    boundaries,
    maxima: {
      turnPerFrame: round(maxTurn, 2),
      fovStep: round(maxFov, 3),
      exposureStep: round(maxExposure, 3),
    },
  };
};
