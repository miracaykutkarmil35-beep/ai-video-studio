"""Turn MakeHuman's bundled recordings into a motion file for the engine.

    python scripts/dizi/blender/build_motions.py

Writes public/dizi/motions/motions.json:

    faceUnits   the 59 face pose units (brows, lids, lips, jaw, tongue) as
                bone rotations relative to rest

Every rotation is a bone's rotation relative to its own rest pose
("basis"), written in glTF axes (w, x, z, -y), so it can be applied to any
character built on the default rig: bone.quaternion = rest * basis.

Source: MakeHuman, makehuman/data/poseunits (licence as stated in that file,
recorded in dizi/LISANSLAR.md). The walk that ships with MakeHuman is AGPL
and made for another rig, so it is not used: body motion is the engine's own.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import mh  # noqa: E402

bpy = mh.start()

import retarget  # noqa: E402

OUT = mh.ROOT / "public" / "dizi" / "motions" / "motions.json"


def gltf_quat(q):
    """A pose rotation as [x, y, z, w].

    Pose rotations are written in the bone's own axes, and the glTF export
    keeps every bone's own axes as they are (only the armature as a whole is
    turned from Z-up to Y-up), so the numbers carry over unchanged.
    """
    return [round(q.x, 6), round(q.y, 6), round(q.z, 6), round(q.w, 6)]


def is_identity(q) -> bool:
    return abs(q.w) > 0.99999


def main() -> None:
    human_service = mh.service("services.humanservice", "HumanService")
    human = human_service.create_human()
    rig = human_service.add_builtin_rig(human, "default")

    # --- face pose units -------------------------------------------------
    meta = json.loads(
        (mh.MAKEHUMAN_DATA / "poseunits" / "face-poseunits.json").read_text()
    )
    names: list[str] = meta["framemapping"]
    face = retarget.import_bvh(
        bpy, str(mh.MAKEHUMAN_DATA / "poseunits" / "face-poseunits.bvh"), "face"
    )
    samples = retarget.sample(bpy, face, rig, list(range(1, len(names) + 1)))
    rest = samples[0]["basis"]
    units: dict[str, dict[str, list[float]]] = {}
    for name, entry in zip(names, samples):
        if name == "Rest":
            continue
        bones = {}
        for bone, quat in entry["basis"].items():
            relative = rest[bone].inverted() @ quat
            if not is_identity(relative):
                bones[bone] = gltf_quat(relative)
        units[name] = bones
    bpy.data.objects.remove(face)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(
            {
                "source": "MakeHuman data/poseunits/face-poseunits.bvh",
                "faceUnits": units,
            },
            separators=(",", ":"),
        )
    )
    print(f"{len(units)} face units -> {OUT}")


main()
