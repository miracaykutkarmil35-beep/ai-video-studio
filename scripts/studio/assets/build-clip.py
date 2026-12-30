#!/usr/bin/env python3
"""Cuts stock footage into the vertical clips a film plays.

    python3 scripts/studio/assets/build-clip.py studio/assets/clips/<id>.json [...]

A clip config names its source file(s) and says which part of the frame and
which seconds are used:

    {"id": "maas-cerrah", "title": "...", "url": "...", "credit": "...",
     "licence": "...", "source": ".cache/clips/pixabay-238889.mp4",
     "download": "https://cdn.pixabay.com/video/...mp4",
     "start": 2.0, "duration": 6.0, "centre": 0.42, "zoom": 1.0}

`centre` is where the 9:16 window sits across the source frame (0 left, 1
right) and `centreY` where it sits down the frame when `zoom` leaves room.
`speed` below 1 slows the picture (never the sound: clips are silent).

A config with "panes" instead of "source" stacks several sources into one
frame, top to bottom, each pane cut the same way with its own share of the
height: a split screen.

The source is downloaded once into .cache/ (not committed); the cut clip is
written to public/studio/clips/<id>.mp4 at 1080x1920, 30 fps, without sound.
"""
import json
import os
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
W, H, FPS = 1080, 1920, 30


def fetch(cfg):
    path = os.path.join(ROOT, cfg["source"])
    if not os.path.exists(path):
        if not cfg.get("download"):
            raise SystemExit(f"Missing source {cfg['source']} and no download address.")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        subprocess.run(["curl", "-sf", "-m", "600", "-o", path + ".part", cfg["download"]], check=True)
        os.replace(path + ".part", path)
    return path


def probe(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=width,height:stream_side_data=rotation", "-of", "json", path],
        capture_output=True, text=True, check=True).stdout
    stream = json.loads(out)["streams"][0]
    w, h = stream["width"], stream["height"]
    rotation = next((abs(int(d.get("rotation", 0))) for d in stream.get("side_data_list", [])), 0)
    return (h, w) if rotation in (90, 270) else (w, h)


def chain(cfg, path, width, height, label_in, label_out):
    """The filter that cuts one source to width x height."""
    sw, sh = probe(path)
    zoom = cfg.get("zoom", 1.0)
    aspect = width / height
    # The largest window of the wanted shape, then closer by `zoom`.
    ch = min(sh, sw / aspect) / zoom
    cw = ch * aspect
    x = (sw - cw) * cfg.get("centre", 0.5)
    y = (sh - ch) * cfg.get("centreY", 0.5)
    speed = cfg.get("speed", 1.0)
    steps = [
        f"trim=start={cfg.get('start', 0)}:duration={cfg['duration'] * speed}",
        f"setpts=(PTS-STARTPTS)/{speed}",
        f"fps={FPS}",
        f"crop={int(cw) // 2 * 2}:{int(ch) // 2 * 2}:{int(x)}:{int(y)}",
        f"scale={width}:{height}:flags=lanczos",
        "setsar=1",
    ]
    if cfg.get("mirror"):
        steps.append("hflip")
    return f"[{label_in}]" + ",".join(steps) + f"[{label_out}]"


def build(config_path):
    cfg = json.load(open(config_path))
    out = os.path.join(ROOT, "public", "studio", "clips", cfg["id"] + ".mp4")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    panes = cfg.get("panes") or [cfg]
    inputs, filters = [], []
    total = sum(p.get("share", 1) for p in panes)
    heights = [round(H * p.get("share", 1) / total / 2) * 2 for p in panes]
    heights[-1] = H - sum(heights[:-1])
    duration = cfg.get("duration") or panes[0]["duration"]
    for n, (pane, height) in enumerate(zip(panes, heights)):
        pane = {"duration": duration, **pane}
        path = fetch(pane)
        inputs += ["-i", path]
        filters.append(chain(pane, path, W, height, f"{n}:v", f"p{n}"))
    if len(panes) > 1:
        filters.append("".join(f"[p{n}]" for n in range(len(panes))) + f"vstack=inputs={len(panes)}[out]")
        last = "out"
    else:
        last = "p0"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(filters),
         "-map", f"[{last}]", "-an", "-t", str(duration), "-c:v", "libx264", "-preset", "slow",
         "-crf", "17", "-pix_fmt", "yuv420p", "-g", "15", "-movflags", "+faststart", out],
        check=True)
    size = os.path.getsize(out) / 1e6
    print(f"{cfg['id']}: {duration:.1f} s, {size:.1f} MB")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    for config in sys.argv[1:]:
        build(config)
