#!/usr/bin/env python3
"""
Procedural cloud cover for the world stage.

Writes public/studio/world/clouds.jpg: an equirectangular, seamless cloud
density map. The noise is sampled in 3D on the unit sphere, so there is no
seam at the date line and no pinching at the poles. Fully generated here:
no third-party imagery, no licence to track.

    python scripts/studio/build-clouds.py [seed]
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / "public" / "studio" / "world" / "clouds.jpg"
WIDTH, HEIGHT = 4096, 2048


def make_noise(seed: int):
    rng = np.random.default_rng(seed)
    perm = rng.permutation(256).astype(np.int32)
    perm = np.concatenate([perm, perm])
    grads = rng.normal(size=(256, 3)).astype(np.float32)
    grads /= np.linalg.norm(grads, axis=1, keepdims=True)

    def noise(p: np.ndarray) -> np.ndarray:
        """Gradient noise in roughly [-1, 1] for points of shape (..., 3)."""
        i = np.floor(p).astype(np.int32)
        f = (p - i).astype(np.float32)
        u = f * f * f * (f * (f * 6 - 15) + 10)
        i &= 255
        total = np.zeros(p.shape[:-1], dtype=np.float32)
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    h = perm[perm[perm[i[..., 0] + dx] + i[..., 1] + dy] + i[..., 2] + dz]
                    g = grads[h]
                    d = f - np.array([dx, dy, dz], dtype=np.float32)
                    w = (
                        (u[..., 0] if dx else 1 - u[..., 0])
                        * (u[..., 1] if dy else 1 - u[..., 1])
                        * (u[..., 2] if dz else 1 - u[..., 2])
                    )
                    total += w * np.sum(g * d, axis=-1)
        return total * 1.6

    return noise


def fbm(noise, p: np.ndarray, octaves: int, gain: float = 0.52) -> np.ndarray:
    total = np.zeros(p.shape[:-1], dtype=np.float32)
    amplitude, frequency, norm = 1.0, 1.0, 0.0
    for _ in range(octaves):
        total += amplitude * noise(p * frequency)
        norm += amplitude
        amplitude *= gain
        frequency *= 2.03
    return total / norm


def main() -> None:
    seed = int(sys.argv[1]) if len(sys.argv) > 1 else 7
    noise = make_noise(seed)
    lon = (np.arange(WIDTH, dtype=np.float32) + 0.5) / WIDTH * 2 * np.pi - np.pi
    lat = np.pi / 2 - (np.arange(HEIGHT, dtype=np.float32) + 0.5) / HEIGHT * np.pi
    lon, lat = np.meshgrid(lon, lat)
    p = np.stack(
        [np.cos(lat) * np.cos(lon), np.sin(lat), -np.cos(lat) * np.sin(lon)], axis=-1
    )

    out = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
    # Work in horizontal bands to keep memory modest.
    for y0 in range(0, HEIGHT, 256):
        q = p[y0 : y0 + 256]
        la = lat[y0 : y0 + 256]
        # Swirl: warp the lookup with low-frequency noise, stretched along
        # parallels so systems look sheared by the prevailing winds.
        stretch = np.array([1.0, 1.6, 1.0], dtype=np.float32)
        warp = np.stack(
            [
                fbm(noise, q * 1.7 + 11.3, 3),
                fbm(noise, q * 1.7 + 27.1, 3),
                fbm(noise, q * 1.7 + 43.9, 3),
            ],
            axis=-1,
        )
        base = fbm(noise, (q + warp * 0.38) * stretch * 4.4, 7)
        detail = fbm(noise, (q + warp * 0.2) * 14.0 + 5.0, 4)
        ridged = 1 - np.abs(fbm(noise, (q + warp * 0.8) * stretch * 2.1 + 91.0, 5)) * 2.4
        # Climatology: wet equator and storm tracks, clear subtropics.
        deg = np.degrees(la)
        climate = (
            0.55 * np.exp(-((deg / 9.0) ** 2))
            + 0.6 * np.exp(-(((np.abs(deg) - 52.0) / 15.0) ** 2))
            - 0.38 * np.exp(-(((np.abs(deg) - 24.0) / 9.0) ** 2))
        )
        density = base * 1.15 + ridged * 0.28 + detail * 0.22 + climate * 0.42 - 0.2
        out[y0 : y0 + 256] = density

    cover = np.clip((out - 0.03) / 0.55, 0, 1)
    cover = cover * cover * (3 - 2 * cover)
    Image.fromarray((cover * 255).astype(np.uint8), "L").save(OUT, quality=90)
    print(f"Wrote {OUT.relative_to(ROOT)} ({WIDTH}x{HEIGHT}), cover {cover.mean():.2f}")


if __name__ == "__main__":
    main()
