"""Copy a BVH recording onto the MakeHuman default rig.

The BVH files that ship with MakeHuman (face pose units, a walk) use the same
bone names as the default rig, but a BVH skeleton has no bone orientations:
every joint's rest frame is the world frame. The copy therefore works with
rotations relative to rest, measured in armature space:

    delta  = source_pose * source_rest^-1
    target = delta * target_rest

and turns the result back into each target bone's own `matrix_basis`.
"""

from __future__ import annotations

from mathutils import Matrix, Quaternion, Vector


def import_bvh(bpy, path: str, name: str):
    """Import a BVH as an armature in Blender's axes. Returns the object."""
    before = set(bpy.data.objects)
    bpy.ops.import_anim.bvh(
        filepath=path,
        axis_forward="-Z",
        axis_up="Y",
        rotate_mode="QUATERNION",
        update_scene_fps=False,
        update_scene_duration=False,
        use_fps_scale=False,
    )
    created = [o for o in bpy.data.objects if o not in before]
    source = created[0]
    source.name = name
    return source


def _rest(bone) -> Matrix:
    return bone.matrix_local.to_3x3()


def sample(
    bpy,
    source,
    target,
    frames: list[int],
    *,
    root_motion: bool = False,
) -> list[dict]:
    """For each frame: {bone: basis quaternion}, plus the root's travel.

    The basis quaternion is the bone's rotation relative to its own rest
    pose, in its own axes, which is what carries over between characters of
    different build.
    """
    scene = bpy.context.scene
    names = [b.name for b in target.data.bones if b.name in source.data.bones]
    order = [b for b in target.data.bones]  # parents come before children
    src_scale = source.matrix_world.to_scale().x
    out: list[dict] = []
    root_name = order[0].name
    src_root_rest = source.data.bones[root_name].head_local.copy()

    for frame in frames:
        scene.frame_set(frame)
        bpy.context.view_layer.update()
        pose_world: dict[str, Matrix] = {}
        basis: dict[str, Quaternion] = {}
        for bone in order:
            rest = _rest(bone)
            if bone.name in names:
                sb = source.data.bones[bone.name]
                sp = source.pose.bones[bone.name]
                delta = sp.matrix.to_3x3() @ _rest(sb).inverted()
                world = delta @ rest
            elif bone.parent is not None:
                # Not recorded: keep the rest offset from the parent.
                world = (
                    pose_world[bone.parent.name]
                    @ _rest(bone.parent).inverted()
                    @ rest
                )
            else:
                world = rest
            pose_world[bone.name] = world
            if bone.parent is None:
                local = rest.inverted() @ world
            else:
                parent_rest = _rest(bone.parent)
                rest_local = parent_rest.inverted() @ rest
                local = (
                    rest_local.inverted()
                    @ pose_world[bone.parent.name].inverted()
                    @ world
                )
            basis[bone.name] = local.to_quaternion().normalized()
        entry: dict = {"basis": basis}
        if root_motion:
            head = source.pose.bones[root_name].head
            travel = (Vector(head) - src_root_rest) * src_scale
            entry["root"] = travel
        out.append(entry)
    return out


def write_action(bpy, target, samples: list[dict], name: str):
    """Key the sampled poses onto the target rig, one sample per frame."""
    action = bpy.data.actions.new(name)
    target.animation_data_create()
    target.animation_data.action = action
    for pb in target.pose.bones:
        pb.rotation_mode = "QUATERNION"
    for index, entry in enumerate(samples):
        for bone_name, quat in entry["basis"].items():
            pb = target.pose.bones[bone_name]
            pb.rotation_quaternion = quat
            pb.keyframe_insert("rotation_quaternion", frame=index)
    return action
