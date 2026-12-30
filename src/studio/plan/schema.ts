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
  /** The scene this line is spoken over; quality control checks it. */
  scene: z.string().optional(),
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
  /**
   * "none": the film is made of plates and footage only, so the ray-traced
   * planet is not drawn at all.
   */
  stage: z.enum(["earth", "none"]).default("earth"),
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
    /** Brightness of the aurora. 0 switches the layer off. */
    aurora: track.default([[0, 0]]),
    /** 0 = ovals around the magnetic poles, 1 = diffuse glow at any latitude. */
    auroraSpread: track.default([[0, 0]]),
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
    /** Size of the detail line; larger when it carries the point itself. */
    detailSize: z.number().default(27),
    /** A dark plate behind the text, for footage too bright to read over. */
    backing: z.boolean().default(false),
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
  /** Scientific visualisation: the planet's magnetic field lines. */
  z.object({
    type: z.literal("fieldLines"),
    ...span,
    /** 0..1: how much of each line is drawn, growing out of the poles. */
    amount: track,
    /** 0 = ordered dipole, 1 = torn apart and gone. */
    disorder: track,
  }),
  /** Scientific visualisation: the stream of charged particles from the Sun. */
  z.object({
    type: z.literal("solarWind"),
    ...span,
    density: track,
    /** 1 = steered around the magnetosphere, 0 = straight to the atmosphere. */
    deflect: track,
    count: z.number().int().positive().default(700),
  }),
  z.object({
    type: z.literal("satellites"),
    ...span,
    amount: track,
    /** 0..1: share of satellites showing faults (flicker). */
    stress: track.default([[0, 0]]),
    orbits: z.array(
      z.object({
        /** Orbit radius in planet radii. */
        radius: z.number().positive(),
        inclination: z.number(),
        node: z.number().default(0),
        count: z.number().int().positive(),
        /** Seconds of film per revolution. */
        period: z.number().positive(),
        trail: z.boolean().default(true),
      }),
    ),
  }),
  /** Real footage (or any finished clip) laid over the stage. */
  z.object({
    type: z.literal("clip"),
    ...span,
    /** Path under public/. */
    file: z.string(),
    /** Seconds into the clip at which playback starts. */
    startAt: seconds.default(0),
    opacity: track,
    scale: track.default([[0, 1]]),
    /** Pan in pixels of the film frame. */
    x: track.default([[0, 0]]),
    y: track.default([[0, 0]]),
    rotate: z.number().default(0),
    /** Grade applied so the clip sits in the film's look. */
    brightness: z.number().default(1),
    contrast: z.number().default(1),
    saturation: z.number().default(1),
  }),
  /** A still with a depth map, moved as a 2.5D plate. Not video. */
  z.object({
    type: z.literal("plate"),
    ...span,
    image: z.string(),
    depth: z.string(),
    opacity: track,
    zoom: track.default([[0, 1]]),
    /** Camera travel, as a fraction of the frame; near things move more. */
    panX: track.default([[0, 0]]),
    panY: track.default([[0, 0]]),
    /** Parallax strength: how far the nearest layer shifts per unit of pan. */
    parallax: z.number().default(0.035),
    /** Flowing light in the far (sky) part of the plate. */
    skyFlow: z.number().min(0).max(1).default(0),
    /** Flicker of small bright lights. */
    twinkle: z.number().min(0).max(1).default(0),
    /** Moving procedural aurora added to the sky. */
    aurora: track.default([[0, 0]]),
    brightness: z.number().default(1),
    contrast: z.number().default(1),
    saturation: z.number().default(1),
    /**
     * Camera travel into the picture: near things grow faster than far
     * ones, around the point the camera heads for (image coordinates 0..1).
     */
    dolly: track.default([[0, 0]]),
    heading: z.tuple([z.number(), z.number()]).default([0.5, 0.5]),
    /** Depth the lens is focused on (1 near, 0 far) and how soft the rest is. */
    focus: track.default([[0, 0.5]]),
    blur: z.number().min(0).max(1).default(0),
    /** Air between camera and distance: drifting haze in this colour. */
    haze: track.default([[0, 0]]),
    hazeColor: z.string().default("#d9c9ae"),
    /** Shafts of light from the top of the frame, hidden by near objects. */
    rays: track.default([[0, 0]]),
    raysFrom: z.number().min(-1).max(1).default(-0.6),
    /**
     * How depth moves the picture. "displace" shifts each pixel by its own
     * depth (fine for a slow drift); "march" walks the view ray through the
     * depth map, so near things cover far ones during larger moves.
     */
    depthMode: z.enum(["displace", "march"]).default("displace"),
    /**
     * The picture with its near things painted out (build-plate.py,
     * "nearFrom"). With it the plate is drawn as two layers and a camera
     * move uncovers this instead of stretching the picture.
     */
    background: z.string().optional(),
    /** Small unsteadiness of a hand-held or airborne camera, 0..1. */
    handheld: z.number().min(0).max(1).default(0),
    /** Cloth in the wind: saturated red banners sway a little. */
    flutter: z.number().min(0).max(1).default(0),
    /** Light glinting on water below this image row (0..1); 0 is none. */
    waterFrom: z.number().min(0).max(1).default(0),
    water: z.number().min(0).max(1).default(0),
  }),
  z.object({
    type: z.literal("birds"),
    ...span,
    count: z.number().int().positive(),
    seed: z.string(),
    /** Where the flock crosses the frame, 0..1 from the top. */
    y: z.number(),
    /** Apparent size of a bird in pixels. */
    size: z.number().positive().default(16),
    opacity: track.default([[0, 1]]),
    /** "dark": silhouettes against a day sky. "lit": lit from below at night. */
    tone: z.enum(["lit", "dark"]).default("lit"),
    direction: z.enum(["left", "right"]).default("left"),
  }),
  z.object({
    /** Dust in the light, close to the lens. */
    type: z.literal("motes"),
    ...span,
    count: z.number().int().positive().default(60),
    seed: z.string(),
    opacity: track.default([[0, 1]]),
    color: z.string().default("#ffe2b0"),
    /** Drift in pixels per second. */
    drift: z.tuple([z.number(), z.number()]).default([14, -6]),
  }),
  /**
   * A phone notification drawn over the picture, the way a film shows a
   * message arriving. It names no real bank or app.
   */
  z.object({
    type: z.literal("notice"),
    ...span,
    app: z.string(),
    title: z.string(),
    body: z.string(),
    when: z.string().default("şimdi"),
    x: z.number().default(90),
    y: z.number(),
    width: z.number().default(900),
    /** Overall size; the card grows from its top left corner. */
    size: z.number().default(1),
  }),
  /** Says what the viewer is looking at: footage, visualisation, render. */
  z.object({
    type: z.literal("provenance"),
    ...span,
    kind: z.enum(["real", "visualisation", "render", "generated"]),
    text: z.string(),
  }),
  z.object({
    type: z.literal("endCard"),
    ...span,
    lines: z.array(z.string()).min(1),
    emphasis: z.string().optional(),
    /** When the series signature replaces the title. */
    signatureAt: seconds,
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
  /**
   * How the picture is made. "footage" is real recorded imagery; "plate25d"
   * is a still moved with a depth map and must never be described as video.
   */
  medium: z
    .enum(["render3d", "footage", "plate25d", "visualisation"])
    .default("render3d"),
});

const musicSection = z.object({
  ...span,
  name: z.string(),
  /** Chord per bar as note names, lowest first. */
  chords: z.array(z.array(z.string()).min(1)).min(1),
  barSeconds: z.number().positive(),
  intensity: z.number().min(0).max(1),
  layers: z.array(
    z.enum([
      "pad",
      "pulse",
      "arp",
      "bass",
      "air",
      // Orchestral voices, all synthesised.
      "strings",
      "celli",
      "horns",
      "ostinato",
      "timpani",
      "harp",
      // An Ottoman military band, also synthesised. "ney" and "zurna" play
      // the section's melody; the drums keep a düyek pattern.
      "ney",
      "zurna",
      "davul",
      "kos",
      "zil",
    ]),
  ),
  /** A tune over the chords: [bar in the section, note, length in bars]. */
  melody: z.array(z.tuple([z.number(), z.string(), z.number()])).default([]),
});

const sfx = z.object({
  at: seconds,
  type: z.enum([
    "whoosh",
    "impact",
    "riser",
    "shimmer",
    "rumble",
    "tick",
    // Ambience, synthesised like everything else.
    "ferry",
    "water",
    "hooves",
    "crowd",
    "trambell",
    "train",
    // A working day: phone, ward, workshop, corridor.
    "notify",
    "monitor",
    "machine",
    "steps",
  ]),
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
  /**
   * Which quality standard the plan was written to
   * (studio/config/standards.json). Films before the standard are 1.
   */
  standard: z.number().int().min(1).default(1),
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
    /**
     * A finished recording of the whole script, supplied by the channel
     * owner (repo-relative path). Used as it is: cut only in the narrator's
     * own pauses, never filtered, stretched or re-levelled line by line.
     */
    recording: z.string().optional(),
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
    /** Which title line takes the accent colour; the one before last if unset. */
    coverAccent: z.number().int().min(0).optional(),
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
  /** Measured on the finished narration; absent in films made before it. */
  stats: z
    .object({
      mode: z.enum(["take", "lines", "supplied"]),
      words: z.number(),
      speechSeconds: z.number(),
      wordsPerMinute: z.number(),
      syllablesPerSecond: z.number(),
      endsAtSeconds: z.number(),
      timeStretch: z.number(),
      /** Word timings measured by listening, or spread by syllable weight. */
      wordTiming: z.enum(["listened", "estimated"]).optional(),
    })
    .optional(),
  lines: z.array(
    z.object({
      id: z.string(),
      startMs: z.number(),
      endMs: z.number(),
      /** For a supplied recording: where the line starts in that file. */
      sourceMs: z.number().optional(),
      /** The line was heard back word for word by speech recognition. */
      verified: z.boolean(),
      heard: z.string(),
    }),
  ),
  pages: z.array(captionPageSchema),
});
export type NarrationTiming = z.infer<typeof narrationTimingSchema>;
export type CaptionPageData = z.infer<typeof captionPageSchema>;
