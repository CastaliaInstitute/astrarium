"""Shared Blender rigging operations for atlas dinosaur meshes."""
import math

import bpy
from mathutils import Quaternion, Vector


def blender_point(point):
    x, up, forward = point
    return Vector((x, -forward, up))


def build_rig(mesh, segments, spread=.009, rigid_region=None):
    data = bpy.data.armatures.new("Dinosaur Skeleton")
    rig = bpy.data.objects.new("Dinosaur Rig", data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (head, tail, parent) in segments.items():
        bone = data.edit_bones.new(name)
        bone.head, bone.tail = head, tail
        if parent:
            bone.parent = data.edit_bones[parent]
            bone.use_connect = (bone.parent.tail - head).length < 0.00001
    bpy.ops.object.mode_set(mode="OBJECT")

    # Smooth weights from distances to the described bones. Only nearby
    # bones influence a vertex, and weights are normalized to glTF's four slots.
    groups = [mesh.vertex_groups.new(name=name) for name in segments]
    indices = {name: index for index, name in enumerate(segments)} if rigid_region else {}
    axes = [(head, tail - head, (tail - head).length_squared) for head, tail, _ in segments.values()]
    for vertex in mesh.data.vertices:
        point = mesh.matrix_world @ vertex.co
        candidates = []
        for index, (head, axis, length_sq) in enumerate(axes):
            fraction = max(0, min(1, (point - head).dot(axis) / length_sq))
            distance_sq = (point - head - axis * fraction).length_squared
            candidates.append((distance_sq, index))
        nearest = sorted(candidates)[:4]
        baseline = nearest[0][0]
        weighted = [(math.exp(-(distance_sq - baseline) / spread), index) for distance_sq, index in nearest]
        total = sum(weight for weight, _ in weighted)
        weights = {index: weight / total for weight, index in weighted}
        if rigid_region:
            bone, rigidity = rigid_region(point)
            if rigidity > 0:
                weights = {index: weight * (1 - rigidity) for index, weight in weights.items()}
                index = indices[bone]
                weights[index] = weights.get(index, 0) + rigidity
                weights = dict(sorted(weights.items(), key=lambda entry: -entry[1])[:4])
        normalized = sum(weights.values())
        for index, weight in weights.items():
            if weight > 0:
                groups[index].add([vertex.index], weight / normalized, "REPLACE")
    modifier = mesh.modifiers.new("Dinosaur Skin", "ARMATURE")
    modifier.object = rig
    mesh.parent = rig
    return rig


def angle(vector):
    return math.atan2(vector[1], vector[0])


def leg_rotation(points, travel, lift):
    """Solve the two-joint leg in the sagittal plane, keeping the foot level."""
    hip, knee, ankle, _ = [Vector((forward, up)) for _, up, forward in points]
    upper, lower = knee - hip, ankle - knee
    a, b = upper.length, lower.length
    target = ankle - hip + Vector((travel, lift))
    distance = min(max(target.length, abs(a - b) + .0001), a + b - .0001)
    bend = 1 if upper.x * (ankle.y - hip.y) - upper.y * (ankle.x - hip.x) < 0 else -1
    offset = math.acos(max(-1, min(1, (a*a + distance*distance - b*b) / (2*a*distance))))
    upper_angle = angle(target) + bend * offset
    new_upper = Vector((math.cos(upper_angle), math.sin(upper_angle))) * a
    new_lower = target.normalized() * distance - new_upper
    first = math.remainder(upper_angle - angle(upper), math.tau)
    combined = math.remainder(angle(new_lower) - angle(lower), math.tau)
    return first, combined - first, -combined


def smooth(value):
    return value * value * (3 - 2 * value)


def pose_rotation(rig, name, axis, radians, frame):
    bone = rig.pose.bones[name]
    local_axis = bone.bone.matrix_local.to_3x3().inverted() @ Vector(axis)
    bone.rotation_mode = "QUATERNION"
    bone.rotation_quaternion = Quaternion(local_axis, radians)
    bone.keyframe_insert(data_path="rotation_quaternion", frame=frame, group=name)


