"""December in the living room: a fir tree with lights, a star, a skirt and gifts below it, a pine
garland over the TV, stockings on the sideboard, a wreath on the back wall, a Santa hat for the plush
jelly on the couch and a mug of cocoa on the side table.

It is built in the same run and frame as the room (unscaled, `SCALE` comes from the root) but
exported on its own, `livingRoomWinter.glb` with the atlas `atlas_winter.webp`, so the room's model
and its atlases never change for it. The object names are a contract with the stage: `tree_body`,
`tree_bulb`, `tree_star`, `tree_skirt`, `gift_<n>`, `pine_garland`, `stocking_<n>`, `wreath`,
`plush_santa` and `cocoa`. Further parts of one of them are its copies (`.001`, as `isObjectNamed` in
livingRoomLayout.ts reads them): tiers and trunk of the tree, lid and bow of a gift, the cuff of a
stocking, the bow of the wreath, brim and pompom of the hat, handle and marshmallows of the mug.
Everything else starts with `winter_`. Bulbs and star glow (neon) and keep their own placement like the room's `garland_bulb`;
every other part is painted in the atlas.

`GUIDES` keeps what the paint script needs to find things again (centres of the baubles, frames of
the gifts and stockings), in the unscaled frame, written next to the paint GLB by `--paint`.
"""
import math

import bmesh
from mathutils import Euler, Matrix, Vector

from . import lounge
from .kit import *  # noqa: F403

GUIDES = {}

# Points the room's camera roughly looks from (unscaled), for highlights the paint script places.
CAMERA = (0.0, -19.5, 20.5)


# ---------------------------------------------------------------------------------------------------
# Building blocks


def revolve(name, profile, loc, mat, segments, wobble=None, squeeze=1.0, warp=None, phase=0.0, **more):
    """Like `lathe`, with a hem: `wobble(ring, angle)` gives (radius factor, height offset) per point,
    `squeeze` flattens it along y, `warp(point)` bends the result. Rings with radius 0 close an end."""
    bm = bmesh.new()
    rings = []
    for index, (radius, z) in enumerate(profile):
        if radius < 1e-6:
            rings.append([bm.verts.new(warp(Vector((0, 0, z))) if warp else (0, 0, z))])
            continue
        ring = []
        for step in range(segments):
            angle = phase + math.tau * step / segments
            grow, lift = wobble(index, angle) if wobble else (1.0, 0.0)
            point = Vector((radius * grow * math.cos(angle), radius * grow * math.sin(angle) * squeeze, z + lift))
            ring.append(bm.verts.new(warp(point) if warp else point))
        rings.append(ring)
    for low, high in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            if len(low) == 1:
                bm.faces.new((low[0], high[j], high[i]))
            elif len(high) == 1:
                bm.faces.new((low[i], low[j], high[0]))
            else:
                bm.faces.new((low[i], low[j], high[j], high[i]))
    bm.normal_update()
    return add(name, bm, mat, loc, **more)


def tube(name, points, radii, mat, sides=8, flat=1.0, shape=None, **more):
    """A closed tube along points in the x-z plane, its sections `flat` as deep (along y) as wide.
    `shape(along, around)` scales the radius per point, for a needled rope or a lumpy ring."""
    bm = bmesh.new()
    points = [Vector(p) for p in points]
    rings = []
    for index, (point, radius) in enumerate(zip(points, radii)):
        ahead = points[min(index + 1, len(points) - 1)] - points[max(index - 1, 0)]
        across = ahead.cross(Vector((0, 1, 0))).normalized()
        ring = []
        for k in range(sides):
            a = math.tau * k / sides
            r = radius * (shape(index, a) if shape else 1.0)
            ring.append(bm.verts.new(point + across * r * math.cos(a) + Vector((0, flat * r * math.sin(a), 0))))
        rings.append(ring)
    for low, high in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((low[k], low[(k + 1) % sides], high[(k + 1) % sides], high[k]))
    for ring, end, flip in ((rings[0], points[0], True), (rings[-1], points[-1], False)):
        cap = bm.verts.new(end)
        for k in range(sides):
            face = (ring[k], ring[(k + 1) % sides], cap)
            bm.faces.new(tuple(reversed(face)) if flip else face)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(name, bm, mat, **more)


def blobs(name, pieces, mat, **more):
    """Small balls as one mesh: (centre, size, rotation, segments)."""
    bm = bmesh.new()
    for centre, size, rot, segments in pieces:
        matrix = Matrix.LocRotScale(Vector(centre), Euler(rot).to_quaternion(), Vector(size))
        bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=max(4, segments // 2), radius=0.5, matrix=matrix)
    return add(name, bm, mat, **more)


def bow(at, size, turn=0.0, lean=0.0):
    """A ribbon bow standing in the x-z plane, turned by `turn` about z and tipped back by `lean`: two
    loops and a knot (the tails are painted). Pieces for `blobs`."""
    place = Matrix.Translation(Vector(at)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(-lean, 4, "X")
    pieces = [((sign * 0.55, 0, 0.12), (1.0, 0.36, 0.6), (0, sign * 0.45, 0), 6) for sign in (-1, 1)]
    pieces.append(((0, -0.04, 0), (0.36, 0.36, 0.36), (0, 0, 0), 6))
    out = []
    for centre, scale, rot, segments in pieces:
        local = Matrix.LocRotScale(Vector(centre) * size, Euler(rot).to_quaternion(), Vector(scale) * size)
        loc, quat, scl = (place @ local).decompose()
        out.append((loc, scl, quat.to_euler(), segments))
    return out


def star_outline(outer, inner, points=5):
    return [((outer if i % 2 == 0 else inner) * math.cos(math.pi / 2 + math.pi * i / points),
             (outer if i % 2 == 0 else inner) * math.sin(math.pi / 2 + math.pi * i / points)) for i in range(points * 2)]


def puffy_star(name, loc, outer, inner, depth, mat):
    """A plump five-pointed star in the x-z plane, thickest in the middle, facing -y."""
    bm = bmesh.new()
    rim = [bm.verts.new((x, 0, z)) for x, z in star_outline(outer, inner)]
    middle = [bm.verts.new((x * 0.5, sign * depth * 0.75, z * 0.5)) for sign in (-1, 1) for x, z in star_outline(outer, inner)]
    front, back = middle[:10], middle[10:]
    tips = [bm.verts.new((0, sign * depth, 0)) for sign in (-1, 1)]
    for ring, tip, flip in ((front, tips[0], False), (back, tips[1], True)):
        for i in range(10):
            j = (i + 1) % 10
            quad = (rim[i], rim[j], ring[j], ring[i])
            tri = (ring[i], ring[j], tip)
            bm.faces.new(tuple(reversed(quad)) if flip else quad)
            bm.faces.new(tuple(reversed(tri)) if flip else tri)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(name, bm, mat, loc)


def frame_matrix(loc, turn=0.0, parent=None):
    matrix = Matrix.Translation(Vector(loc)) @ Matrix.Rotation(turn, 4, "Z")
    return parent @ matrix if parent is not None else matrix


# ---------------------------------------------------------------------------------------------------
# The tree, against the back wall between the right speaker and the arcade, below the GG sign

TREE = {"at": (5.0, 5.1), "squeeze": 0.92, "phase": -math.pi / 2}
# Tiers from the bottom: lowest point of the hem, radius of the hem, tip, lobes around the hem.
TIERS = ((0.36, 0.74, 1.12, 9), (0.86, 0.6, 1.58, 8), (1.32, 0.46, 2.0, 7), (1.74, 0.31, 2.43, 6))
# A tier from the middle of its underside out to the hem and up to the tip: (share of the radius,
# share of the height), and how far each ring follows the lobes.
TIER = ((0.0, 0.16), (0.6, 0.06), (0.9, 0.0), (1.0, 0.07), (0.95, 0.2), (0.82, 0.38), (0.62, 0.58), (0.38, 0.77), (0.14, 0.93), (0.0, 0.98))
LOBE = (0, 0.04, 0.12, 0.13, 0.1, 0.06, 0.03, 0.015, 0, 0)
STAR = {"z": 2.58, "outer": 0.19, "inner": 0.085, "depth": 0.07}


def tier_point(index, share, angle, out=0.0):
    """A point on the smooth cone of a tier (without lobes) at `share` of its height above the hem and
    `angle` around the trunk, `out` further outward: where baubles and lights go."""
    bottom, radius, top, _ = TIERS[index]
    height = top - bottom
    rings = [(r, h) for r, h in TIER[3:]]
    for (r0, h0), (r1, h1) in zip(rings, rings[1:]):
        if h0 <= share <= h1:
            t = (share - h0) / (h1 - h0)
            r = (r0 + (r1 - r0) * t) * radius + out
            x, y = TREE["at"]
            return Vector((x + r * math.cos(angle), y + r * math.sin(angle) * TREE["squeeze"], bottom + share * height))
    raise ValueError(share)


def build_tree():
    GUIDES.clear()
    x, y = TREE["at"]
    GUIDES["tree"] = {"at": TREE["at"], "squeeze": TREE["squeeze"], "phase": TREE["phase"], "tiers": TIERS, "profile": TIER, "lobe": LOBE}
    for index, (bottom, radius, top, lobes) in enumerate(TIERS):
        height = top - bottom
        profile = [(r * radius, bottom + h * height) for r, h in TIER]

        def wobble(ring, angle, lobes=lobes):
            wave = math.cos(lobes * (angle - TREE["phase"]))
            return 1 + LOBE[ring] * wave, -0.04 * LOBE[ring] / 0.1 * (1 + wave) / 2 if ring in (2, 3, 4) else 0.0

        revolve("tree_body" + (f".{index:03d}" if index else ""), profile, (x, y, 0), "pine", lobes * 3, wobble=wobble, squeeze=TREE["squeeze"], phase=TREE["phase"])
    revolve("tree_body.004", [(0.16, 0.03), (0.11, 0.09), (0.1, 0.5), (0.0, 0.5)], (x, y, 0), "wood_dark", 10)
    puffy_star("tree_star", (x, y - 0.02, STAR["z"]), STAR["outer"], STAR["inner"], STAR["depth"], "neon_gold")
    build_baubles()
    build_lights()
    build_skirt()


# (tier, angle from the front in degrees, share of the height, colour)
BAUBLES = (
    (0, -60, 0.3, "rose"), (0, -22, 0.24, "gold"), (0, 14, 0.32, "blue"), (0, 48, 0.27, "lilac"),
    (1, -50, 0.28, "blue"), (1, -8, 0.33, "peach"), (1, 38, 0.27, "rose"),
    (2, -36, 0.3, "gold"), (2, 20, 0.28, "lilac"), (2, 62, 0.34, "peach"),
    (3, -24, 0.3, "rose"), (3, 32, 0.32, "blue"),
)
BAUBLE = 0.085


def build_baubles():
    by_colour = {}
    GUIDES["baubles"] = []
    for tier, degrees, share, colour in BAUBLES:
        radius = BAUBLE * (1 - 0.1 * tier)
        centre = tier_point(tier, share, TREE["phase"] + math.radians(degrees), out=radius * 0.55)
        by_colour.setdefault(colour, []).append((centre, (2 * radius,) * 3, (0, 0, 0), 8))
        GUIDES["baubles"].append({"centre": tuple(centre), "radius": radius, "colour": colour})
    for colour in sorted(by_colour):
        blobs(f"winter_baubles_{colour}", by_colour[colour], colour)


# (tier, angles from the front in degrees): the lights hang from the hem between two lobes.
LIGHTS = ((0, (-100, -60, -20, 20, 60, 100)), (1, (-68, -22, 22, 68)), (2, (-77, -26, 26, 77)), (3, (-30, 30)))


def build_lights():
    """Bulbs like the fairy lights on the wall, smaller, hanging from the hem of each tier."""
    count = 0
    x, y = TREE["at"]
    for tier, angles in LIGHTS:
        bottom, radius, _, lobes = TIERS[tier]
        for degrees in angles:
            # Snap to the nearest gap between two lobes, where the hem rises.
            angle = TREE["phase"] + math.radians(degrees)
            gap = math.tau / lobes
            angle = TREE["phase"] + (round((angle - TREE["phase"]) / gap - 0.5) + 0.5) * gap
            reach = radius * (1 - LOBE[2]) * 0.97
            at = (x + reach * math.cos(angle), y + reach * math.sin(angle) * TREE["squeeze"], bottom + 0.05)
            out = Vector((math.cos(angle), math.sin(angle), 0))
            tilt = out.cross(Vector((0, 0, 1)))
            bulb = lathe("tree_bulb", [(0, -0.14), (0.035, -0.12), (0.055, -0.056), (0.035, 0), (0, 0)], at, NEONS[count % len(NEONS)], segments=6)
            bulb.rotation_mode = "QUATERNION"
            bulb.rotation_quaternion = Matrix.Rotation(0.5, 3, tilt).to_quaternion()
            count += 1


def build_skirt():
    """A felt skirt around the foot of the tree with a scalloped, ruffled hem."""
    x, y = TREE["at"]
    radius = 0.7

    def wobble(ring, angle):
        share = (1.0, 1.0, 0.55, 0.2, 0)[ring]
        return 1 + 0.05 * share * math.cos(12 * angle), 0.01 * share * math.cos(6 * angle + 0.7)

    # From the rim inward, so its faces look up.
    profile = [(radius, 0.016), (0.93 * radius, 0.024), (0.7 * radius, 0.03), (0.35 * radius, 0.034), (0, 0.036)]
    revolve("tree_skirt", profile, (x - 0.06, y - 0.1, 0), "berry", 36, wobble=wobble, squeeze=0.88)
    GUIDES["skirt"] = {"at": (x - 0.06, y - 0.1), "radius": radius, "squeeze": 0.88}


# ---------------------------------------------------------------------------------------------------
# Gifts, under and beside the tree

# name: (where on the floor, size of the box, height of the lid, turn, paper, ribbon)
GIFTS = (
    ((4.12, 4.9), (0.32, 0.3, 0.34), 0.07, 0.22, "rose", "gold"),
    ((5.06, 4.58), (0.48, 0.32, 0.17), 0.05, -0.12, "blue", "white"),
    ((5.5, 4.88), (0.25, 0.25, 0.2), 0.05, 0.5, "gold", "berry"),
    ((4.16, 5.52), (0.22, 0.22, 0.42), 0.06, -0.3, "green", "berry"),
)


def build_gifts():
    GUIDES["gifts"] = []
    for index, ((x, y), (w, d, h), lid, turn, paper, ribbon) in enumerate(GIFTS):
        root = group(f"winter_gift_{index}", (x, y, 0), turn)
        soft(f"gift_{index}", (w, d, h), (0, 0, h / 2), paper, shape=(0.12, 0.12), cuts=2, parent=root)
        soft(f"gift_{index}.001", (w + 0.035, d + 0.035, lid), (0, 0, h + lid / 2 - 0.012), paper, shape=(0.14, 0.14), cuts=2, parent=root)
        top = frame_matrix((x, y, 0), turn) @ Vector((0, 0, h + lid - 0.012))
        size = 0.1 + 0.12 * min(w, d)
        blobs(f"gift_{index}.002", bow(top + Vector((0, 0, size * 0.42)), size, turn, lean=0.15), ribbon)
        GUIDES.setdefault("bows", []).append({"part": f"gift_{index}.002", "at": tuple(top + Vector((0, 0, size * 0.42))), "size": size, "turn": turn, "lean": 0.15})
        GUIDES["gifts"].append({"name": f"gift_{index}", "at": (x, y), "size": (w, d, h), "lid": lid, "turn": turn, "paper": paper, "ribbon": ribbon})


# ---------------------------------------------------------------------------------------------------
# The pine garland over the TV (the TV wall stands at y 6, see media.py)

GARLAND = {"y": (5.8, 5.69), "top": 4.33, "radius": 0.078, "bows": (-2.2, 0.0, 2.2), "sag": 0.11}


def garland_point(x):
    """The rope rests on the top of the TV at the bows and sags in front of its upper rim between."""
    xs = GARLAND["bows"]
    if x <= xs[0] or x >= xs[-1]:
        reach = min(abs(x - xs[0]), abs(x - xs[-1]))
        return Vector((x, GARLAND["y"][0] - reach * 0.4, GARLAND["top"] + GARLAND["radius"] + 0.005 - reach * 0.9))
    left = max(b for b in xs if b <= x)
    right = min(b for b in xs if b > x)
    dip = math.sin(math.pi * (x - left) / (right - left))
    y = GARLAND["y"][0] + (GARLAND["y"][1] - GARLAND["y"][0]) * dip
    return Vector((x, y, GARLAND["top"] + GARLAND["radius"] + 0.005 - GARLAND["sag"] * dip))


def build_garland():
    xs = [-2.36 + 4.72 * i / 36 for i in range(37)]
    points = [garland_point(x) for x in xs]

    def needles(along, around):
        return 1 + 0.2 * math.cos(3 * around + along * 1.3)

    tube("pine_garland", points, [GARLAND["radius"]] * len(points), "pine", sides=6, shape=needles)
    pieces = []
    for x in GARLAND["bows"]:
        at = garland_point(x) + Vector((0, -GARLAND["radius"] - 0.035, 0.01))
        pieces += bow(at, 0.13)
        GUIDES.setdefault("bows", []).append({"part": "winter_garland_bows", "at": tuple(at), "size": 0.13, "turn": 0.0, "lean": 0.0})
    blobs("winter_garland_bows", pieces, "berry")
    GUIDES["garland"] = {"points": [tuple(p) for p in points], "radius": GARLAND["radius"]}


# ---------------------------------------------------------------------------------------------------
# Stockings on the front edge of the sideboard (its top is 1.0 to 1.12 high, its front edge at y 4.78)

# x, colour, toe to the right (1) or left (-1)
STOCKINGS = ((-2.3, "rose", 1), (-0.3, "green", -1), (2.3, "gold", -1))
LEG = (
    ((0, 0.0), 0.095), ((0, -0.12), 0.098), ((0, -0.24), 0.1), ((0.005, -0.33), 0.102), ((0.03, -0.41), 0.104),
    ((0.08, -0.46), 0.1), ((0.14, -0.475), 0.092), ((0.19, -0.465), 0.078), ((0.225, -0.44), 0.05),
)


def build_stockings():
    GUIDES["stockings"] = []
    for index, (x, colour, toe) in enumerate(STOCKINGS):
        top = Vector((x, 4.665, 0.985))
        points = [top + Vector((toe * px, 0, pz - 0.1)) for (px, pz), _ in LEG]
        tube(f"stocking_{index}", points, [r for _, r in LEG], colour, sides=8, flat=0.62)
        soft(f"stocking_{index}.001", (0.26, 0.17, 0.15), top + Vector((0, 0, -0.07)), "white", shape=(0.55, 0.7), puff=(0.05, 0.1, 0.05), cuts=2)
        GUIDES["stockings"].append({"name": f"stocking_{index}", "top": tuple(top), "toe": toe, "colour": colour, "leg": [tuple(p) for p in points]})


# ---------------------------------------------------------------------------------------------------
# The wreath on the back wall, left of the TV, under the fairy lights

WREATH = {"at": (-3.35, 5.9, 3.55), "radius": 0.31, "tube": 0.105}


def build_wreath():
    cx, cy, cz = WREATH["at"]
    count = 24
    points = [(cx + WREATH["radius"] * math.cos(math.tau * i / count), cy, cz + WREATH["radius"] * math.sin(math.tau * i / count)) for i in range(count)]
    bm = bmesh.new()
    sides = 6
    rings = []
    for i, point in enumerate(points):
        a = math.tau * i / count
        out = Vector((math.cos(a), 0, math.sin(a)))
        ring = []
        for k in range(sides):
            b = math.tau * k / sides
            r = WREATH["tube"] * (1 + 0.14 * math.cos(3 * b + 2.9 * i))
            ring.append(bm.verts.new(Vector(point) + out * r * math.cos(b) + Vector((0, -0.65 * r * math.sin(b), 0))))
        rings.append(ring)
    for i in range(count):
        low, high = rings[i], rings[(i + 1) % count]
        for k in range(sides):
            bm.faces.new((low[k], low[(k + 1) % sides], high[(k + 1) % sides], high[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add("wreath", bm, "pine")
    bottom = Vector((cx, cy - WREATH["tube"] * 0.65 - 0.03, cz - WREATH["radius"] - 0.02))
    blobs("wreath.001", bow(bottom, 0.2), "berry")
    GUIDES.setdefault("bows", []).append({"part": "wreath.001", "at": tuple(bottom), "size": 0.2, "turn": 0.0, "lean": 0.0})
    GUIDES["wreath"] = {"at": WREATH["at"], "radius": WREATH["radius"], "tube": WREATH["tube"]}


# ---------------------------------------------------------------------------------------------------
# The Santa hat on the plush jelly (lounge.py: `lounge_plush` on the couch)

HAT = {"at": (0.0, 0.0, 0.915), "tilt": (-0.14, 0.2, 0.0), "brim": 0.215, "fur": 0.058}


def build_plush_hat():
    couch = frame_matrix((*lounge.COUCH["at"], 0), lounge.COUCH["turn"])
    seat = lounge.COUCH["base"] + lounge.COUCH["seat"]
    plush = frame_matrix((-1.0, -0.45, seat - 0.02), 0.15, couch)
    hat = plush @ Matrix.LocRotScale(Vector(HAT["at"]), Euler(HAT["tilt"]).to_quaternion(), None)
    root = group("winter_plush_hat", (0, 0, 0))
    root.matrix_world = hat
    length = 0.52

    def flop(point):
        t = max(0.0, point.z / length)
        point.x += 0.3 * t ** 2
        point.z -= 0.13 * t ** 3
        return point

    cone = [(0.2, 0.0), (0.198, 0.06), (0.17, 0.16), (0.13, 0.27), (0.088, 0.37), (0.048, 0.45), (0.0, length)]
    revolve("plush_santa", cone, (0, 0, 0), "berry", 14, warp=flop, parent=root)
    brim = torus("plush_santa.001", HAT["brim"], HAT["fur"], (0, 0, 0.0), "white", major=16, minor=5, parent=root)
    brim.scale = (1.1, 1.0, 1.0)
    tip = flop(Vector((0, 0, length)))
    ball("plush_santa.002", (0.15, 0.15, 0.15), tip + Vector((0.035, 0, -0.03)), "white", segments=10, parent=root)
    GUIDES["hat"] = {"matrix": [list(row) for row in hat], "length": length, "brim": HAT["brim"], "fur": HAT["fur"]}


# ---------------------------------------------------------------------------------------------------
# A mug of cocoa on the side table (corner.py: `sidetable` at (5.2, -5.2), top 0.845 high)

COCOA = {"at": (5.58, -4.98, 0.8455), "turn": 0.5}


def build_cocoa():
    x, y, z = COCOA["at"]
    root = group("winter_cocoa", (x, y, z), COCOA["turn"])
    mug = [(0.0, 0.0), (0.074, 0.0), (0.087, 0.012), (0.093, 0.05), (0.095, 0.16), (0.092, 0.186), (0.085, 0.192),
           (0.08, 0.178), (0.078, 0.156), (0.0, 0.154)]
    revolve("cocoa", mug, (0, 0, 0), "white", 14, parent=root)
    torus("cocoa.001", 0.048, 0.016, (0.108, 0, 0.098), "white", rot=(math.pi / 2, 0, 0), major=10, minor=5, parent=root)
    pieces = [((0.022, 0.026, 0.168), (0.052, 0.05, 0.04), (0.2, 0.1, 0.4), 6),
              ((-0.03, 0.006, 0.17), (0.05, 0.05, 0.042), (-0.15, 0.2, 1.1), 6),
              ((0.004, -0.034, 0.166), (0.048, 0.05, 0.038), (0.1, -0.2, 2.0), 6)]
    blobs("cocoa.002", pieces, "white", parent=root)
    GUIDES["cocoa"] = {"at": COCOA["at"], "turn": COCOA["turn"]}


PARTS = (build_tree, build_gifts, build_garland, build_stockings, build_wreath, build_plush_hat, build_cocoa)
