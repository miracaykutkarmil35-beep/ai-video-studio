#!/usr/bin/env python3
"""
Prepares a still image as a 2.5D plate for the film stage.

  1. Lettering burnt into the picture is removed: the glyphs inside the
     boxes named in the config are masked and filled in with LaMa (Apache-2.0,
     runs locally on the CPU).
  2. A depth map is estimated with Depth Anything V2 Small (Apache-2.0, ONNX,
     CPU). The larger Depth Anything models are non-commercial and not used.
  3. The clean image and its depth map are written under public/studio/plates.

A plate is a photograph moved with a depth map. It is not video, and the
film's asset record says so.

Usage
  python scripts/studio/assets/build-plate.py <config.json>

Needs: torch, opencv-python-headless, onnxruntime, numpy.
"""

from __future__ import annotations

import json
import sys
import urllib.request
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
CACHE = ROOT / ".cache"
LAMA_URL = "https://github.com/enesmsahin/simple-lama-inpainting/releases/download/v0.1.0/big-lama.pt"
DEPTH_URL = "https://github.com/fabio-sim/Depth-Anything-ONNX/releases/download/v2.0.0/depth_anything_v2_vits.onnx"


def fetch(url: str, target: Path) -> Path:
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        print(f"Downloading {url} ...")
        urllib.request.urlretrieve(url, target)
    return target


def glyph_mask(image: np.ndarray, boxes: list[list[int]], grow: int, rings: list[list[int]]) -> np.ndarray:
    """Bright lettering inside the given boxes, grown to cover outlines."""
    mask = np.zeros(image.shape[:2], np.uint8)
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    for x0, y0, x1, y1, *rest in boxes:
        whole = bool(rest and rest[0])
        region = hsv[y0:y1, x0:x1]
        if whole:
            mask[y0:y1, x0:x1] = 255
            continue
        value = region[..., 2].astype(np.float32)
        # Lettering is far brighter than what surrounds it.
        local = cv2.GaussianBlur(value, (0, 0), 25)
        bright = ((value > 165) & (value > local + 18)) | (value > 235)
        mask[y0:y1, x0:x1] = np.maximum(mask[y0:y1, x0:x1], bright.astype(np.uint8) * 255)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (grow * 2 + 1, grow * 2 + 1))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
    mask = cv2.dilate(mask, kernel)
    for cx, cy, radius, thickness in rings:
        cv2.circle(mask, (cx, cy), radius, 255, thickness)
    return mask


def inpaint(image: np.ndarray, mask: np.ndarray) -> np.ndarray:
    import torch

    model = torch.jit.load(str(fetch(LAMA_URL, CACHE / "big-lama.pt")), map_location="cpu").eval()
    h, w = image.shape[:2]
    ph, pw = (8 - h % 8) % 8, (8 - w % 8) % 8
    rgb = cv2.copyMakeBorder(cv2.cvtColor(image, cv2.COLOR_BGR2RGB), 0, ph, 0, pw, cv2.BORDER_REFLECT)
    m = cv2.copyMakeBorder(mask, 0, ph, 0, pw, cv2.BORDER_REFLECT)
    with torch.no_grad():
        out = model(
            torch.from_numpy(rgb).permute(2, 0, 1)[None].float() / 255,
            (torch.from_numpy(m)[None, None].float() / 255 > 0.5).float(),
        )
    result = (out[0].permute(1, 2, 0).numpy() * 255).clip(0, 255).astype(np.uint8)[:h, :w]
    result = cv2.cvtColor(result, cv2.COLOR_RGB2BGR)
    # Keep every pixel the mask did not touch exactly as it was.
    soft = cv2.GaussianBlur(mask, (0, 0), 3).astype(np.float32)[..., None] / 255
    return (image * (1 - soft) + result * soft).astype(np.uint8)


def depth_map(image: np.ndarray) -> np.ndarray:
    import onnxruntime as ort

    session = ort.InferenceSession(str(fetch(DEPTH_URL, CACHE / "depth_anything_v2_vits.onnx")), providers=["CPUExecutionProvider"])
    size = 518
    rgb = cv2.cvtColor(cv2.resize(image, (size, size), interpolation=cv2.INTER_CUBIC), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
    rgb = (rgb - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    out = session.run(None, {session.get_inputs()[0].name: rgb.transpose(2, 0, 1)[None].astype(np.float32)})[0]
    depth = np.squeeze(out)
    depth = (depth - depth.min()) / max(float(depth.max() - depth.min()), 1e-6)
    depth = cv2.resize(depth, (image.shape[1], image.shape[0]), interpolation=cv2.INTER_CUBIC)
    # Soft edges: a hard depth step tears the picture when the plate moves.
    return cv2.GaussianBlur(depth, (0, 0), 6)


def main() -> None:
    config = json.loads(Path(sys.argv[1]).read_text())
    image = cv2.imread(str(ROOT / config["source"]))
    if image is None:
        raise SystemExit(f"Cannot read {config['source']}")
    boxes = config.get("lettering", [])
    if boxes:
        mask = glyph_mask(image, boxes, int(config.get("grow", 9)), config.get("rings", []))
        cv2.imwrite(str(CACHE / f"{config['id']}-mask.png"), mask)
        print(f"Lettering mask covers {mask.mean() / 255 * 100:.1f}% of the image")
        image = inpaint(image, mask)
    depth = depth_map(image)
    alpha = None
    if config.get("skyline"):
        # Keep the picture from this row down; above it the film draws its
        # own moving sky. The join is a soft ramp, not an edge.
        top, fade = config["skyline"]["from"], config["skyline"]["fade"]
        rows = np.arange(image.shape[0], dtype=np.float32)
        ramp = np.clip((rows - top) / fade, 0, 1)
        ramp = ramp * ramp * (3 - 2 * ramp)
        alpha = np.repeat(ramp[:, None], image.shape[1], axis=1)
        depth = depth * alpha
    out = ROOT / "public" / "studio" / "plates"
    out.mkdir(parents=True, exist_ok=True)
    if alpha is None:
        cv2.imwrite(str(out / f"{config['id']}.jpg"), image, [cv2.IMWRITE_JPEG_QUALITY, 93])
    else:
        rgba = np.dstack([image, (alpha * 255).astype(np.uint8)])
        cv2.imwrite(str(out / f"{config['id']}.png"), rgba, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    cv2.imwrite(str(out / f"{config['id']}-depth.png"), (depth * 255).astype(np.uint8))
    print(f"Plate {config['id']}: {image.shape[1]}x{image.shape[0]} -> public/studio/plates/")


if __name__ == "__main__":
    main()
