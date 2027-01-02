"""A quick path-traced contact sheet of a finished character.

Only a check for whoever builds the character: the film itself is drawn by
the studio's own engine, not by Blender.
"""

from __future__ import annotations

import math
import subprocess
from pathlib import Path

from mathutils import Vector


def sheet(bpy, character, path: Path, poses: bool = False) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 540
    scene.render.resolution_y = 960
    scene.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("preview")
    world.use_nodes = True
    background = world.node_tree.nodes["Background"]
    background.inputs[0].default_value = (0.75, 0.8, 0.9, 1)
    background.inputs[1].default_value = 0.7
    scene.world = world

    sun = bpy.data.objects.new("preview-sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.2
    sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(58), 0, math.radians(38))
    scene.collection.objects.link(sun)

    floor_mesh = bpy.data.meshes.new("preview-floor")
    floor_mesh.from_pydata(
        [(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [], [(0, 1, 2, 3)]
    )
    floor = bpy.data.objects.new("preview-floor", floor_mesh)
    scene.collection.objects.link(floor)

    camera = bpy.data.objects.new("preview-cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(camera)
    scene.camera = camera

    top = character.measurements()["height"]
    eye = character.measurements()["eyeHeight"]
    shots = [
        ("full", (1.5, -3.9, 1.05), (0, 0, top * 0.52), 50),
        ("half", (-0.9, -1.9, eye - 0.05), (0, 0, eye - 0.22), 60),
        ("face", (0.28, -0.95, eye + 0.01), (0, 0, eye - 0.02), 90),
        ("side", (1.0, -0.25, eye + 0.02), (0, 0.02, eye - 0.02), 90),
    ]
    frames = []
    for name, position, target, lens in shots:
        camera.data.lens = lens
        camera.location = position
        direction = Vector(target) - Vector(position)
        camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        out = path.with_name(f"{path.stem}-{name}.png")
        scene.render.filepath = str(out)
        bpy.ops.render.render(write_still=True)
        frames.append(out)

    inputs = []
    for frame in frames:
        inputs += ["-i", str(frame)]
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex",
         f"hstack=inputs={len(frames)}", "-q:v", "3", str(path)],
        check=True,
    )
    for frame in frames:
        frame.unlink()
    for obj in (sun, floor, camera):
        bpy.data.objects.remove(obj)
