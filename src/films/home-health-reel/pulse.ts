/**
 * Geometry of the film's central motif: a heartbeat line that becomes a home.
 * All coordinates are in the 1080 x 1920 design space.
 */
export const LINE = {
  /** Resting height of the pulse line in the reveal scene. */
  y: 790,
  /** Height at which the line first appears, under the opening question. */
  hookY: 1150,
  overscan: 40,
  strokeWidth: 7,
} as const;

export const HOUSE = {
  width: 380,
  wall: 200,
  roof: 175,
} as const;

const bump = (u: number, mu: number, sigma: number) =>
  Math.exp(-((u - mu) * (u - mu)) / (2 * sigma * sigma));

/**
 * One heartbeat (P wave, QRS complex, T wave) as a function of `u`, where
 * `u = 0` is the R peak and the whole beat fits roughly in [-1, 1].
 */
export const ecg = (u: number): number =>
  0.1 * bump(u, -0.56, 0.085) -
  0.15 * bump(u, -0.115, 0.03) +
  1.0 * bump(u, 0, 0.04) -
  0.27 * bump(u, 0.12, 0.034) +
  0.19 * bump(u, 0.5, 0.11);

export type Beat = {
  /** Horizontal centre of the beat. */
  readonly x: number;
  /** Height of the R peak in pixels. */
  readonly amplitude: number;
};

type Point = readonly [number, number];

const houseVertices = (width: number): Point[] => {
  const cx = width / 2;
  const hw = HOUSE.width / 2;
  return [
    [-LINE.overscan, LINE.y],
    [cx - hw, LINE.y],
    [cx - hw, LINE.y - HOUSE.wall],
    [cx, LINE.y - HOUSE.wall - HOUSE.roof],
    [cx + hw, LINE.y - HOUSE.wall],
    [cx + hw, LINE.y],
    [width + LINE.overscan, LINE.y],
  ];
};

/**
 * Sample parameters in [0, 1] shared by both shapes of the morph. Besides an
 * even spread they contain the exact corners of the house, so its outline
 * stays crisp once the morph settles.
 */
const buildSamples = (width: number, count: number) => {
  const vertices = houseVertices(width);
  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < vertices.length; i++) {
    const d = Math.hypot(
      vertices[i][0] - vertices[i - 1][0],
      vertices[i][1] - vertices[i - 1][1],
    );
    lengths.push(d);
    total += d;
  }
  const corners: number[] = [];
  let acc = 0;
  for (let i = 0; i < lengths.length - 1; i++) {
    acc += lengths[i];
    corners.push(acc / total);
  }
  const params = new Set<number>(corners);
  for (let i = 0; i < count; i++) {
    params.add(i / (count - 1));
  }
  const sorted = Array.from(params).sort((a, b) => a - b);

  const housePoint = (t: number): Point => {
    let remaining = t * total;
    for (let i = 0; i < lengths.length; i++) {
      if (remaining <= lengths[i] || i === lengths.length - 1) {
        const k = lengths[i] === 0 ? 0 : Math.min(1, remaining / lengths[i]);
        return [
          vertices[i][0] + (vertices[i + 1][0] - vertices[i][0]) * k,
          vertices[i][1] + (vertices[i + 1][1] - vertices[i][1]) * k,
        ];
      }
      remaining -= lengths[i];
    }
    return vertices[vertices.length - 1];
  };

  return { params: sorted, house: sorted.map(housePoint) };
};

const sampleCache = new Map<string, ReturnType<typeof buildSamples>>();

const getSamples = (width: number, count: number) => {
  const key = `${width}-${count}`;
  let samples = sampleCache.get(key);
  if (!samples) {
    samples = buildSamples(width, count);
    sampleCache.set(key, samples);
  }
  return samples;
};

const BEAT_HALF_WIDTH = 235;

/**
 * Points of the pulse line.
 *
 * `beats` travel along the line. `morph(u)` returns how far the point at
 * parameter `u` (0 = left edge, 1 = right edge) has moved from heartbeat to
 * house; values above 1 overshoot.
 */
export const pulseLinePoints = ({
  width,
  beats,
  morph,
  count = 420,
}: {
  readonly width: number;
  readonly beats: readonly Beat[];
  readonly morph?: (u: number) => number;
  readonly count?: number;
}): Point[] => {
  const { params, house } = getSamples(width, count);
  const span = width + LINE.overscan * 2;

  return params.map((u, i) => {
    const x = -LINE.overscan + u * span;
    let lift = 0;
    for (const beat of beats) {
      lift += beat.amplitude * ecg((x - beat.x) / BEAT_HALF_WIDTH);
    }
    const y = LINE.y - lift;
    const m = morph ? morph(u) : 0;
    if (m === 0) {
      return [x, y] as const;
    }
    return [x + (house[i][0] - x) * m, y + (house[i][1] - y) * m] as const;
  });
};

export const pointsToPath = (points: readonly Point[]): string =>
  points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(" ");

/** A small heartbeat between two x positions, for accents. */
export const miniBeatPath = ({
  fromX,
  toX,
  y,
  amplitude,
  centerX,
  halfWidth,
  step = 2,
}: {
  readonly fromX: number;
  readonly toX: number;
  readonly y: number;
  readonly amplitude: number;
  readonly centerX: number;
  readonly halfWidth: number;
  readonly step?: number;
}): string => {
  const points: Point[] = [];
  for (let x = fromX; x <= toX + 0.001; x += step) {
    points.push([x, y - amplitude * ecg((x - centerX) / halfWidth)]);
  }
  return pointsToPath(points);
};
