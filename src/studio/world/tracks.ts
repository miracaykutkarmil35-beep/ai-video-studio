/**
 * Keyframe tracks on the film's global clock (seconds).
 *
 * Tracks are sampled with monotone cubic interpolation: the value and its
 * rate of change are continuous through every key and the curve never
 * overshoots. That is what lets a camera move run straight through a scene
 * boundary, or a render-segment boundary, without a hitch.
 */
export type Key = readonly [time: number, value: number];
export type Track = readonly Key[];

const tangents = (keys: Track): number[] => {
  const n = keys.length;
  const d: number[] = [];
  const m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) {
    d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  }
  if (n === 1) {
    return m;
  }
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  }
  // Fritsch-Carlson limiter keeps each segment monotone.
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      m[i] = k * a * d[i];
      m[i + 1] = k * b * d[i];
    }
  }
  return m;
};

const cache = new WeakMap<Track, number[]>();

export const sampleTrack = (keys: Track, t: number): number => {
  const n = keys.length;
  if (n === 0) {
    return 0;
  }
  if (t <= keys[0][0]) {
    return keys[0][1];
  }
  if (t >= keys[n - 1][0]) {
    return keys[n - 1][1];
  }
  let m = cache.get(keys);
  if (!m) {
    m = tangents(keys);
    cache.set(keys, m);
  }
  let i = 0;
  while (keys[i + 1][0] < t) {
    i++;
  }
  const [t0, v0] = keys[i];
  const [t1, v1] = keys[i + 1];
  const h = t1 - t0;
  const u = (t - t0) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * v0 +
    (u3 - 2 * u2 + u) * h * m[i] +
    (-2 * u3 + 3 * u2) * v1 +
    (u3 - u2) * h * m[i + 1]
  );
};

/** Rate of change of a track, per second. */
export const trackSpeed = (keys: Track, t: number, dt = 1 / 240) =>
  (sampleTrack(keys, t + dt) - sampleTrack(keys, t - dt)) / (2 * dt);
