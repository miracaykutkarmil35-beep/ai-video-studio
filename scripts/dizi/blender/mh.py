"""Shared set-up for the character tools: Blender as a Python module plus MPFB.

The human body, its skeleton and its face shapes come from MakeHuman / MPFB
(both CC0 for the assets, see dizi/LISANSLAR.md). MPFB is a Blender extension,
so it has to be found inside an extension repository. The tools expect

    MPFB_SRC        the `src/mpfb` folder of a checkout of
                    https://github.com/makehumancommunity/mpfb2
    MAKEHUMAN_DATA  the `makehuman/data` folder of a checkout of
                    https://github.com/makehumancommunity/makehuman

and link MPFB into a private Blender user folder under .cache/ so nothing is
written outside the project.
"""

from __future__ import annotations

import importlib
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
USER = ROOT / ".cache" / "dizi" / "blender-user"
# scripts/dizi/blender/fetch_assets.sh puts both checkouts here.
MPFB_SRC = Path(
    os.environ.get("MPFB_SRC", ROOT / ".cache" / "dizi" / "mpfb2" / "src" / "mpfb")
)
MAKEHUMAN_DATA = Path(
    os.environ.get(
        "MAKEHUMAN_DATA",
        ROOT / ".cache" / "dizi" / "makehuman" / "makehuman" / "data",
    )
)
MODULE = "bl_ext.user_default.mpfb"


def prepare_environment() -> None:
    """Point Blender at the private user folder. Call before `import bpy`."""
    repo = USER / "extensions" / "user_default"
    repo.mkdir(parents=True, exist_ok=True)
    link = repo / "mpfb"
    if not MPFB_SRC.is_dir():
        sys.exit(f"MPFB source not found at {MPFB_SRC} (set MPFB_SRC)")
    if link.is_symlink() and Path(os.readlink(link)) != MPFB_SRC:
        link.unlink()
    if not link.exists():
        link.symlink_to(MPFB_SRC, target_is_directory=True)
    os.environ["BLENDER_USER_RESOURCES"] = str(USER)


def start():
    """A clean Blender session with MPFB enabled. Returns the bpy module."""
    prepare_environment()
    import bpy  # noqa: E402  (must follow prepare_environment)
    import addon_utils  # noqa: E402  (only exists once bpy is loaded)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable(MODULE, default_set=True, persistent=True)
    addon_utils.enable("io_scene_gltf2", default_set=True, persistent=True)
    addon_utils.enable("io_anim_bvh", default_set=True, persistent=True)
    return bpy


def service(path: str, name: str):
    """An MPFB service class, e.g. service("services.humanservice", "HumanService")."""
    return getattr(importlib.import_module(f"{MODULE}.{path}"), name)
