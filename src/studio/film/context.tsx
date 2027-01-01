import { createContext, useContext } from "react";
import { Easing } from "remotion";
import type { MasterFilmPlan } from "../plan/schema";
import type { Projected } from "../world/camera";
import type { Vec3 } from "../world/math";
import type { ResolvedWorld } from "./resolve";

export type Film = {
  readonly plan: MasterFilmPlan;
  /** Film time in seconds. */
  readonly t: number;
  readonly fps: number;
  readonly width: number;
  readonly height: number;
  readonly world: ResolvedWorld;
  /** World point (planet radii) to pixels. */
  readonly project: (point: Vec3) => Projected;
};

const FilmContext = createContext<Film | null>(null);
export const FilmProvider = FilmContext.Provider;

export const useFilm = (): Film => {
  const film = useContext(FilmContext);
  if (!film) {
    throw new Error("useFilm() must be used inside <StudioFilm>.");
  }
  return film;
};

type EasingFn = (t: number) => number;

/** Progress 0..1 of `t` between two film times, eased. */
export const span = (
  t: number,
  from: number,
  to: number,
  easing: EasingFn = Easing.linear,
) => {
  if (to <= from) {
    return t >= to ? 1 : 0;
  }
  return easing(Math.min(1, Math.max(0, (t - from) / (to - from))));
};

/** In-and-out envelope for something on screen between `from` and `to`. */
export const presence = (
  t: number,
  from: number,
  to: number,
  enter = 0.6,
  exit = 0.45,
  easeIn: EasingFn = Easing.bezier(0.16, 1, 0.3, 1),
  easeOut: EasingFn = Easing.bezier(0.32, 0, 0.67, 0),
) => ({
  enter: span(t, from, from + enter, easeIn),
  exit: span(t, to - exit, to, easeOut),
  visible: t >= from && t < to,
});

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
