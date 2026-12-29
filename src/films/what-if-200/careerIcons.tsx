import type React from "react";
import type { CareerIcon } from "./schema";

/**
 * Minimal line icons on a 48 px grid. Every path is drawn with `pathLength`
 * normalised to 1, so a single dash offset draws the icon on.
 */
const PATHS: Record<CareerIcon, readonly string[]> = {
  // Teaching: an open book.
  book: [
    "M24 13 C19 9.5 12 9 6 10.5 V36.5 C12 35 19 35.5 24 39",
    "M24 13 C29 9.5 36 9 42 10.5 V36.5 C36 35 29 35.5 24 39",
    "M24 13 V39",
  ],
  // Architecture and engineering: a pair of compasses.
  compass: [
    "M24 7 a4 4 0 1 0 0.01 0",
    "M21.5 14.5 L11 41",
    "M26.5 14.5 L37 41",
    "M14.5 32 C20 35.5 28 35.5 33.5 32",
  ],
  // Art: a brush and its stroke.
  brush: [
    "M40 6 L21.5 26.5 C24.5 26.5 27 29 27 32 L42 9 Z",
    "M21.5 26.5 C16 26.5 15 31 14 34.5 C13 38 10 40 6 40.5 C13 43.5 27 42.5 27 32",
  ],
  // Science: a flask.
  flask: [
    "M18.5 6 H29.5",
    "M20.5 6 V19 L8.5 39 C7.5 41 8.8 43 11 43 H37 C39.2 43 40.5 41 39.5 39 L27.5 19 V6",
    "M14.5 31 H33.5",
  ],
  // Exploration: a rocket.
  rocket: [
    "M24 4 C31.5 10 34 18.5 32.5 30 H15.5 C14 18.5 16.5 10 24 4 Z",
    "M24 15 a4 4 0 1 0 0.01 0",
    "M15.5 26 L8.5 34.5 H16",
    "M32.5 26 L39.5 34.5 H32",
    "M20.5 35 C21.5 39.5 22.5 42 24 44.5 C25.5 42 26.5 39.5 27.5 35",
  ],
};

export const CareerGlyph: React.FC<{
  readonly icon: CareerIcon;
  readonly size: number;
  readonly color: string;
  /** 0..1, how much of the icon is drawn. */
  readonly progress: number;
}> = ({ icon, size, color, progress }) => {
  const paths = PATHS[icon];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      {paths.map((d, i) => {
        // Strokes follow each other with a little overlap.
        const local = Math.max(
          0,
          Math.min(1, progress * (paths.length * 0.6 + 0.4) - i * 0.6),
        );
        return (
          <path
            key={i}
            d={d}
            pathLength={1}
            stroke={color}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={1}
            strokeDashoffset={1 - local}
            opacity={local > 0 ? 1 : 0}
          />
        );
      })}
    </svg>
  );
};
