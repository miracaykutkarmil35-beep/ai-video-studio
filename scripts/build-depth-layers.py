#!/usr/bin/env python3
"""
Turns flat stills into 2.5D layer stacks for <DepthParallax>.

For every image in a film's config this
  1. estimates a depth map with Depth Anything V2 Small (Apache-2.0, runs
     locally on the CPU through ONNX Runtime - no API involved),
  2. cuts the image into depth slices with soft alpha edges,
  3. fills what each slice hides behind the nearer ones (inpainting), so the
     slices can slide against each other without opening holes, and
  4. writes sharp and pre-blurred WebP variants (the blurred ones give depth
     of field at render time without expensive CSS filters).

Usage:
    python3 -m venv .venv && .venv/bin/pip install -r scripts/requirements.txt
    .venv/bin/python scripts/build-depth-layers.py what-if-200

The model (99 MB) is downloaded once into .cache/.
"""

from __future__ import annotations

import json
import sys
import urllib.request
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
MODEL_URL = (
    "https://github.com/fabio-sim/Depth-Anything-ONNX/releases/download/"
    "v2.0.0/depth_anything_v2_vits.onnx"
)
MODEL_PATH = ROOT / ".cache" / "depth_anything_v2_vits.onnx"
MODEL_INPUT = 518

# Output size of every layer. Wider than the 1080 px frame so the camera can
# push in and pan without showing an edge.
OUT_WIDTH = 1200

# Per film: source stills and where to cut them. `cuts` are depth values
# (0 = farthest, 1 = nearest) between slices, `feather` is the half-width of
# the soft edge in depth units, `blur` the defocus radius in output pixels.
FILMS = {
    "what-if-200": {
        "source": ROOT / "assets" / "what-if-200",
        "public": ROOT / "public" / "what-if-200",
        "manifest": ROOT / "src" / "films" / "what-if-200" / "depthLayers.generated.ts",
        "images": {
            "earth": {"cuts": [0.22, 0.58], "feather": 0.16, "blur": 6},
            "city": {"cuts": [0.055, 0.2, 0.43], "feather": 0.03, "blur": 9},
            # One cut only: any second cut would run through a face in the front rows.
            "family": {"cuts": [0.115], "feather": 0.04, "blur": 9},
            "earth-issues": {"cuts": [0.5], "feather": 0.1, "blur": 8},
            "elder": {"cuts": [0.2], "feather": 0.07, "blur": 10},
        },
    },
}


def load_model() -> ort.InferenceSession:
    if not MODEL_PATH.exists():
        MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
        print(f"Downloading depth model to {MODEL_PATH} ...")
        urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)
    return ort.InferenceSession(str(MODEL_PATH), providers=["CPUExecutionProvider"])


def estimate_depth(session: ort.InferenceSession, image: Image.Image) -> np.ndarray:
    """Relative inverse depth, normalised to 0 (far) .. 1 (near)."""
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    small = image.resize((MODEL_INPUT, MODEL_INPUT), Image.BICUBIC)
    x = (np.asarray(small, dtype=np.float32) / 255 - mean) / std
    x = x.transpose(2, 0, 1)[None]
    depth = session.run(None, {session.get_inputs()[0].name: x})[0].squeeze()
    depth = depth.astype(np.float32)
    return (depth - depth.min()) / (depth.max() - depth.min())


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def inpaint(rgb: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """Fill `mask` from its surroundings. Runs at half size: the fill only
    ever shows as a thin strip next to a moving edge, so detail is wasted."""
    h, w = mask.shape
    half = (w // 2, h // 2)
    small = cv2.resize(rgb, half, interpolation=cv2.INTER_AREA)
    small_mask = cv2.resize(mask, half, interpolation=cv2.INTER_NEAREST)
    filled = cv2.inpaint(small, small_mask, 6, cv2.INPAINT_TELEA)
    filled = cv2.GaussianBlur(filled, (0, 0), 2.5)
    filled = cv2.resize(filled, (w, h), interpolation=cv2.INTER_CUBIC)
    soft = cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), 2)[..., None]
    return (rgb * (1 - soft) + filled * soft).astype(np.uint8)


def blur_rgba(rgba: np.ndarray, sigma: float) -> np.ndarray:
    """Gaussian blur in premultiplied alpha, so edges do not pick up fringes."""
    f = rgba.astype(np.float32) / 255
    premultiplied = f[..., :3] * f[..., 3:4]
    premultiplied = cv2.GaussianBlur(premultiplied, (0, 0), sigma)
    alpha = cv2.GaussianBlur(f[..., 3], (0, 0), sigma)
    rgb = premultiplied / np.maximum(alpha[..., None], 1e-4)
    out = np.concatenate([rgb, alpha[..., None]], axis=-1)
    return (np.clip(out, 0, 1) * 255).astype(np.uint8)


def save(rgba: np.ndarray, path: Path) -> None:
    opaque = rgba[..., 3].min() == 255
    image = Image.fromarray(rgba[..., :3] if opaque else rgba)
    image.save(path, "WEBP", quality=92, method=6)


def build_image(session, name: str, spec: dict, source: Path, public: Path) -> dict:
    original = Image.open(source / f"{name}.png").convert("RGB")
    depth_small = estimate_depth(session, original)

    height = round(OUT_WIDTH * original.height / original.width)
    image = original.resize((OUT_WIDTH, height), Image.LANCZOS)
    # The sources are slightly smaller than the frame; recover some crispness.
    image = image.filter(ImageFilter.UnsharpMask(radius=1.6, percent=55, threshold=2))
    rgb = np.asarray(image)

    depth = cv2.resize(depth_small, (OUT_WIDTH, height), interpolation=cv2.INTER_CUBIC)
    depth = cv2.GaussianBlur(depth, (0, 0), 1.5)
    # Debug view of the depth map; kept out of public/ so it never ships.
    debug = ROOT / ".cache" / "depth-maps"
    debug.mkdir(parents=True, exist_ok=True)
    Image.fromarray((np.clip(depth, 0, 1) * 255).astype(np.uint8)).save(
        debug / f"{name}.png"
    )

    cuts: list[float] = spec["cuts"]
    feather: float = spec["feather"]
    count = len(cuts) + 1

    # alpha[k]: how much slice k (and everything nearer) covers a pixel.
    alphas = [np.ones_like(depth)]
    for cut in cuts:
        alpha = smoothstep(cut - feather, cut + feather, depth)
        alphas.append(cv2.GaussianBlur(alpha, (0, 0), 1.2))

    layers = []
    for k in range(count):
        if k < count - 1:
            # Everything that clearly belongs to nearer slices is removed and
            # filled in, grown by a few pixels to swallow edge fringes.
            nearer = (depth > cuts[k] + feather).astype(np.uint8) * 255
            nearer = cv2.dilate(nearer, np.ones((9, 9), np.uint8))
            colour = inpaint(rgb, nearer)
            weight = alphas[k] - alphas[k + 1]
        else:
            colour = rgb
            weight = alphas[k]
        alpha8 = (np.clip(alphas[k], 0, 1) * 255).astype(np.uint8)
        rgba = np.dstack([colour, alpha8])

        file = f"{name}-{k}.webp"
        blur_file = f"{name}-{k}-blur.webp"
        save(rgba, public / file)
        save(blur_rgba(rgba, spec["blur"]), public / blur_file)

        total = float(weight.sum())
        mean_depth = float((depth * weight).sum() / total) if total > 0 else 0.0
        layers.append({"src": file, "blurSrc": blur_file, "depth": round(mean_depth, 3)})
        print(f"  {file}: depth {mean_depth:.2f}, covers {weight.mean() * 100:.0f} %")

    return {"width": OUT_WIDTH, "height": height, "layers": layers}


def main() -> None:
    film = sys.argv[1] if len(sys.argv) > 1 else "what-if-200"
    config = FILMS[film]
    config["public"].mkdir(parents=True, exist_ok=True)
    session = load_model()

    manifest = {}
    for name, spec in config["images"].items():
        print(name)
        manifest[name] = build_image(session, name, spec, config["source"], config["public"])

    body = json.dumps(manifest, indent=2)
    config["manifest"].parent.mkdir(parents=True, exist_ok=True)
    config["manifest"].write_text(
        "// Generated by scripts/build-depth-layers.py - do not edit by hand.\n"
        f'export const DEPTH_LAYERS_DIR = "{film}";\n\n'
        f"export const DEPTH_LAYERS = {body} as const;\n"
    )
    print(f"Wrote {config['manifest'].relative_to(ROOT)}")


if __name__ == "__main__":
    main()
