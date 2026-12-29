import {
  cross,
  DEG,
  dot,
  fromLatLon,
  horizonFrame,
  mix,
  normalize,
  rotateAbout,
  rotY,
  sub,
  type Vec3,
} from "./math";
import { sampleTrack, type Track } from "./tracks";

/** Where the camera looks: at a point of the world, or along the horizon. */
type LookTarget = {
  readonly lat: number;
  readonly lon: number;
  /** Altitude of the target; -1 is the planet's centre. */
  readonly alt: number;
};
type LookLocal = {
  /** Compass bearing in degrees: 0 north, 90 east. */
  readonly az: number;
  /** Elevation above the horizon in degrees. */
  readonly el: number;
};
export type CameraLook = LookTarget | LookLocal;

export type CameraKey = {
  readonly t: number;
  readonly lat: number;
  readonly lon: number;
  /** Altitude above the surface in Earth radii. */
  readonly alt: number;
  readonly look: CameraLook;
  /** Vertical field of view in degrees. */
  readonly fov: number;
  readonly roll?: number;
  /** Which way is up in frame: the north pole, or the local zenith. */
  readonly up?: "north" | "zenith";
  /** Lens shift: moves the subject up (positive), in half frame heights. */
  readonly shift?: number;
};

/**
 * A take is one unbroken camera move. Inside a take position, direction and
 * lens are interpolated smoothly through every key; between takes there is a
 * cut, which the plan has to motivate with a transition.
 */
export type CameraTake = {
  /** `earth` rides with the planet, `inertial` stays with the stars. */
  readonly frame: "earth" | "inertial";
  readonly keys: readonly CameraKey[];
};

export type CameraState = {
  readonly position: Vec3;
  readonly forward: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
  readonly tanHalfFov: number;
  readonly fov: number;
  readonly altitude: number;
  readonly shift: number;
  readonly take: number;
  /** Camera position as geographic coordinates. */
  readonly lat: number;
  readonly lon: number;
  /** Local zenith at the camera, same frame as the vectors above. */
  readonly zenith: Vec3;
};

const isLocal = (look: CameraLook): look is LookLocal => "az" in look;

type Compiled = {
  readonly lat: Track;
  readonly lon: Track;
  readonly logAlt: Track;
  readonly fov: Track;
  readonly roll: Track;
  readonly shift: Track;
  readonly tLat: Track;
  readonly tLon: Track;
  readonly tRadius: Track;
  readonly az: Track;
  readonly el: Track;
  readonly local: Track;
  readonly zenith: Track;
};

const compiled = new WeakMap<CameraTake, Compiled>();

const compile = (take: CameraTake): Compiled => {
  const { keys } = take;
  // Look parameters of one mode are carried across keys of the other, so
  // both directions are defined everywhere and can be cross-faded.
  const fill = <T>(values: readonly (T | null)[], fallback: T): T[] => {
    let last: T = values.find((v): v is T => v !== null) ?? fallback;
    return values.map((v) => {
      if (v !== null) {
        last = v;
      }
      return last;
    });
  };
  const target = fill<LookTarget>(
    keys.map((k) => (isLocal(k.look) ? null : k.look)),
    { lat: 0, lon: 0, alt: -1 },
  );
  const local = fill<LookLocal>(
    keys.map((k) => (isLocal(k.look) ? k.look : null)),
    { az: 0, el: 0 },
  );
  const track = (value: (key: CameraKey, i: number) => number): Track =>
    keys.map((key, i) => [key.t, value(key, i)] as const);

  return {
    lat: track((k) => k.lat),
    lon: track((k) => k.lon),
    logAlt: track((k) => Math.log(Math.max(k.alt, 1e-5))),
    fov: track((k) => k.fov),
    roll: track((k) => k.roll ?? 0),
    shift: track((k) => k.shift ?? 0),
    tLat: track((_, i) => target[i].lat),
    tLon: track((_, i) => target[i].lon),
    tRadius: track((_, i) => 1 + target[i].alt),
    az: track((_, i) => local[i].az),
    el: track((_, i) => local[i].el),
    local: track((k) => (isLocal(k.look) ? 1 : 0)),
    zenith: track((k) =>
      (k.up ?? (isLocal(k.look) ? "zenith" : "north")) === "zenith" ? 1 : 0,
    ),
  };
};

export const takeAt = (takes: readonly CameraTake[], t: number) => {
  for (let i = takes.length - 1; i >= 0; i--) {
    if (t >= takes[i].keys[0].t) {
      return i;
    }
  }
  return 0;
};

/**
 * Camera at film time `t`, in inertial coordinates.
 * `spin` is the planet's rotation angle (radians) at that time.
 */
export const sampleCamera = (
  takes: readonly CameraTake[],
  t: number,
  spin: number,
): CameraState => {
  const index = takeAt(takes, t);
  const take = takes[index];
  let c = compiled.get(take);
  if (!c) {
    c = compile(take);
    compiled.set(take, c);
  }

  const lat = sampleTrack(c.lat, t);
  const lon = sampleTrack(c.lon, t);
  const altitude = Math.exp(sampleTrack(c.logAlt, t));
  const position = fromLatLon(lat, lon, 1 + altitude);

  const toTarget = normalize(
    sub(
      fromLatLon(
        sampleTrack(c.tLat, t),
        sampleTrack(c.tLon, t),
        sampleTrack(c.tRadius, t),
      ),
      position,
    ),
  );
  const horizon = horizonFrame(lat, lon);
  const az = sampleTrack(c.az, t) * DEG;
  const el = sampleTrack(c.el, t) * DEG;
  const alongHorizon: Vec3 = [0, 1, 2].map(
    (i) =>
      Math.cos(el) *
        (Math.cos(az) * horizon.north[i] + Math.sin(az) * horizon.east[i]) +
      Math.sin(el) * horizon.up[i],
  ) as unknown as Vec3;
  const local = Math.min(1, Math.max(0, sampleTrack(c.local, t)));
  let forward = normalize(mix(toTarget, alongHorizon, local));

  const zenith = Math.min(1, Math.max(0, sampleTrack(c.zenith, t)));
  let reference = normalize(mix([0, 1, 0], horizon.up, zenith));
  if (Math.abs(dot(reference, forward)) > 0.999) {
    reference = horizon.north;
  }
  let right = normalize(cross(forward, reference));
  let up = cross(right, forward);
  const roll = sampleTrack(c.roll, t) * DEG;
  if (roll !== 0) {
    right = rotateAbout(right, forward, roll);
    up = rotateAbout(up, forward, roll);
  }

  let p = position;
  let zenithDir: Vec3 = horizon.up;
  if (take.frame === "earth") {
    p = rotY(p, spin);
    zenithDir = rotY(zenithDir, spin);
    forward = rotY(forward, spin);
    right = rotY(right, spin);
    up = rotY(up, spin);
  }
  const fov = sampleTrack(c.fov, t);
  return {
    position: p,
    forward,
    right,
    up,
    tanHalfFov: Math.tan((fov * DEG) / 2),
    fov,
    altitude,
    shift: sampleTrack(c.shift, t),
    take: index,
    lat,
    lon,
    zenith: zenithDir,
  };
};

export type Projected = {
  readonly x: number;
  readonly y: number;
  /** Distance along the view axis; negative means behind the camera. */
  readonly depth: number;
  /** False when the planet is in the way. */
  readonly visible: boolean;
};

/** Project an inertial point to pixels. */
export const project = (
  camera: CameraState,
  point: Vec3,
  width: number,
  height: number,
): Projected => {
  const rel = sub(point, camera.position);
  const depth = dot(rel, camera.forward);
  const x = dot(rel, camera.right);
  const y = dot(rel, camera.up);
  const k = 1 / (Math.max(depth, 1e-6) * camera.tanHalfFov);
  // Hidden when the segment from the camera to the point crosses the planet.
  const dist = Math.hypot(rel[0], rel[1], rel[2]);
  const dir: Vec3 = [rel[0] / dist, rel[1] / dist, rel[2] / dist];
  const b = dot(camera.position, dir);
  const h = b * b - (dot(camera.position, camera.position) - 1);
  const blocked =
    h > 0 && -b - Math.sqrt(h) > 0 && -b - Math.sqrt(h) < dist - 1e-4;
  return {
    x: width / 2 + (x * k * height) / 2,
    y: height / 2 - ((y * k + camera.shift) * height) / 2,
    depth,
    visible: depth > 0 && !blocked,
  };
};
