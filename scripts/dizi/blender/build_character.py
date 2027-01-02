"""Build one character of the drama studio as a rigged GLB.

    python scripts/dizi/blender/build_character.py dizi/kutuphane/karakterler/<id>.json

The definition file is the character's permanent record (build, face, skin,
hair, clothes). The same file always gives the same character, which is what
keeps a face and a wardrobe unchanged from episode to episode.

Output: public/dizi/characters/<id>.glb (+ <id>.json with measurements the
engine needs), and a preview sheet under .cache/dizi/previews/.

The body, skeleton, face shapes, skin, hair and clothes all come from the
MakeHuman project's CC0 library (see dizi/LISANSLAR.md). The asset pack is
not in the repository; scripts/dizi/blender/fetch_assets.sh downloads it.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import mh  # noqa: E402

bpy = mh.start()

import parts  # noqa: E402
import preview  # noqa: E402

MACROS = (
    "gender",
    "age",
    "muscle",
    "weight",
    "height",
    "proportions",
    "african",
    "asian",
    "caucasian",
)


def build(definition: dict, out_dir: Path, preview_dir: Path) -> None:
    human_service = mh.service("services.humanservice", "HumanService")
    target_service = mh.service("services.targetservice", "TargetService")
    props = mh.service("entities.objectproperties", "HumanObjectProperties")

    human = human_service.create_human()
    body = definition["body"]
    for key in MACROS:
        props.set_value(key, float(body[key]), entity_reference=human)
    target_service.reapply_macro_details(human)
    for name, value in definition.get("targets", {}).items():
        parts.apply_target(target_service, human, name, float(value))

    rig = human_service.add_builtin_rig(human, "default")
    rig.name = definition["id"]

    character = parts.Character(bpy, human, rig, definition)
    character.split_body()
    character.make_eyes()
    character.make_mouth()
    character.make_hair()
    character.make_clothes()
    character.finish()

    out_dir.mkdir(parents=True, exist_ok=True)
    glb = out_dir / f"{definition['id']}.glb"
    character.export(glb)
    (out_dir / f"{definition['id']}.json").write_text(
        json.dumps(character.measurements(), indent=2, ensure_ascii=False) + "\n"
    )
    preview_dir.mkdir(parents=True, exist_ok=True)
    sheet = preview_dir / f"{definition['id']}.jpg"
    preview.sheet(bpy, character, sheet)
    # A small copy for the panel's character library.
    from PIL import Image

    image = Image.open(sheet)
    image.thumbnail((1200, 1200))
    image.save(out_dir / f"{definition['id']}.jpg", quality=82)
    print(f"{definition['id']}: {glb} ({glb.stat().st_size / 1e6:.1f} MB)")


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    definition = json.loads(Path(sys.argv[1]).read_text())
    build(
        definition,
        mh.ROOT / "public" / "dizi" / "characters",
        mh.ROOT / ".cache" / "dizi" / "previews",
    )


main()
