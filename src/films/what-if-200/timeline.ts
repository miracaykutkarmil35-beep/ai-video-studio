/**
 * Single source of truth for the film's timing, in seconds.
 *
 * Scene cues inside the scenes are written as absolute film time too, so
 * they can be read side by side with the score
 * (`scripts/generate-what-if-200-score.mjs`) and the narration
 * (`scripts/generate-voiceover.py`).
 */
export const FILM_FPS = 60;
export const FILM_SECONDS = 35;

/** Storyboard boundaries. */
export const CUT = {
  hook: 0,
  lifespan: 4,
  careers: 9,
  family: 15,
  questions: 21,
  finale: 28,
  end: FILM_SECONDS,
} as const;

/** Transition lengths. Each one is centred on its storyboard boundary. */
export const OVERLAP = {
  toLifespan: 0.5,
  toCareers: 0.7,
  toFamily: 0.8,
  toQuestions: 0.9,
  toFinale: 0.9,
} as const;

export const buildTimeline = (fps: number) => {
  const f = (seconds: number) => Math.round(seconds * fps);
  const scene = (from: number, to: number, before: number, after: number) => {
    const startsAt = from - before / 2;
    const endsAt = to + after / 2;
    return { startsAt, duration: f(endsAt) - f(startsAt) };
  };

  return {
    fps,
    total: f(FILM_SECONDS),
    hook: scene(CUT.hook, CUT.lifespan, 0, OVERLAP.toLifespan),
    lifespan: scene(
      CUT.lifespan,
      CUT.careers,
      OVERLAP.toLifespan,
      OVERLAP.toCareers,
    ),
    careers: scene(
      CUT.careers,
      CUT.family,
      OVERLAP.toCareers,
      OVERLAP.toFamily,
    ),
    family: scene(
      CUT.family,
      CUT.questions,
      OVERLAP.toFamily,
      OVERLAP.toQuestions,
    ),
    questions: scene(
      CUT.questions,
      CUT.finale,
      OVERLAP.toQuestions,
      OVERLAP.toFinale,
    ),
    finale: scene(CUT.finale, CUT.end, OVERLAP.toFinale, 0),
    overlap: {
      toLifespan: f(OVERLAP.toLifespan),
      toCareers: f(OVERLAP.toCareers),
      toFamily: f(OVERLAP.toFamily),
      toQuestions: f(OVERLAP.toQuestions),
      toFinale: f(OVERLAP.toFinale),
    },
  };
};

export type Timeline = ReturnType<typeof buildTimeline>;
