/**
 * Single source of truth for the film's timing. The film runs on a 120 BPM
 * grid (one beat = half a second), so every scene change lands on a beat.
 *
 * `scripts/generate-soundtrack.mjs` mirrors these numbers in seconds.
 */
export const FILM_SECONDS = 25;

export const buildTimeline = (fps: number, serviceCount: number) => {
  const s = (seconds: number) => Math.round(seconds * fps);
  const beat = s(0.5);

  // Nominal scene boundaries from the storyboard.
  const cut = {
    pulse: s(4),
    services: s(8),
    comfort: s(17),
    outro: s(21),
    end: s(FILM_SECONDS),
  };

  // Transition lengths. Each one is centred on its storyboard boundary.
  const overlap = {
    toServices: s(16 / 30),
    toComfort: s(20 / 30),
    toOutro: s(16 / 30),
  };
  const half = {
    toServices: Math.round(overlap.toServices / 2),
    toComfort: Math.round(overlap.toComfort / 2),
    toOutro: Math.round(overlap.toOutro / 2),
  };

  const hook = { from: 0, duration: cut.pulse };
  const pulse = {
    from: cut.pulse,
    duration: cut.services - cut.pulse + half.toServices,
  };
  const services = {
    from: cut.services - half.toServices,
    duration: cut.comfort - cut.services + half.toServices + half.toComfort,
  };
  const comfort = {
    from: cut.comfort - half.toComfort,
    duration: cut.outro - cut.comfort + half.toComfort + half.toOutro,
  };
  const outro = {
    from: cut.outro - half.toOutro,
    duration: cut.end - cut.outro + half.toOutro,
  };

  // Services: the camera whips from one station to the next. Segments are a
  // whole number of beats; the last station keeps whatever time remains.
  const whipDuration = beat;
  const segment =
    Math.max(
      2,
      Math.floor((cut.comfort - cut.services - 2 * beat) / serviceCount / beat),
    ) * beat;
  /** Scene-local frame at which the whip towards station `k` starts. */
  const whipStart = (k: number) => half.toServices + k * segment;
  /** Scene-local frame at which station `k` is mounted. */
  const stationStart = (k: number) => (k === 0 ? 0 : whipStart(k));

  return {
    fps,
    beat,
    cut,
    overlap,
    hook,
    pulse,
    services,
    comfort,
    outro,
    whipDuration,
    segment,
    whipStart,
    stationStart,
    total: cut.end,
  };
};

export type Timeline = ReturnType<typeof buildTimeline>;
