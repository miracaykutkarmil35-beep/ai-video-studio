#!/usr/bin/env python3
"""
A real time-lapse of the Sun from NASA Solar Dynamics Observatory data.

Source: SDO/AIA level-1.5 images in NASA's public heliophysics bucket on AWS
(s3://gov-nasa-hdrl-data1, no key needed). NASA data are in the public domain;
credit "NASA/SDO and the AIA science team".

What is real and what is processing
  - Every source frame is a telescope image: 171 A (million-degree coronal
    loops) and 304 A (the cooler chromosphere), four minutes apart.
  - Extreme-ultraviolet light has no colour. The gold/orange palette is the
    conventional false colour for these channels and is stated on screen.
  - Frames between two exposures are interpolated along the measured optical
    flow, so the motion is smooth; nothing is generated that the two real
    frames do not contain.

Usage
  python scripts/studio/assets/build-sdo-clip.py <config.json>

The config names the date, time range, crop and output file; the film's
asset record points back at it, so the clip can be rebuilt from scratch.
"""

from __future__ import annotations

import csv
import io
import json
import subprocess
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from astropy.io import fits

ROOT = Path(__file__).resolve().parents[3]
BUCKET = "https://gov-nasa-hdrl-data1.s3.amazonaws.com/"

# 304 A: ember red to orange.  171 A: bronze to gold to white.
RAMP_304 = [(0, (0, 0, 0)), (0.35, (0.32, 0.03, 0.0)), (0.7, (0.95, 0.32, 0.03)), (1, (1.0, 0.75, 0.35))]
RAMP_171 = [(0, (0, 0, 0)), (0.4, (0.35, 0.16, 0.02)), (0.75, (1.0, 0.72, 0.2)), (1, (1.0, 0.97, 0.85))]


def registry(wave: str, year: str, start: str, stop: str) -> list[str]:
    url = f"{BUCKET}sdac/sdo/aia/registries/aia_{wave}_{year}.csv"
    text = urllib.request.urlopen(url, timeout=120).read().decode()
    rows = [r for r in csv.reader(io.StringIO(text)) if len(r) > 2 and not r[0].startswith("#")]
    return [r[2].replace("s3://gov-nasa-hdrl-data1/", BUCKET) for r in rows if start <= r[0] <= stop]


def download(url: str, folder: Path) -> Path:
    target = folder / url.rsplit("/", 1)[1]
    if not target.exists() or target.stat().st_size == 0:
        partial = target.with_suffix(".part")
        urllib.request.urlretrieve(url, partial)
        partial.rename(target)
    return target


def load(path: Path, crop: tuple[int, int, int, int]) -> np.ndarray:
    with fits.open(path) as handle:
        hdu = next(h for h in handle if h.data is not None)
        data = hdu.data.astype(np.float32) / max(float(hdu.header.get("EXPTIME", 1)), 0.01)
    x, y, w, h = crop
    return np.flipud(data)[y : y + h, x : x + w]


def despike(image: np.ndarray) -> np.ndarray:
    """Cosmic-ray hits are single bright pixels; real structure is not."""
    median = cv2.medianBlur(image, 3)
    hit = image > median * 1.6 + 12
    out = image.copy()
    out[hit] = median[hit]
    return out


def stretch(data: np.ndarray, low: float, high: float, gamma: float) -> np.ndarray:
    value = np.arcsinh(np.clip(data, 0, None) / low) / np.arcsinh(high / low)
    return np.clip(value, 0, 1) ** gamma


def ramp(value: np.ndarray, stops) -> np.ndarray:
    xs = [s[0] for s in stops]
    return np.stack([np.interp(value, xs, [s[1][c] for s in stops]) for c in range(3)], axis=-1).astype(np.float32)


def colour(a171: np.ndarray, a304: np.ndarray) -> np.ndarray:
    gold = ramp(stretch(a171, 40, 9000, 0.9), RAMP_171)
    ember = ramp(stretch(a304, 6, 2500, 0.85), RAMP_304)
    return 1 - (1 - ember * 0.85) * (1 - gold)  # screen blend


def between(a: np.ndarray, b: np.ndarray, steps: int, flow_engine) -> list[np.ndarray]:
    """Frames strictly between a and b, warped along the optical flow."""
    grey = lambda f: cv2.cvtColor((np.clip(f, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    ga, gb = grey(a), grey(b)
    forward = flow_engine.calc(ga, gb, None)
    backward = flow_engine.calc(gb, ga, None)
    h, w = ga.shape
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    frames = []
    for i in range(1, steps):
        p = i / steps
        from_a = cv2.remap(a, gx - forward[..., 0] * p, gy - forward[..., 1] * p, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        from_b = cv2.remap(b, gx - backward[..., 0] * (1 - p), gy - backward[..., 1] * (1 - p), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        frames.append(from_a * (1 - p) + from_b * p)
    return frames


def main() -> None:
    config_path = Path(sys.argv[1])
    config = json.loads(config_path.read_text())
    cache = ROOT / ".cache" / "sdo" / config["id"]
    cache.mkdir(parents=True, exist_ok=True)
    crop = tuple(config["crop"])
    width, height = config["size"]
    steps = int(config["interpolate"])

    lists = {w: registry(w, config["start"][:4], config["start"], config["stop"]) for w in ("0171", "0304")}
    count = min(len(lists["0171"]), len(lists["0304"]))
    print(f"{count} exposures per channel, {config['start']} .. {config['stop']}")
    with ThreadPoolExecutor(6) as pool:
        files = {w: list(pool.map(lambda u: download(u, cache), lists[w][:count])) for w in lists}

    frames = []
    reference = None
    for index in range(count):
        a = despike(load(files["0171"][index], crop))
        b = despike(load(files["0304"][index], crop))
        # Hold the exposure steady: the disc's median brightness is the anchor.
        level = (float(np.median(a)), float(np.median(b)))
        reference = reference or level
        frame = colour(a * reference[0] / max(level[0], 1e-3), b * reference[1] / max(level[1], 1e-3))
        frames.append(cv2.resize(frame, (width, height), interpolation=cv2.INTER_AREA))
        print(f"\rcomposited {index + 1}/{count}", end="", flush=True)
    print()

    output = ROOT / config["output"]
    output.parent.mkdir(parents=True, exist_ok=True)
    encoder = subprocess.Popen(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
         "-s", f"{width}x{height}", "-r", str(config["fps"]), "-i", "-",
         "-c:v", "libx264", "-preset", "slow", "-crf", str(config.get("crf", 15)),
         "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709",
         "-color_trc", "bt709", "-g", "15", "-movflags", "+faststart", str(output)],
        stdin=subprocess.PIPE,
    )
    flow_engine = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    written = 0

    def put(frame: np.ndarray) -> None:
        nonlocal written
        encoder.stdin.write((np.clip(frame, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
        written += 1

    for index in range(count - 1):
        put(frames[index])
        for frame in between(frames[index], frames[index + 1], steps, flow_engine):
            put(frame)
        print(f"\rinterpolated {index + 1}/{count - 1}", end="", flush=True)
    put(frames[-1])
    encoder.stdin.close()
    encoder.wait()
    print(f"\n{written} frames ({written / config['fps']:.2f} s) -> {output.relative_to(ROOT)}")
    meta = {
        "frames": written,
        "seconds": round(written / config["fps"], 3),
        "exposures": count,
        "realHours": round((count - 1) * 4 / 60, 2),
        "sourceFiles": [u.rsplit("/", 1)[1] for u in lists["0171"][:count] + lists["0304"][:count]],
    }
    config_path.with_suffix(".built.json").write_text(json.dumps(meta, indent=2) + "\n")


if __name__ == "__main__":
    main()
