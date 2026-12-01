"""Couch, window and beanbags.

Everything the lounge atlas paints carries a name of its own (`couch_foot_0`, `pillow_coral`, …): the
paint script finds the parts by these names, and the groups (`lounge_plush`, `controller_ink`, …) give
it the frames to place faces and buttons in.
"""
import math

import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from .kit import *  # noqa: F403


COUCH = {
    "length": 6.8, "depth": 2.2, "arm": 0.56, "base": 0.55, "seat": 0.4, "back": 0.48,
    "at": (5.85, -0.8), "turn": -math.pi / 2 - 0.3,
}

# Surface points the paint script follows (the throw's grid, in the couch frame), filled by the build.
GUIDES = {}

# Pillows from the back end of the couch to the front: x, colour, turn.
PILLOWS = (("coral", -2.39, "peach", -0.35), ("rose", 0.65, "rose", 0.1), ("lilac", 1.25, "lilac", 0.35))


def build_couch():
    """The couch on the right, turned toward the TV corner: rolled arms, puffy cushions, pillows."""
    length, depth, arm, back = COUCH["length"], COUCH["depth"], COUCH["arm"], COUCH["back"]
    base, seat = COUCH["base"], COUCH["base"] + COUCH["seat"]
    root = group("couch", (*COUCH["at"], 0), COUCH["turn"])
    feet = [(x, y) for x in (-length / 2 + 0.35, length / 2 - 0.35) for y in (-depth / 2 + 0.3, depth / 2 - 0.3)]
    for index, (x, y) in enumerate(feet):
        lathe(f"couch_foot_{index}", [(0, 0), (0.06, 0), (0.1, 0.18), (0, 0.18)], (x, y, 0), "wood_dark", segments=10, parent=root)
    soft("couch_base", (length - 0.1, depth - 0.1, base - 0.14), (0, 0, (base + 0.14) / 2), "couch", shape=(0.3, 0.2), parent=root)
    soft("couch_back", (length, back, 1.5), (0, depth / 2 - back / 2, 0.89), "couch", shape=(0.35, 0.3), puff=(0, 0.06, 0.04), cuts=7, parent=root)
    arms = [soft("couch_arm", (arm, depth, 1.02), (sign * (length / 2 - arm / 2), 0, 0.65), "couch", shape=(0.5, 0.3), puff=(0.06, 0, 0.1), parent=root) for sign in (-1, 1)]
    inner = length - 2 * arm
    width = inner / 3
    for index in range(3):
        x = -inner / 2 + (index + 0.5) * width
        cushion = depth - back - 0.04
        soft("couch_seat", (width - 0.04, cushion, COUCH["seat"]), (x, -depth / 2 + cushion / 2, base + COUCH["seat"] / 2), "couch", shape=(0.35, 0.3), puff=(0.03, 0.03, 0.25), cuts=5, parent=root)
        soft("couch_cushion", (width - 0.06, 0.42, 0.9), (x, depth / 2 - back - 0.21, seat + 0.4), "couch", shape=(0.4, 0.35), puff=(0.03, 0.3, 0.04), rot=(-0.2, 0, 0), cuts=5, parent=root)
    for name, x, mat, turn in PILLOWS:
        pillow = group(f"pillow_{name}_frame", (x, 0.08, seat - 0.02), turn, root)
        soft(f"pillow_{name}", (0.8, 0.26, 0.78), (0, 0, 0.42), mat, shape=(0.42, 0.38), warp=pinch(1, 0.62), rot=(-0.4, 0, 0), cuts=5, parent=pillow)
    plush((-1.0, -0.45, seat - 0.02), 1.0, "blue", 0.15, root)
    for x, mat, turn in ((0.15, "white", 0.4), (0.85, "ink", -0.5)):
        controller((x, -0.6, seat + 0.05), mat, turn, root)
    blanket(arms[1], root)


def plush(loc, size, mat, turn, parent):
    """The plush jelly on the couch, as `kit.plush` but with names of its own for the paint script."""
    root = group("lounge_plush", loc, turn, parent)
    soft("lounge_plush_body", (0.86 * size, 0.7 * size, 0.62 * size), (0, 0, 0.3 * size), mat, shape=(0.6, 0.9), puff=(0, 0, 0.1), cuts=6, parent=root)
    ball("lounge_plush_head", (0.66 * size, 0.6 * size, 0.6 * size), (0, 0, 0.72 * size), mat, parent=root)
    for side, sign in (("l", -1), ("r", 1)):
        ball(f"lounge_plush_hand_{side}", (0.2 * size,) * 3, (sign * 0.44 * size, -0.08 * size, 0.38 * size), mat, segments=10, parent=root)
        ball(f"lounge_plush_eye_{side}", (0.08 * size, 0.05 * size, 0.13 * size), (sign * 0.12 * size, -0.285 * size, 0.76 * size), "ink", segments=10, parent=root)


def blanket(arm, parent):
    """A throw over the front arm: it follows the arm's real surface (rays against the arm mesh), runs a
    little down the inner side and falls down the outside in soft folds to a slanted hem."""
    tree = BVHTree.FromPolygons([v.co + arm.location for v in arm.data.vertices], [p.vertices[:] for p in arm.data.polygons])
    x0, centre = arm.location.x, 0.82
    front, rear = -0.8, 0.44

    def hit(origin, direction):
        found = tree.ray_cast(Vector(origin) - Vector(direction) * 2.0, Vector(direction))
        return (found[0], found[1]) if found[0] else (Vector(origin), Vector(direction) * -1)

    rows = []
    for step in range(12):
        f = step / 11
        y = front + (rear - front) * f
        hem = 0.3 + 0.16 * f + 0.025 * math.sin(f * 9.0)
        row = []
        for angle in (150, 125, 100, 80, 58, 36, 14):
            a = math.radians(angle)
            row.append((*hit((x0, y, centre), (-math.cos(a), 0, -math.sin(a))), 0.0))
        for k in range(1, 6):
            z = 0.72 + (hem - 0.72) * k / 5
            row.append((*hit((x0, y, z), (-1, 0, 0)), k / 5))
        points = []
        for spot, normal, hang in row:
            fold = 0.07 * hang * (0.5 + 0.35 * math.sin(y * 14.0 + 0.8) + 0.15 * math.sin(y * 31.0))
            points.append(spot + normal * (0.04 + 0.03 * hang) + Vector((fold, 0, 0)))
        rows.append(points)
    GUIDES["throw"] = [[tuple(point) for point in row] for row in rows]
    sheet("throw", rows, "leaf", (0.5, 0, 1), parent=parent, solid=0.05)


def controller(loc, mat, turn, parent):
    """A gamepad lying on the seat; the paint script adds d-pad and buttons left and right."""
    root = group(f"controller_{mat}", loc, turn, parent)
    soft(f"controller_{mat}_body", (0.52, 0.28, 0.12), (0, 0, 0), mat, shape=(0.5, 0.45), cuts=5, parent=root)
    for side, sign in (("l", -1), ("r", 1)):
        soft(f"controller_{mat}_grip_{side}", (0.18, 0.3, 0.14), (sign * 0.22, -0.1, -0.01), mat, shape=(0.8, 0.8), cuts=3, rot=(0, 0, sign * 0.3), parent=root)
        lathe("controller_stick", [(0, 0), (0.035, 0), (0.045, 0.06), (0, 0.07)], (sign * 0.085, -0.045, 0.04), ("neon_mint", "neon_rose")[sign > 0], segments=10, parent=root)


WINDOW = {"y": 1.75, "z": 3.0, "size": (2.3, 1.7), "frame": 0.13}


def flat(name, outline, thick, loc, mat, parent):
    """A flat shape in the x-z plane of its frame, `thick` deep toward -y (the room)."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, 0, z)) for x, z in outline])
    bmesh.ops.translate(bm, verts=bmesh.ops.extrude_face_region(bm, geom=[face])["geom"][: len(outline)], vec=(0, -thick, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(name, bm, mat, loc, parent=parent)


def crescent(radius, bite, shift, steps=40):
    """Outline of a crescent: a disc of `radius` with a disc of `bite` at `shift` cut away."""
    outer = [(radius * math.cos(a), radius * math.sin(a)) for a in (math.tau * i / steps for i in range(steps))]
    keep = [math.dist(p, shift) > bite for p in outer]
    start = next(i for i in range(steps) if keep[i] and not keep[i - 1])
    arc = [outer[(start + i) % steps] for i in range(steps) if keep[(start + i) % steps]]
    inner = [(shift[0] + bite * math.cos(a), shift[1] + bite * math.sin(a)) for a in (math.tau * i / steps for i in range(steps))]
    inside = [math.hypot(*p) < radius for p in inner]
    first = next(i for i in range(steps) if inside[i] and not inside[i - 1])
    hollow = [inner[(first + i) % steps] for i in range(steps) if inside[(first + i) % steps]]
    return arc + list(reversed(hollow))


def sparkle(size, points=4):
    """Outline of a four-pointed twinkle with curved sides."""
    out = []
    for i in range(points * 3):
        a = math.tau * i / (points * 3) + math.pi / 2
        r = size if i % 3 == 0 else size * 0.32
        out.append((r * math.cos(a), r * math.sin(a)))
    return out


def build_window():
    """A window in the right wall with a night sky, a moon, curtains tied back to the sides."""
    width, height = WINDOW["size"]
    frame = WINDOW["frame"]
    root = group("window", (ROOM["width"] / 2, WINDOW["y"], WINDOW["z"]), -math.pi / 2)
    panel("window_sky", width, height, (0, -0.02, 0), "sky", parent=root)
    flat("window_moon", crescent(0.21, 0.18, (0.13, 0.08)), 0.03, (0.5, -0.03, 0.4), "neon_peach", root)
    for x, z, size in ((-0.7, 0.55, 0.07), (-0.25, 0.2, 0.05), (-0.85, -0.25, 0.05), (0.2, -0.45, 0.06), (0.85, -0.2, 0.04), (-0.35, 0.65, 0.04)):
        flat("window_star", sparkle(size * 1.1), 0.02, (x, -0.03, z), "neon_peach", root)
    for side, sign in (("l", -1), ("r", 1)):
        box(f"window_frame_{side}", (frame, 0.16, height + 2 * frame), (sign * (width / 2 + frame / 2), -0.08, 0), "trim", bevel=0.04, parent=root)
    for side, sign in (("b", -1), ("t", 1)):
        box(f"window_frame_{side}", (width + 2 * frame, 0.16, frame), (0, -0.08, sign * (height / 2 + frame / 2)), "trim", bevel=0.04, parent=root)
    box("window_bar_v", (0.07, 0.08, height), (0, -0.05, 0), "trim", bevel=0.02, parent=root)
    box("window_bar_h", (width, 0.08, 0.07), (0, -0.05, 0.1), "trim", bevel=0.02, parent=root)
    box("window_sill", (width + 0.5, 0.36, 0.1), (0, -0.18, -height / 2 - frame - 0.04), "trim", bevel=0.04, parent=root)
    rod = height / 2 + 0.32
    sweep("curtain_rod", [(-width / 2 - 0.65, -0.28, rod), (width / 2 + 0.65, -0.28, rod)], 0.04, "wood_dark", parent=root)
    for side, sign in (("l", -1), ("r", 1)):
        ball(f"curtain_rod_end_{side}", (0.14, 0.14, 0.14), (sign * (width / 2 + 0.68), -0.28, rod), "gold", segments=10, parent=root)
        curtain(side, sign, width / 2 + 0.6, rod - 0.06, root)


# Rows of a curtain from the rod (0) to the hem (1): denser around the tie-back and at the hem.
CURTAIN_ROWS = (0, 0.14, 0.28, 0.4, 0.5, 0.57, 0.62, 0.67, 0.74, 0.83, 0.92, 1.0)


def curtain(side, sign, outer, top, parent):
    """A curtain hanging in folds from the rod, tied back toward the outer edge. The folds stay shallow
    for their width, so the hem waves instead of stepping."""
    length, width, folds, per_fold = 2.2, 1.05, 4, 7
    rows = []
    for t in CURTAIN_ROWS:
        tie = 1 - 0.55 * math.exp(-(((t - 0.62) / 0.2) ** 2))
        depth = 0.06 * (1 + 0.25 * t) * tie ** 0.5
        cols = []
        for col in range(folds * per_fold + 1):
            s = col / (folds * per_fold)
            wave = math.sin(s * folds * math.tau)
            cols.append((sign * (outer - s * width * tie), -0.3 + depth * wave - depth, top - t * length))
        rows.append(cols)
    sheet(f"curtain_{side}", rows, "fabric_rose", (0, -1, 0), parent=parent, solid=0.035)
    z = top - 0.62 * length
    band = [(sign * (outer - 0.24 + 0.28 * math.cos(a)), -0.3 - 0.17 * math.sin(a), z + 0.03 * math.sin(a)) for a in (math.pi * k / 6 for k in range(7))]
    sweep(f"curtain_tie_{side}", band, 0.045, "gold", parent=parent)


# Beanbags: where, colour, turn (both face the TV).
BEANBAGS = (((-5.3, -4.15), "fabric_lilac", 2.3), ((-3.15, -4.75), "fabric_sky", 2.6))


def beanbag_warp(p, half):
    """Slumps a ball into a beanbag: flat and wide below, a low back rest at +y, a deep seat pressed in
    toward the front (-y) with a soft roll around it, the sides gathered in gentle panels, so the seat
    reads from above even when the back faces the camera."""
    p.z = max(p.z, -0.7)
    spread = 1 + 0.16 * (1 - (p.z + 0.7) / 1.7)
    panels = 1 + 0.035 * math.cos(6 * math.atan2(p.y, p.x)) * max(0.0, 1 - abs(p.z - 0.1) / 0.8)
    p.x, p.y = p.x * spread * panels, p.y * spread * panels
    up = max(0.0, p.z)
    p.z += 0.26 * p.y * up
    reach = math.hypot(p.x / 0.62, (p.y + 0.14) / 0.56)
    p.z -= 0.62 * math.exp(-(reach ** 2.6)) * up
    p.z += 0.12 * math.exp(-(((reach - 1.28) / 0.28) ** 2)) * up
    p.y -= 0.08 * max(0.0, -p.y) * (1 - p.z * p.z)
    p.z += 0.7
    return p


def build_beanbags():
    for (x, y), mat, turn in BEANBAGS:
        soft("beanbag", (1.75, 1.75, 1.15), (x, y, 0), mat, shape=(0.85, 0.9), cuts=10, warp=beanbag_warp, rot=(0, 0, turn))
