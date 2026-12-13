"""Builds `santa-hat`: a soft felt Santa hat whose tip flops over to the pet's left and a little back,
with a thick, fluffy white roll round its rim and a fluffy white bommel on the tip.

The felt is one implicit surface: a broad cone over the crown that leans forward a little, bends
over to the side and hangs down, the hanging tip folded softly into the cone, cut off below the rim
line. The rim line runs low over the forehead and the sides and rises towards the back, so from the
app's camera, which looks up at the hat, nothing behind the head shows below the front of the rim.
The roll sits on that line all the way round (the stage looks from above); tufts of fur stand out
of its outline, like the bommel's. The felt takes the wearer's colour, red without one; the roll
and the bommel stay white. The whole hat stays below the speech bubble.

The tip flops to -x: the +x hand waves beside the head (x 1.12, y 0.8); both hands cheer at |x|
0.85, y 1.0, where the bommel only touches the top of the left one.

    blender blender/cosmetics.blend --background --python blender/build_santa_hat.py -- [--save] [--export]

Geometry is in Three.js coordinates (y up, +z front); see README.md for the modelling rules.
"""
import math
import os
import sys

import bmesh
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import generator  # noqa: E402
from shapes import (  # noqa: E402
    HEAD_DEPTH, HEAD_Z, from_blender, fur, loop_skin, outward, problems, ray_onto, ring_at, sd_chain, sdf_gradient,
    smooth_union, to_blender, unit_rows,
)

# The felt as balls (x, y, z, radius) joined by round cones: a broad cone over the crown that bends
# over to the left and a little back and hangs down. Its z is squeezed by `DEPTH` round the head's
# middle, like the head, so the brim hugs the forehead instead of standing off it.
FELT = [
    (0.0, 0.7, HEAD_Z, 0.66),
    (-0.1, 1.2, 0.3, 0.29),
    (-0.3, 1.38, 0.2, 0.165),
    (-0.54, 1.385, 0.08, 0.115),
    (-0.73, 1.28, 0.0, 0.085),
    (-0.84, 1.12, -0.04, 0.065),
]
DEPTH = HEAD_DEPTH
# Where the tip folds over (a ball of FELT) and how softly it joins the cone below it.
FOLD = {"at": 3, "soft": 0.2}
# The rim line by the angle round the head (0 at the front, ±pi at the back): `front` high at the
# front, rising by `rise` towards the back with ((1 - cos) / 2) ** `power`, so the sides stay low.
RIM = {"front": 0.93, "rise": 0.32, "power": 2.2}
# The roll on the rim line: half sizes out from the felt and up, pushed out by `out`, `samples` rings.
ROLL = {"out": 0.03, "deep": 0.066, "tall": 0.088, "samples": 160, "ring": 18}
# Fur on the outline of roll and bommel (see `shapes.fur`).
ROLL_TUFTS = {"cell": 0.045, "reach": 0.045, "height": 0.02, "sharp": 1.3, "edge": (0.3, 0.8), "seed": "muetzenrand"}
BOMMEL_TUFTS = {"cell": 0.04, "reach": 0.04, "height": 0.022, "sharp": 1.3, "edge": (0.25, 0.85), "seed": "muetzenbommel"}
# The bommel at the felt's end: `lumps` round domes of about `cap` degrees, like the party hat's.
BOMMEL = {"radius": 0.125, "push": 0.05, "lumps": 30, "cap": 21, "vary": 0.15, "depth": 0.07}
# Surface nets: the box round the felt and its grid step; Decimate thins it to `verts`.
GRID = {"low": (-0.95, 0.75, -0.5), "high": (0.78, 1.72, 0.9), "step": 0.011, "verts": 3200}

# The app's camera (PetScene.tsx) and how far `face_camera` turns the felt's normals to it.
CAMERA, BEND = (0.0, 0.1, 5.8), 0.8

# name -> (hex, glow, fluff, tint). Deeper than they show: the app's gloss, the light lower edge
# and the tone mapping lighten every colour towards pastel. Felt is matte: nearly plush, hardly any
# glow, and its normals turn to the camera (`face_camera`).
SWATCH = {
    "Mützenrot": ("#b0001a", 0.12, 0.85, 1),
    "Mützenweiß": ("#f6f1ea", 0.6, 1.0),
}


def squeeze(points):
    """Points with z stretched by 1 / DEPTH round the head's middle: the felt is round in there."""
    points = np.array(points, float)
    points[..., 2] = HEAD_Z + (points[..., 2] - HEAD_Z) / DEPTH
    return points


def rim_height(angle):
    """How high the rim line runs at `angle` round the head (numpy or float)."""
    return RIM["front"] + RIM["rise"] * ((1 - np.cos(angle)) / 2) ** RIM["power"]


def whole_felt(points):
    """Negative inside the felt before it is cut at the rim: the cone over the crown and the tip
    that hangs from it, joined softly, so the felt folds into the wedge between them."""
    q = squeeze(points)
    return smooth_union(sd_chain(q, FELT[: FOLD["at"] + 1]), sd_chain(q, FELT[FOLD["at"] :]), FOLD["soft"])


def felt_sdf(points):
    """Negative inside the felt, cut off below the rim line."""
    points = np.asarray(points, float)
    q = squeeze(points)
    angle = np.arctan2(q[..., 0], q[..., 2] - HEAD_Z)
    return np.maximum(whole_felt(points), rim_height(angle) - points[..., 1])


def rim_point(angle):
    """Where the rim line meets the felt at `angle`, and the felt's normal there."""
    y = rim_height(angle)
    direction = np.array((math.sin(angle), 0.0, DEPTH * math.cos(angle)))
    direction /= np.linalg.norm(direction)
    start = np.array((0.0, y, HEAD_Z)) + direction * 1.2
    at = ray_onto(whole_felt, start[None], -direction, 1.2)
    normal = sdf_gradient(whole_felt, at)[0]
    return Vector(at[0]), Vector(normal).normalized()


def roll_mesh():
    """The fluffy roll round the rim, a torus whose section stands up along the dome."""
    count = ROLL["samples"]
    angles = [2 * math.pi * k / count for k in range(count)]
    rings = []
    points = [rim_point(angle) for angle in angles]
    for k, (at, normal) in enumerate(points):
        along = (points[(k + 1) % count][0] - points[k - 1][0]).normalized()
        out = (normal - along * normal.dot(along)).normalized()
        up = along.cross(out).normalized()
        if up.y < 0:
            up = -up
        rings.append(ring_at(at + out * ROLL["out"], out, up, ROLL["deep"], ROLL["tall"], ROLL["ring"]))
    return fur(outward(loop_skin(rings)), ROLL_TUFTS)


def bommel_mesh():
    """A fluffy bommel on the tip's end: an icosphere swollen by round domes, with fur on its outline."""
    *_, (x0, y0, z0, _), (x1, y1, z1, _) = FELT
    end = Vector((x1, y1, z1))
    centre = end + (end - Vector((x0, y0, z0))).normalized() * BOMMEL["push"]
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0)
    bm.verts.index_update()
    directions = [v.co.copy() for v in bm.verts]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    golden, count = math.pi * (3 - math.sqrt(5)), BOMMEL["lumps"]
    lumps = []
    for k in range(count):
        y = 1 - 2 * (k + 0.5) / count
        at = Vector((math.cos(golden * k) * math.sqrt(1 - y * y), y, math.sin(golden * k) * math.sqrt(1 - y * y)))
        lumps.append((at, math.radians(BOMMEL["cap"]) * (1 + BOMMEL["vary"] * math.sin(2.4 * k))))
    verts = []
    for d in directions:
        dome = math.sqrt(max(0.0, *(1 - (d.angle(at) / cap) ** 2 for at, cap in lumps)))
        verts.append(centre + d * BOMMEL["radius"] * (1 + BOMMEL["depth"] * (2 * dome - 1)))
    return fur(outward((verts, faces)), BOMMEL_TUFTS)


def face_camera(obj):
    """Turns the felt's normals towards the app's camera, the more the further they turn away from
    it: seen from below, its slopes face so far away that the app's light rim washes the red out to
    pink. Normals that face the camera stay as they are."""
    mesh = obj.data
    points = np.array([from_blender(v.co) for v in mesh.vertices])
    normals = unit_rows(sdf_gradient(felt_sdf, points))
    toward = unit_rows(np.array(CAMERA) - points)
    away = np.clip(1 - (normals * toward).sum(-1, keepdims=True), 0, 1)
    bent = unit_rows(normals + BEND * away * toward)
    mesh.normals_split_custom_set_from_vertices([to_blender(n) for n in bent])


def build(collection):
    """The felt, the roll round its rim and the bommel."""
    mats = {name: generator.material(name, *swatch) for name, swatch in SWATCH.items()}
    felt = generator.add_implicit(collection, "santa_hat_felt", felt_sdf, GRID, mats["Mützenrot"], GRID["verts"])
    face_camera(felt)
    roll, bommel = roll_mesh(), bommel_mesh()
    generator.add_mesh(collection, "santa_hat_roll", roll, mats["Mützenweiß"])
    generator.add_mesh(collection, "santa_hat_bommel", bommel, mats["Mützenweiß"])
    verts = [tuple(from_blender(v.co)) for v in felt.data.vertices]
    parts = {"felt": (verts, []), "roll": roll, "bommel": bommel}
    top = max(max(v[1] for v in mesh[0]) for mesh in parts.values())
    low = min(v[1] for v in roll[0])
    found = problems(parts, 0.04)
    print("CHECK", {"top": round(top, 3), "roll low": round(low, 3)}, found or "ok")
    assert not found, found


generator.run("santa-hat", "Kopf", build, __file__)
