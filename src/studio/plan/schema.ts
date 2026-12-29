import { z } from "zod";

/**
 * The Master Film Plan.
 *
 * One document describes one whole film: what is known, what is imagined,
 * what is said, what is seen and heard, and when. Every module of the studio
 * reads this document and nothing else - the director writes it, the
 * narration and score are generated from it, the renderer draws it, quality
 * control checks the result against it.
 *
 * All times are seconds on the film's single global clock. Nothing in a plan
 * refers to a render segment: segments are an implementation detail of the
 * renderer and may not leak into the film.
 */

const seconds = z.number().min(0);
const key = z.tuple([z.number(), z.number()]);
/** Keyframes `[time, value]`, sampled with monotone cubic interpolation. */
const track = z.array(key).min(1);

export const claimKind = z.enum([
  "fact",
  "hypothetical",
  "hypothesis",
  "question",
]);

const source = z.object({
  id: z.string(),
  title: z.string(),
  publisher: z.string(),
  url: z.url(),
  /** ISO date the source was read. */
  accessed: z.string(),
  /** How it is cited on screen. */
  short: z.string(),
});

const fact = z.object({
  id: z.string(),
  text: z.string(),
  /** Every fact must be backed by at least one source. */
  sourceIds: z.array(z.string()).min(1),
});

const inference = z.object({
  id: z.string(),
  text: z.string(),
  /** Why it is plausible: the facts or physics it is derived from. */
  basis: z.string(),
});

const narrationLine = z.object({
  id: z.string(),
  /** Earliest moment the line may start. */
  at: seconds,
  /** As shown in captions, split into pages. */
  pages: z.array(z.string()).min(1),
  /** As spoken, when it differs (numbers written out, pronunciation). */
  spoken: z.string().optional(),
  /** Words to emphasise in the captions. */
  emphasis: z.array(z.string()).default([]),
  claim: claimKind,
  /** Facts, inferences or sources this line rests on. */
  basis: z.array(z.string()).default([]),
  /** Voice pace: above 1 is slower. */
  pace: z.number().min(0.7).max(1.4).default(1),
  /** False when the line is already on screen as a title. */
  captioned: z.boolean().default(true),
});

const lookTarget = z.object({
  lat: z.number(),
  lon: z.number(),
  alt: z.number(),
});
const lookLocal = z.object({ az: z.number(), el: z.number() });

const cameraKey = z.object({
  t: seconds,
  lat: z.number().min(-90).max(90),
  lon: z.number(),
  alt: z.number().positive(),
  look: z.union([lookTarget, lookLocal]),
  fov: z.number().min(5).max(120),
  roll: z.number().optional(),
  up: z.enum(["north", "zenith"]).optional(),
  /** Lens shift: moves the subject up (positive) in frame, in half-heights. */
  shift: z.number().optional(),
});

const cameraTake = z.object({
  frame: z.enum(["earth", "inertial"]),
  keys: z.array(cameraKey).min(1),
});

const world = z.object({
  ringSeed: z.string(),
  camera: z.object({ takes: z.array(cameraTake).min(1) }),
  tracks: z.object({
    /** Subsolar point: where on the planet the Sun is overhead. */
    sunLat: track,
    sunLon: track,
    ringInner: track,
    ringOuter: track,
    ringOpacity: track,
    /** 0 = Earth, 1 = banded gas giant. */
    skin: track,
    air: track,
    scaleHeight: track,
    exposure: track,
    nightLights: track,
    clouds: track,
    stars: track,
    /** White balance, -1 cool .. 1 warm. */
    warmth: track,
    contrast: track,
    saturation: track,
    moonLat: track,
    moonLon: track,
    /** Distance of the moon from the planet's centre, in planet radii. */
    moonDistance: track,
    moonRadius: track,
  }),
});

const span = { from: seconds, to: seconds };

const anchor = z.union([
  z.object({ lat: z.number(), lon: z.number(), alt: z.number() }),
  /** A point in the ring plane. */
  z.object({ ringRadius: z.number(), lon: z.number() }),
]);

const overlay = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("hookTitle"),
    ...span,
    lines: z.array(z.string()).min(1),
    emphasis: z.string().optional(),
    y: z.number(),
  }),
  z.object({
    type: z.literal("anchorLabel"),
    ...span,
    anchor,
    title: z.string(),
    detail: z.string().optional(),
    /** Where the label sits relative to its anchor, in pixels. */
    offset: z.tuple([z.number(), z.number()]),
  }),
  z.object({
    type: z.literal("orbitCircle"),
    ...span,
    radius: z.number(),
    title: z.string(),
    detail: z.string().optional(),
    /** Longitude at which the label is attached. */
    labelLon: z.number(),
    offset: z.tuple([z.number(), z.number()]),
  }),
  z.object({
    type: z.literal("stat"),
    ...span,
    value: z.number(),
    countFrom: z.number().optional(),
    prefix: z.string().default(""),
    suffix: z.string().default(""),
    label: z.string(),
    y: z.number(),
    align: z.enum(["left", "center"]).default("left"),
  }),
  z.object({
    type: z.literal("latitudeBand"),
    ...span,
    lat: z.number(),
    title: z.string(),
    detail: z.string().optional(),
    y: z.number(),
  }),
  z.object({
    type: z.literal("locationTag"),
    ...span,
    title: z.string(),
    detail: z.string().optional(),
    y: z.number(),
  }),
  z.object({
    type: z.literal("ringParticles"),
    ...span,
    /** When the moon breaks apart. */
    breakAt: seconds,
    /** Seconds until fragments have settled on their orbits. */
    spread: z.number().positive(),
    /** Time compression of the orbital shear that smears the debris. */
    shear: z.number().positive().default(1),
    count: z.number().int().positive(),
    /** Fade out as the rendered ring takes over. */
    fadeFrom: seconds,
  }),
  z.object({
    type: z.literal("foreground"),
    ...span,
    kind: z.enum(["city", "hills"]),
    seed: z.string(),
  }),
  z.object({
    type: z.literal("veil"),
    ...span,
    /** A motivated light transition: cloud deck, glare, dip. */
    kind: z.enum(["cloud", "glare", "black"]),
    peak: seconds,
    strength: z.number().min(0).max(1),
  }),
  z.object({
    type: z.literal("outro"),
    ...span,
    question: z.array(z.string()).min(1),
    y: z.number(),
  }),
]);

const transition = z.object({
  type: z.enum([
    "opening",
    "continuous",
    "matchCut",
    "graphicMatch",
    "motivatedCamera",
    "seamlessZoom",
    "mask",
    "objectWipe",
    "light",
    "cut",
  ]),
  /** Why this transition, in the director's words. */
  motivation: z.string(),
  /** Sound that carries across: J-cut, L-cut, bridge. */
  sound: z.enum(["none", "jCut", "lCut", "bridge"]).default("none"),
});

const scene = z.object({
  id: z.string(),
  ...span,
  role: z.enum([
    "hook",
    "premise",
    "explanation",
    "consequences",
    "insight",
    "question",
  ]),
  title: z.string(),
  purpose: z.string(),
  shot: z.string(),
  motion: z.string(),
  transitionIn: transition,
});

const musicSection = z.object({
  ...span,
  name: z.string(),
  /** Chord per bar as note names, lowest first. */
  chords: z.array(z.array(z.string()).min(1)).min(1),
  barSeconds: z.number().positive(),
  intensity: z.number().min(0).max(1),
  layers: z.array(z.enum(["pad", "pulse", "arp", "bass", "air"])),
});

const sfx = z.object({
  at: seconds,
  type: z.enum(["whoosh", "impact", "riser", "shimmer", "rumble", "tick"]),
  gain: z.number().min(0).max(1.5),
  duration: z.number().positive().optional(),
  note: z.string(),
});

const asset = z.object({
  id: z.string(),
  kind: z.enum([
    "texture",
    "procedural",
    "font",
    "voice",
    "music",
    "photo",
    "video",
    "generated",
  ]),
  title: z.string(),
  /** Files in the repository, when there are any. */
  files: z.array(z.string()).default([]),
  origin: z.string(),
  licence: z.string(),
  url: z.url().optional(),
  /** True for imagery that depicts something that never happened. */
  depictsHypothetical: z.boolean().default(false),
  usedIn: z.array(z.string()).default([]),
});

export const masterFilmPlanSchema = z.object({
  version: z.literal(1),
  id: z.string().regex(/^[a-z0-9-]+$/),
  series: z.object({ name: z.string(), episode: z.number().int().positive() }),
  topic: z.object({
    id: z.string(),
    category: z.string(),
    question: z.string(),
  }),
  format: z.object({
    width: z.number().int(),
    height: z.number().int(),
    fps: z.union([z.literal(30), z.literal(60)]),
    durationSeconds: z.number().positive(),
    /** How many pieces the renderer may cut the film into. */
    renderSegments: z.number().int().min(1),
  }),
  research: z.object({
    notes: z.array(z.string()),
    sources: z.array(source).min(1),
    facts: z.array(fact),
    inferences: z.array(inference),
  }),
  script: z.object({
    logline: z.string(),
    arc: z.string(),
  }),
  narration: z.object({
    language: z.literal("tr"),
    voice: z.string(),
    direction: z.string(),
    lines: z.array(narrationLine).min(1),
  }),
  visualBible: z.object({
    realism: z.string(),
    cinematography: z.string(),
    lens: z.string(),
    lighting: z.string(),
    grade: z.string(),
    grain: z.number().min(0).max(1),
    vignette: z.number().min(0).max(1),
    atmosphere: z.string(),
    motionLanguage: z.string(),
    palette: z.object({
      night: z.string(),
      ice: z.string(),
      muted: z.string(),
      accent: z.string(),
      accentDeep: z.string(),
      cool: z.string(),
    }),
    typography: z.object({
      family: z.string(),
      rules: z.array(z.string()),
    }),
    characters: z.array(z.object({ id: z.string(), design: z.string() })),
    locations: z.array(
      z.object({ id: z.string(), name: z.string(), properties: z.string() }),
    ),
    /** Rules every image in the film obeys. */
    rules: z.array(z.string()).min(1),
    /** What the pipeline can and cannot guarantee about consistency. */
    consistency: z.string(),
  }),
  world,
  scenes: z.array(scene).min(1),
  overlays: z.array(overlay),
  music: z.object({
    direction: z.string(),
    sections: z.array(musicSection).min(1),
  }),
  sfx: z.array(sfx),
  continuity: z.object({
    rules: z.array(z.string()),
    /** Limits the continuity engine enforces inside a take. */
    limits: z.object({
      /** Largest camera turn per frame, degrees. */
      maxTurnPerFrame: z.number().positive(),
      /** Largest change of exposure per frame, as a ratio. */
      maxExposureStep: z.number().positive(),
      /** Largest change of field of view per frame, degrees. */
      maxFovStep: z.number().positive(),
    }),
  }),
  assets: z.array(asset),
  publish: z.object({
    coverAt: seconds,
    coverTitle: z.array(z.string()).min(1),
    caption: z.string(),
    hashtags: z.array(z.string()),
  }),
});

export type MasterFilmPlan = z.infer<typeof masterFilmPlanSchema>;
export type PlanOverlay = MasterFilmPlan["overlays"][number];
export type PlanScene = MasterFilmPlan["scenes"][number];
export type ClaimKind = z.infer<typeof claimKind>;

/** Caption timing produced by the narration step. */
export const captionWordSchema = z.object({
  text: z.string(),
  startMs: z.number(),
  endMs: z.number(),
});
export const captionPageSchema = z.object({
  lineId: z.string(),
  text: z.string(),
  startMs: z.number(),
  endMs: z.number(),
  words: z.array(captionWordSchema),
});
export const narrationTimingSchema = z.object({
  voice: z.string(),
  durationSeconds: z.number(),
  lines: z.array(
    z.object({
      id: z.string(),
      startMs: z.number(),
      endMs: z.number(),
      /** The line was heard back word for word by speech recognition. */
      verified: z.boolean(),
      heard: z.string(),
    }),
  ),
  pages: z.array(captionPageSchema),
});
export type NarrationTiming = z.infer<typeof narrationTimingSchema>;
export type CaptionPageData = z.infer<typeof captionPageSchema>;
