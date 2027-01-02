"""Dressing a character from the CC0 MakeHuman asset library.

A character is the MakeHuman base mesh plus fitted pieces: eyes, brows,
lashes, teeth, tongue, hair and clothes. MPFB fits each piece to the body's
proportions and copies the body's skin weights onto it, so everything bends
with the one skeleton. What this module adds is what a real-time engine
needs: the hidden helper geometry and the skin under the clothes are
removed, textures are brought down to web sizes, and every material is a
plain PBR material that glTF can carry.
"""

from __future__ import annotations

import os
from pathlib import Path

import mh

ASSETS = Path(
    os.environ.get("DIZI_MH_ASSETS", str(mh.ROOT / ".cache" / "dizi" / "mh-assets"))
)

# Largest edge of each kind of texture in the exported file.
SIZES = {"skin": 2048, "clothes": 1024, "hair": 1024, "small": 512}


def apply_target(target_service, human, name: str, value: float) -> None:
    """Load one MakeHuman detail target (e.g. "nose/nose-width-incr")."""
    path = mh.MPFB_SRC / "data" / "targets" / f"{name}.target.gz"
    if not path.exists():
        raise SystemExit(f"unknown target {name}")
    target_service.load_target(human, str(path), weight=value)


def asset(kind: str, name: str, suffix: str) -> Path:
    folder = ASSETS / kind / name
    found = sorted(folder.glob(f"*{suffix}"))
    if not found:
        raise SystemExit(f"{kind}/{name}: no {suffix} file under {ASSETS}")
    return found[0]


def srgb(hex_colour: str) -> tuple[float, float, float, float]:
    h = hex_colour.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


class Character:
    def __init__(self, bpy, human, rig, definition: dict):
        self.bpy = bpy
        self.human = human
        self.rig = rig
        self.definition = definition
        self.id: str = definition["id"]
        self.pieces: list = []
        self.human_service = mh.service("services.humanservice", "HumanService")
        human.name = f"{self.id}.govde"
        rig.name = self.id

    # --- pieces ------------------------------------------------------------
    def _add(self, mhclo: Path, kind: str, material: Path | None = None):
        obj = self.human_service.add_mhclo_asset(
            str(mhclo),
            self.human,
            asset_type=kind,
            subdiv_levels=0,
            material_type="MAKESKIN",
        )
        if material is not None:
            skin = mh.service("entities.material.makeskinmaterial", "MakeSkinMaterial")()
            skin.populate_from_mhmat(str(material))
            for slot in obj.material_slots:
                skin.apply_node_tree(slot.material)
        obj["dizi_kind"] = kind
        self.pieces.append(obj)
        return obj

    def split_body(self) -> None:
        skin = self.definition["skin"]
        self.human_service.set_character_skin(
            str(asset("skins", skin["texture"], ".mhmat")),
            self.human,
            skin_type="MAKESKIN",
            material_instances=False,
        )
        self.human["dizi_kind"] = "Skin"

    def make_eyes(self) -> None:
        eyes = self.definition["eyes"]
        material = ASSETS / "eyes" / "materials" / f"{eyes['colour']}.mhmat"
        self._add(asset("eyes", "high-poly", ".mhclo"), "Eyes", material)
        self._add(asset("eyebrows", eyes.get("brows", "eyebrow001"), ".mhclo"), "Eyebrows")
        self._add(asset("eyelashes", eyes.get("lashes", "eyelashes01"), ".mhclo"), "Eyelashes")

    def make_mouth(self) -> None:
        self._add(asset("teeth", "teeth_base", ".mhclo"), "Teeth")
        self._add(asset("tongue", "tongue01", ".mhclo"), "Tongue")

    def make_hair(self) -> None:
        hair = self.definition.get("hair")
        if hair:
            self._add(asset("hair", hair["style"], ".mhclo"), "Hair")

    def make_clothes(self) -> None:
        for entry in self.definition.get("clothes", []):
            if isinstance(entry, str):
                entry = {"item": entry}
            obj = self._add(asset("clothes", entry["item"], ".mhclo"), "Clothes")
            if entry.get("parts"):
                import fabric

                fabric.retexture(self.bpy, obj, entry, self.rig, ASSETS)

    # --- making it real-time ready -------------------------------------------
    def finish(self) -> None:
        bpy = self.bpy
        objects = [self.human, *self.pieces]
        for obj in objects:
            bpy.ops.object.select_all(action="DESELECT")
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            if obj.data.shape_keys:
                bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
            # Masks hide the helper cage and the skin under clothes. Applied
            # here, that geometry is gone from the file, not just hidden.
            for modifier in list(obj.modifiers):
                if modifier.type == "MASK":
                    bpy.ops.object.modifier_apply(modifier=modifier.name)
                elif modifier.type != "ARMATURE":
                    obj.modifiers.remove(modifier)
            self._prune_groups(obj)
            for polygon in obj.data.polygons:
                polygon.use_smooth = True
        self._tint()
        self._shrink_textures()

    def _prune_groups(self, obj) -> None:
        bones = self.rig.data.bones
        used = set()
        for vertex in obj.data.vertices:
            for g in vertex.groups:
                if g.weight > 0:
                    used.add(obj.vertex_groups[g.group].name)
        for name in [g.name for g in obj.vertex_groups]:
            if name not in used or name not in bones:
                obj.vertex_groups.remove(obj.vertex_groups[name])

    def _images(self, obj):
        for slot in obj.material_slots:
            if slot.material and slot.material.node_tree:
                for node in slot.material.node_tree.nodes:
                    if node.type == "TEX_IMAGE" and node.image:
                        yield slot.material, node

    def _tint(self) -> None:
        """Recolour hair and clothes by multiplying their texture."""
        tints = dict(self.definition.get("tints", {}))
        hair = self.definition.get("hair")
        if hair and hair.get("colour"):
            tints[hair["style"]] = hair["colour"]
            brows = self.definition["eyes"].get("brows", "eyebrow001")
            tints.setdefault(brows, hair["colour"])
        for obj in self.pieces:
            name = obj.name.split(".")[-1]
            colour = tints.get(name)
            if not colour:
                continue
            if hair and hair.get("recolour") and name == hair["style"]:
                for _, node in self._images(obj):
                    self._bleach(node.image)
            for slot in obj.material_slots:
                tree = slot.material.node_tree
                shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
                socket = shader.inputs["Base Color"]
                if not socket.is_linked:
                    socket.default_value = srgb(colour)
                    continue
                source = socket.links[0].from_socket
                mix = tree.nodes.new("ShaderNodeMix")
                mix.data_type = "RGBA"
                mix.blend_type = "MULTIPLY"
                mix.inputs[0].default_value = 1.0
                tree.links.new(source, mix.inputs[6])
                mix.inputs[7].default_value = srgb(colour)
                tree.links.new(mix.outputs[2], socket)

    @staticmethod
    def _bleach(image) -> None:
        """Turn a hair texture into light grey strands, keeping its detail
        and its cut-out. Multiplying a dark texture can only darken it, so
        grey or light hair needs the texture's own colour taken out first;
        the tint then gives the strands their colour."""
        import numpy as np

        pixels = np.empty(image.size[0] * image.size[1] * 4, dtype=np.float32)
        image.pixels.foreach_get(pixels)
        pixels = pixels.reshape(-1, 4)
        light = pixels[:, :3] @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
        solid = pixels[:, 3] > 0.5
        mean = float(light[solid].mean()) if solid.any() else 0.5
        light = np.clip(light * (0.78 / max(mean, 1e-3)), 0.0, 1.0)
        pixels[:, :3] = light[:, None]
        image.pixels.foreach_set(pixels.ravel())
        image.update()

    def _shrink_textures(self) -> None:
        for obj in [self.human, *self.pieces]:
            kind = obj.get("dizi_kind", "Clothes")
            limit = {
                "Skin": SIZES["skin"],
                "Clothes": SIZES["clothes"],
                "Hair": SIZES["hair"],
            }.get(kind, SIZES["small"])
            for _, node in self._images(obj):
                image = node.image
                width, height = image.size
                if max(width, height) > limit:
                    scale = limit / max(width, height)
                    image.scale(int(width * scale), int(height * scale))

    # --- output ----------------------------------------------------------------
    def export(self, path: Path) -> None:
        bpy = self.bpy
        bpy.ops.object.select_all(action="DESELECT")
        self.rig.select_set(True)
        for obj in [self.human, *self.pieces]:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = self.rig
        bpy.ops.export_scene.gltf(
            filepath=str(path),
            export_format="GLB",
            use_selection=True,
            export_apply=False,
            export_animations=False,
            export_skins=True,
            export_all_influences=False,
            export_yup=True,
            export_image_format="WEBP",
            export_image_quality=88,
            export_materials="EXPORT",
            export_tangents=False,
            # Carries each piece's kind ("dizi_kind") to the engine, which
            # decides from it how the piece is drawn (cut-out hair, ...).
            export_extras=True,
        )

    def measurements(self) -> dict:
        bones = self.rig.data.bones
        objects = [self.human, *self.pieces]
        top = max(v.co.z for v in self.human.data.vertices)
        return {
            "id": self.id,
            "name": self.definition.get("name", self.id),
            "height": round(top, 3),
            "eyeHeight": round(bones["eye.L"].head_local.z, 3),
            "pieces": [o.name for o in objects],
            "triangles": sum(
                sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objects
            ),
        }
