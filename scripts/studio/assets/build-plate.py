#!/usr/bin/env python3
"""
Prepares a still image as a 2.5D plate for the film stage.

  0. Optionally one panel is cut out of a sheet of pictures ("crop") and
     enlarged four times with Real-ESRGAN x4plus ("upscale"; BSD-3-Clause,
     runs locally on the CPU through ncnn).
     With "nearFrom" the picture is also split in two layers, so a moving
     camera can look a little behind near things (see behind()).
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

Needs: opencv-python-headless, onnxruntime, numpy; torch only when lettering
is removed; ncnn only when a picture is enlarged.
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
ESRGAN_URL = "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-ubuntu.zip"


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


def upscale(image: np.ndarray, tile: int = 128, pad: int = 12) -> np.ndarray:
    """Four times larger with Real-ESRGAN x4plus (BSD-3-Clause), on the CPU
    through ncnn, in overlapping tiles. The result is checked against its
    source: shrunk back, it has to be the same picture."""
    import zipfile

    import ncnn

    folder = CACHE / "realesrgan"
    if not (folder / "realesrgan-x4plus.bin").exists():
        archive = fetch(ESRGAN_URL, folder / "models.zip")
        with zipfile.ZipFile(archive) as z:
            for name in ("models/realesrgan-x4plus.param", "models/realesrgan-x4plus.bin"):
                (folder / Path(name).name).write_bytes(z.read(name))
        archive.unlink()
    net = ncnn.Net()
    net.opt.use_vulkan_compute = False
    net.opt.num_threads = 4
    net.load_param(str(folder / "realesrgan-x4plus.param"))
    net.load_model(str(folder / "realesrgan-x4plus.bin"))
    h, w = image.shape[:2]
    out = np.zeros((h * 4, w * 4, 3), np.float32)
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            y0, x0 = max(0, y - pad), max(0, x - pad)
            y1, x1 = min(h, y + tile + pad), min(w, x + tile + pad)
            rgb = np.ascontiguousarray(image[y0:y1, x0:x1, ::-1]).astype(np.float32) / 255
            # ncnn does not keep the array alive, and a temporary is freed
            # before clone() can copy it: hold it until the tile is done.
            planes = np.ascontiguousarray(rgb.transpose(2, 0, 1))
            mat = ncnn.Mat(planes)
            extractor = net.create_extractor()
            extractor.input("data", mat)
            _, result = extractor.extract("output")
            piece = np.array(result).copy().transpose(1, 2, 0)
            del extractor, mat, planes
            ty, tx = (y - y0) * 4, (x - x0) * 4
            th, tw = (min(h, y + tile) - y) * 4, (min(w, x + tile) - x) * 4
            out[y * 4 : y * 4 + th, x * 4 : x * 4 + tw] = piece[ty : ty + th, tx : tx + tw]
    big = (out[..., ::-1].clip(0, 1) * 255 + 0.5).astype(np.uint8)
    back = cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
    difference = float(np.abs(back - image).mean())
    if difference > 9:
        raise SystemExit(f"Upscaled picture does not match its source (mean difference {difference:.1f})")
    return big


def depth_map(image: np.ndarray, blur: float | None = None, dilate: int = 0) -> np.ndarray:
    import onnxruntime as ort

    session = ort.InferenceSession(str(fetch(DEPTH_URL, CACHE / "depth_anything_v2_vits.onnx")), providers=["CPUExecutionProvider"])
    size = 518
    rgb = cv2.cvtColor(cv2.resize(image, (size, size), interpolation=cv2.INTER_AREA if image.shape[0] > size else cv2.INTER_CUBIC), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
    rgb = (rgb - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    out = session.run(None, {session.get_inputs()[0].name: rgb.transpose(2, 0, 1)[None].astype(np.float32)})[0]
    depth = np.squeeze(out)
    depth = (depth - depth.min()) / max(float(depth.max() - depth.min()), 1e-6)
    depth = cv2.resize(depth, (image.shape[1], image.shape[0]), interpolation=cv2.INTER_CUBIC)
    if dilate:
        # Near things keep a rim of their own depth, so their outline moves
        # with them and is not left behind on what is behind them.
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (dilate * 2 + 1, dilate * 2 + 1))
        depth = cv2.dilate(depth, kernel)
    # Soft edges: a hard depth step tears the picture when the plate moves.
    return cv2.GaussianBlur(depth, (0, 0), blur if blur else max(6.0, image.shape[1] / 180))


def behind(image: np.ndarray, raw: np.ndarray, near: float) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Two layers for a moving camera: what is nearer than `near`, and the
    picture with those things painted out where they stand in front of
    something further away. Returns (background, its depth, matte of the
    near layer). The paint is a plain fill from the surroundings (OpenCV,
    Telea): only the narrow strip a camera move uncovers is ever seen."""
    h, w = raw.shape
    unit = max(1, round(w / 400))
    disc = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r * unit + 1, 2 * r * unit + 1))
    mask = cv2.morphologyEx((raw > near).astype(np.uint8) * 255, cv2.MORPH_OPEN, disc(2))
    grown = cv2.dilate(mask, disc(3))
    # Where the near layer ends at a jump in depth (not where the ground
    # simply comes closer), and a strip around those edges.
    jump = cv2.morphologyEx(raw, cv2.MORPH_GRADIENT, disc(2)) > 0.07
    rim = (cv2.dilate(mask, disc(2)) > 0) & (cv2.erode(mask, disc(2)) == 0) & jump
    strip = cv2.dilate(rim.astype(np.uint8) * 255, disc(22))
    strip = cv2.GaussianBlur(cv2.bitwise_and(strip, grown), (0, 0), 1.5 * unit).astype(np.float32)[..., None] / 255
    half = (w // 2, h // 2)
    hole = cv2.resize(grown, half, interpolation=cv2.INTER_NEAREST)
    paint = cv2.inpaint(cv2.resize(image, half, interpolation=cv2.INTER_AREA), hole, 5, cv2.INPAINT_TELEA)
    paint = cv2.resize(paint, (w, h), interpolation=cv2.INTER_CUBIC)
    back = (image * (1 - strip) + paint * strip).astype(np.uint8)
    far = cv2.inpaint(cv2.resize((raw * 255).astype(np.uint8), half, interpolation=cv2.INTER_AREA), hole, 5, cv2.INPAINT_TELEA)
    far = cv2.resize(far, (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
    back_depth = raw * (1 - strip[..., 0]) + far * strip[..., 0]
    matte = cv2.GaussianBlur(cv2.dilate(mask, disc(1)), (0, 0), 0.8 * unit).astype(np.float32) / 255
    # The background's depth is kept soft: many small steps (trees, roofs)
    # would tear when the camera moves; a slope only stretches a little.
    return back, cv2.GaussianBlur(back_depth, (0, 0), 3.0 * unit), matte


def main() -> None:
    config = json.loads(Path(sys.argv[1]).read_text())
    image = cv2.imread(str(ROOT / config["source"]))
    if image is None:
        raise SystemExit(f"Cannot read {config['source']}")
    if config.get("crop"):
        # One panel of a sheet of several pictures.
        x0, y0, x1, y1 = config["crop"]
        image = image[y0:y1, x0:x1]
    if config.get("upscale"):
        small = image
        ready = CACHE / "plates" / f"{config['id']}-x4.png"
        if ready.exists():
            image = cv2.imread(str(ready))
        else:
            image = upscale(small)
            ready.parent.mkdir(parents=True, exist_ok=True)
            cv2.imwrite(str(ready), image)
        # The upscaler draws surfaces smoother than a lens would; a share of
        # the plainly enlarged picture brings some of the texture back.
        plain = cv2.resize(small, (image.shape[1], image.shape[0]), interpolation=cv2.INTER_LANCZOS4)
        keep = float(config.get("keepPlain", 0.2))
        image = cv2.addWeighted(image, 1 - keep, plain, keep, 0)
    boxes = config.get("lettering", [])
    if boxes:
        mask = glyph_mask(image, boxes, int(config.get("grow", 9)), config.get("rings", []))
        cv2.imwrite(str(CACHE / f"{config['id']}-mask.png"), mask)
        print(f"Lettering mask covers {mask.mean() / 255 * 100:.1f}% of the image")
        image = inpaint(image, mask)
    depth = depth_map(image, config.get("depthBlur"), int(config.get("depthDilate", 0)))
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
    if config.get("nearFrom"):
        # Depth file channels: red the whole picture, green the background
        # layer, blue the matte of the near layer.
        back, back_depth, matte = behind(image, depth_map(image, 1.5), float(config["nearFrom"]))
        cv2.imwrite(str(out / f"{config['id']}-back.jpg"), back, [cv2.IMWRITE_JPEG_QUALITY, 92])
        packed = np.dstack([matte, back_depth, depth])
        cv2.imwrite(str(out / f"{config['id']}-depth.png"), (packed.clip(0, 1) * 255).astype(np.uint8))
    else:
        cv2.imwrite(str(out / f"{config['id']}-depth.png"), (depth * 255).astype(np.uint8))
    print(f"Plate {config['id']}: {image.shape[1]}x{image.shape[0]} -> public/studio/plates/")


if __name__ == "__main__":
    main()
