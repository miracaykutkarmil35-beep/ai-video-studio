import { zColor } from "@remotion/zod-types";
import { z } from "zod";

export const ICON_NAMES = [
  "stethoscope",
  "ivDrip",
  "testTube",
  "bandage",
] as const;

export const toneSchema = z.enum(["strong", "soft"]);

const phraseSchema = z.object({
  text: z.string(),
  tone: toneSchema,
});

/**
 * Everything brand-specific lives in these props. A new brand is a new set of
 * props (see `brands/`), never a fork of the film.
 */
export const homeHealthReelSchema = z.object({
  brand: z.object({
    name: z.string(),
    tagline: z.string(),
    url: z.string(),
  }),
  palette: z.object({
    background: zColor(),
    foreground: zColor(),
    muted: zColor(),
    /** Cool tone of the opening "hospital" beat. */
    clinical: zColor(),
    /** Warm tones of "home". */
    warm: zColor(),
    warmDeep: zColor(),
  }),
  /** 0-4 s. One entry per line of the opening question. */
  hook: z.array(phraseSchema).min(1).max(5),
  /** 4-8 s. Shown under the house the pulse line turns into. */
  reveal: z.object({
    lead: z.string(),
    headline: z.string(),
  }),
  /** 8-17 s. */
  services: z
    .array(
      z.object({
        lead: z.string(),
        title: z.string(),
        icon: z.enum(ICON_NAMES),
        accent: zColor(),
      }),
    )
    .min(1)
    .max(6),
  /** 17-21 s. */
  comfort: z.array(phraseSchema).min(1).max(4),
  soundtrack: z.object({
    enabled: z.boolean(),
    volume: z.number().min(0).max(1),
  }),
  motionBlur: z.object({
    enabled: z.boolean(),
    samples: z.number().int().min(1).max(32),
    shutterAngle: z.number().min(0).max(360),
  }),
  /** QC overlay for the Reels safe area. Keep off for final renders. */
  showSafeArea: z.boolean(),
});

export type HomeHealthReelProps = z.infer<typeof homeHealthReelSchema>;
export type Palette = HomeHealthReelProps["palette"];
export type Service = HomeHealthReelProps["services"][number];
export type Phrase = z.infer<typeof phraseSchema>;
export type IconName = (typeof ICON_NAMES)[number];
