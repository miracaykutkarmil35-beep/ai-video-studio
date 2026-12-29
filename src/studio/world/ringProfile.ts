import { random } from "remotion";

/**
 * Radial structure of a ring system as a 1D RGBA texture: colour of the ice
 * and, in alpha, how much of it there is. Built from broad bands, sharp gaps
 * and fine ringlets, loosely after Saturn's C-B-Cassini-A sequence. Seeded,
 * so a production always gets the same rings.
 */
export const buildRingProfile = (seed: string, size = 2048): Uint8Array => {
  const data = new Uint8Array(size * 4);
  // Value noise in 1D at several scales.
  const lattice = (scale: number, x: number, salt: string) => {
    const p = x * scale;
    const i = Math.floor(p);
    const f = p - i;
    const u = f * f * (3 - 2 * f);
    const a = random(`${seed}-${salt}-${i}`);
    const b = random(`${seed}-${salt}-${i + 1}`);
    return a + (b - a) * u;
  };
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const gap = (x: number, centre: number, width: number) =>
    1 - Math.exp(-(((x - centre) / width) ** 2));

  for (let i = 0; i < size; i++) {
    const x = (i + 0.5) / size;
    // Broad bands: a faint inner ring, a dense bright middle, a lighter
    // outer ring, with soft edges at both ends.
    let density =
      0.16 * smooth(0.0, 0.05, x) * (1 - smooth(0.24, 0.28, x)) +
      0.95 * smooth(0.25, 0.3, x) * (1 - smooth(0.6, 0.63, x)) +
      0.55 * smooth(0.68, 0.7, x) * (1 - smooth(0.95, 1.0, x));
    // The big division and a few narrow gaps.
    density *= gap(x, 0.655, 0.018) * gap(x, 0.88, 0.006) * gap(x, 0.44, 0.004);
    // Ringlets: fine structure at three scales.
    const fine =
      0.34 * lattice(11, x, "e") +
      0.3 * lattice(38, x, "a") +
      0.22 * lattice(140, x, "b") +
      0.14 * lattice(520, x, "c");
    density *= 0.2 + 1.6 * fine * fine * 1.9;
    density = Math.min(1, Math.max(0, density));

    // Water ice, a touch warmer where it is dusty.
    const dust = lattice(9, x, "d");
    const r = 0.9 + 0.06 * dust;
    const g = 0.85 + 0.03 * dust;
    const b = 0.78 - 0.1 * dust;
    data[i * 4] = Math.round(r * 255);
    data[i * 4 + 1] = Math.round(g * 255);
    data[i * 4 + 2] = Math.round(b * 255);
    data[i * 4 + 3] = Math.round(density * 255);
  }
  return data;
};

/** Ring opacity (0..1) at a radius, for anything drawn outside the shader. */
export const ringDensityAt = (profile: Uint8Array, u: number) => {
  if (u <= 0 || u >= 1) {
    return 0;
  }
  const size = profile.length / 4;
  return profile[Math.min(size - 1, Math.floor(u * size)) * 4 + 3] / 255;
};
