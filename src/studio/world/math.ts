/**
 * Vector maths for the world stage.
 *
 * Units: one Earth radius. Axes: +Y is north. Two frames share the origin:
 * the Earth-fixed frame turns with the planet, the inertial frame does not
 * (the Sun and the stars are fixed in it). `spin` is the angle between them.
 */
export type Vec3 = readonly [number, number, number];

export const DEG = Math.PI / 180;

export const add = (a: Vec3, b: Vec3): Vec3 => [
  a[0] + b[0],
  a[1] + b[1],
  a[2] + b[2],
];
export const sub = (a: Vec3, b: Vec3): Vec3 => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
export const scale = (a: Vec3, s: number): Vec3 => [
  a[0] * s,
  a[1] * s,
  a[2] * s,
];
export const dot = (a: Vec3, b: Vec3) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
export const normalize = (a: Vec3): Vec3 => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Right-handed rotation about +Y. Positive angles carry points eastward. */
export const rotY = (v: Vec3, angle: number): Vec3 => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
};

/** Rotate `v` about the unit axis `k` (Rodrigues). */
export const rotateAbout = (v: Vec3, k: Vec3, angle: number): Vec3 => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return add(
    add(scale(v, c), scale(cross(k, v), s)),
    scale(k, dot(k, v) * (1 - c)),
  );
};

/**
 * Geographic coordinates to a point. Seen from outside with north up, east
 * is to the right.
 */
export const fromLatLon = (
  latDeg: number,
  lonDeg: number,
  radius = 1,
): Vec3 => {
  const lat = latDeg * DEG;
  const lon = lonDeg * DEG;
  return [
    radius * Math.cos(lat) * Math.cos(lon),
    radius * Math.sin(lat),
    -radius * Math.cos(lat) * Math.sin(lon),
  ];
};

/** Local horizon frame at a point: east, north and up unit vectors. */
export const horizonFrame = (latDeg: number, lonDeg: number) => {
  const up = fromLatLon(latDeg, lonDeg);
  const lon = lonDeg * DEG;
  const east: Vec3 = [-Math.sin(lon), 0, -Math.cos(lon)];
  const north = cross(up, east);
  return { east, north, up };
};

/** Nearest hit of a ray with a sphere at the origin, or -1. */
export const raySphere = (origin: Vec3, dir: Vec3, radius: number) => {
  const b = dot(origin, dir);
  const c = dot(origin, origin) - radius * radius;
  const h = b * b - c;
  if (h < 0) {
    return -1;
  }
  const root = Math.sqrt(h);
  const near = -b - root;
  return near > 0 ? near : -b + root > 0 ? -b + root : -1;
};

/**
 * The geomagnetic north pole (about 80.7 N, 72.7 W): the axis of the dipole
 * that best fits Earth's field, tilted some 9 degrees from the spin axis.
 */
export const MAGNETIC_POLE: Vec3 = fromLatLon(80.7, -72.7);
