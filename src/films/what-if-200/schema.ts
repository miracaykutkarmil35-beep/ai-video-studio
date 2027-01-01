import { zColor } from "@remotion/zod-types";
import { z } from "zod";

export const CAREER_ICONS = [
  "book",
  "compass",
  "brush",
  "flask",
  "rocket",
] as const;

/**
 * Everything editable about the episode. The scenes are specific to this
 * thought experiment, the wording, palette and mix are not.
 */
export const whatIf200Schema = z.object({
  series: z.object({
    title: z.string(),
    episode: z.string(),
    /** Shown throughout, so the film is never mistaken for a forecast. */
    disclaimer: z.string(),
    /** Replaces the disclaimer while the open questions are on screen. */
    questionsDisclaimer: z.string(),
  }),
  palette: z.object({
    night: zColor(),
    ice: zColor(),
    muted: zColor(),
    gold: zColor(),
    goldDeep: zColor(),
    blue: zColor(),
  }),
  hook: z.object({
    number: z.string(),
    before: z.string(),
    unit: z.string(),
    after: z.string(),
  }),
  lifespan: z.object({
    lead: z.string(),
    lines: z.array(z.string()).min(1).max(3),
    unitLabel: z.string(),
    halfLabel: z.string(),
  }),
  careers: z.object({
    lead: z.string(),
    lines: z.array(z.string()).min(1).max(2),
    spanLabel: z.string(),
    totalLabel: z.string(),
    items: z
      .array(z.object({ label: z.string(), icon: z.enum(CAREER_ICONS) }))
      .min(2)
      .max(5),
  }),
  family: z.object({
    lead: z.string(),
    headline: z.string(),
    /** One label per generation of the tree, oldest first. */
    generations: z.array(z.array(z.string()).min(1).max(2)).length(5),
  }),
  questions: z.object({
    population: z.object({ label: z.string(), text: z.string() }),
    resources: z.object({ label: z.string(), text: z.string() }),
    retirement: z.object({ label: z.string(), text: z.string() }),
  }),
  finale: z.object({
    lead: z.string(),
    question: z.string(),
    ask: z.array(z.string()).length(2),
  }),
  voiceover: z.object({
    enabled: z.boolean(),
    volume: z.number().min(0).max(1.5).step(0.05),
  }),
  music: z.object({
    enabled: z.boolean(),
    volume: z.number().min(0).max(1.5).step(0.05),
    /** Music level while the narrator speaks, relative to `volume`. */
    duck: z.number().min(0).max(1).step(0.05),
  }),
  captions: z.boolean(),
  motionBlur: z.object({
    enabled: z.boolean(),
    samples: z.number().int().min(1).max(32),
    shutterAngle: z.number().min(0).max(360),
  }),
  showSafeArea: z.boolean(),
});

export type WhatIf200Props = z.infer<typeof whatIf200Schema>;
export type Palette = WhatIf200Props["palette"];
export type CareerIcon = (typeof CAREER_ICONS)[number];
