"""New cloth for a library garment.

The library's clothes come with one painted texture each, some with a
printed emblem. A character's wardrobe should be its own, so a garment can
be re-clothed here: the mesh is split into its separate pieces (a shirt, a
pair of trousers), each piece is classed by where it sits on the body, and
its part of the texture is repainted as plain woven cloth in the colour the
character's file asks for. The garment's own shading map (folds, seams) is
kept, so the cloth still reads as cloth.

    "clothes": [{ "item": "male_casualsuit03",
                  "parts": { "ust": { "plain": "#cfd8e3" },
                             "alt": { "tint": "#3b4657" } } }]

`plain` replaces the painted texture; `tint` multiplies it.
Parts: "ust" (above the hips), "alt" (below).
"""

from __future__ import annotations

from pathlib import Path

import bmesh
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import mh

OUT = mh.ROOT / ".cache" / "dizi" / "textures"
SIZE = 1024


def _rgb(hex_colour: str) -> np.ndarray:
    h = hex_colour.lstrip("#")
    return np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)])


def _components(obj) -> list[list]:
    """Faces of each connected piece of the mesh."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    uv = bm.loops.layers.uv.active
    seen: set[int] = set()
    out = []
    for face in bm.faces:
        if face.index in seen:
            continue
        stack = [face]
        seen.add(face.index)
        z = []
        polygons = []
        while stack:
            f = stack.pop()
            z.append(f.calc_center_median().z)
            polygons.append([(loop[uv].uv.x, loop[uv].uv.y) for loop in f.loops])
            for edge in f.edges:
                for other in edge.link_faces:
                    if other.index not in seen:
                        seen.add(other.index)
                        stack.append(other)
        out.append((float(np.mean(z)), polygons))
    bm.free()
    return out


def _mask(polygons, size: int) -> Image.Image:
    image = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(image)
    for polygon in polygons:
        points = [(u * size, (1 - v) * size) for u, v in polygon]
        draw.polygon(points, fill=255, outline=255)
    # Grow past the seams so texture filtering never picks up the old paint.
    return image.filter(ImageFilter.MaxFilter(9))


def _weave(size: int, seed: int) -> np.ndarray:
    """Fine thread pattern, mean 1."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:size, 0:size]
    threads = 0.5 + 0.25 * np.sin(x * 2.2) + 0.25 * np.sin(y * 2.2)
    grain = rng.normal(0, 1, (size, size))
    grain = np.asarray(
        Image.fromarray(((grain * 40) + 128).clip(0, 255).astype(np.uint8)).filter(
            ImageFilter.GaussianBlur(0.8)
        ),
        dtype=np.float64,
    )
    grain = (grain - 128) / 128
    return 1 + (threads - 0.5) * 0.05 + grain * 0.05


def retexture(bpy, obj, entry: dict, rig, assets: Path) -> None:
    item = entry["item"]
    folder = assets / "clothes" / item
    diffuse_path = next(iter(sorted(folder.glob("*_diffuse.png"))))
    ao_paths = sorted(folder.glob("*_ao.png"))
    diffuse = (
        np.asarray(
            Image.open(diffuse_path).convert("RGB").resize((SIZE, SIZE), Image.LANCZOS),
            dtype=np.float64,
        )
        / 255
    )
    if ao_paths:
        ao = (
            np.asarray(
                Image.open(ao_paths[0]).convert("L").resize((SIZE, SIZE), Image.LANCZOS),
                dtype=np.float64,
            )
            / 255
        )
    else:
        ao = np.ones((SIZE, SIZE))

    hips = rig.data.bones["root"].head_local.z
    out = diffuse.copy()
    for index, (height, polygons) in enumerate(_components(obj)):
        part = "ust" if height > hips else "alt"
        recipe = entry["parts"].get(part)
        if not recipe:
            continue
        mask = np.asarray(_mask(polygons, SIZE), dtype=np.float64)[..., None] / 255
        if "plain" in recipe:
            shade = 0.55 + 0.45 * ao
            cloth = _rgb(recipe["plain"])[None, None, :] * (
                shade * _weave(SIZE, index + 1)
            )[..., None]
        else:
            cloth = diffuse * _rgb(recipe["tint"])[None, None, :]
        out = out * (1 - mask) + cloth * mask

    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{obj.name.replace('.', '-')}-kumas.png"
    Image.fromarray((out.clip(0, 1) * 255).astype(np.uint8)).save(path)

    for slot in obj.material_slots:
        tree = slot.material.node_tree
        shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
        socket = shader.inputs["Base Color"]
        node = socket.links[0].from_node if socket.is_linked else None
        while node is not None and node.type != "TEX_IMAGE":
            linked = [i for i in node.inputs if i.is_linked]
            node = linked[0].links[0].from_node if linked else None
        if node is None:
            raise SystemExit(f"{item}: no diffuse texture to replace")
        node.image = bpy.data.images.load(str(path))
