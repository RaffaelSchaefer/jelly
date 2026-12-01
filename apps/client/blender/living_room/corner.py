"""What is left of the LAN (crate, backpack, pizza, cans), the side table and the plant.

Every mesh the atlas paints has a name of its own, so the paint script finds it again after any other
area adds parts. `FRAMES` keeps the groups the print and seams are laid out in, `GUIDES` the lines
drawn on curved surfaces (the veins of the leaves), both in the frame of their group.
"""
import math

import bmesh
from mathutils import Euler, Matrix, Vector

from .kit import *  # noqa: F403

# name: group (an empty, it keeps its placement), for the paint script.
FRAMES = {}
# (name, mesh, group, points in the group's frame): lines the paint script draws.
GUIDES = []


def frame(name, loc, turn=0.0, parent=None, rot=None):
    root = group(name, loc, turn, parent)
    if rot:
        root.rotation_euler = rot
    FRAMES[name] = root
    return root


def merged(name, pieces, mat, loc=(0, 0, 0), parent=None, **more):
    """Small primitives as one mesh: (kind, size, matrix) with kind box, disc (radius, height) or chip
    (a triangle, its side and thickness)."""
    bm = bmesh.new()
    for kind, size, matrix in pieces:
        if kind == "box":
            bmesh.ops.create_cube(bm, size=1, matrix=matrix @ Matrix.Diagonal((*size, 1)))
        elif kind == "disc":
            # A low cap without its underside: it lies on something, and one face less is one island less.
            made = bmesh.ops.create_cone(bm, cap_ends=True, segments=9, radius1=size[0], radius2=size[0] * 0.75, depth=size[1], matrix=matrix)
            low = min(v.co.z for v in made["verts"])
            bmesh.ops.delete(bm, geom=[f for f in {f for v in made["verts"] for f in v.link_faces} if all(abs(v.co.z - low) < 1e-6 for v in f.verts)], context="FACES_ONLY")
        else:
            side, thick = size
            corners = [(side * 0.58 * math.cos(a), side * 0.58 * math.sin(a)) for a in (math.pi / 2 + i * math.tau / 3 for i in range(3))]
            low = [bm.verts.new(matrix @ Vector((x, y, -thick / 2))) for x, y in corners]
            high = [bm.verts.new(matrix @ Vector((x, y, thick / 2 + 0.012 * (i == 0)))) for i, (x, y) in enumerate(corners)]
            # Two faces back to back, no sides: a chip is thin, and its sides would be islands of their own.
            bm.faces.new(list(reversed(low)))
            bm.faces.new(high)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(name, bm, mat, loc, parent=parent, **more)


def placed(loc, rot=(0, 0, 0)):
    return Matrix.LocRotScale(Vector(loc), Euler(rot).to_quaternion(), None)


def tub(name, size, wall, loc, mat, taper=1.0, bevel=0.0, parent=None):
    """A box open at the top: walls `wall` thick, the floor too; `taper` narrows the bottom."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((*size, 1)))
    for vert in bm.verts:
        if vert.co.z < 0:
            vert.co.x *= taper
            vert.co.y *= taper
    top = next(face for face in bm.faces if face.normal.z > 0.5)
    bmesh.ops.inset_region(bm, faces=[top], thickness=wall, depth=0)
    region = bmesh.ops.extrude_face_region(bm, geom=[top])
    inner = [elem for elem in region["geom"] if isinstance(elem, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=inner, vec=(0, 0, -(size[2] - wall)))
    bmesh.ops.delete(bm, geom=[top], context="FACES")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(name, bm, mat, loc, bevel=bevel, parent=parent)


def drink(name, loc, mat, rot=(0, 0, 0), parent=None):
    """An energy drink like `can` in the kit, under names of its own."""
    root = group(name, loc, parent=parent)
    root.rotation_euler = rot
    lathe(name + "_body", [(0, 0), (0.07, 0), (0.095, 0.03), (0.095, 0.26), (0.075, 0.3), (0, 0.3)], (0, 0, 0), mat, segments=14, parent=root)
    lathe(name + "_lid", [(0.074, 0.295), (0.074, 0.31), (0, 0.31)], (0, 0, 0), "chrome", segments=14, parent=root)
    return root


# ---------------------------------------------------------------------------------------------------
# The LAN crate and the backpack


def build_crate():
    """The LAN crate in the front left corner: an open plastic tub full of coiled cables, one spilling
    over the front to its plug on the floor, the switch lying on top."""
    root = frame("lanbox", (-7.1, -2.65, 0), 0.08)
    tub("lanbox_tub", (1.35, 1.75, 0.88), 0.07, (0, 0, 0.44), "peach", taper=0.93, bevel=0.05, parent=root)
    box("lanbox_fill", (1.12, 1.5, 0.04), (0, 0, 0.5), "ink", bevel=0.0, parent=root)
    for sign in (-1, 1):
        soft("lanbox_grip", (0.05, 0.46, 0.13), (sign * 0.665, 0, 0.7), "ink", shape=(0.4, 0.4), cuts=2, parent=root)
    text("crate_label", "LAN", 0.36, (0, -0.86, 0.3), "trim", rot=(math.pi / 2 - 0.04, 0, 0), parent=root)
    torus("lanbox_coil_mint", 0.27, 0.058, (-0.26, -0.3, 0.58), "neon_mint", rot=(0.1, -0.12, 0.4), major=18, minor=6, parent=root)
    torus("lanbox_coil_lilac", 0.25, 0.05, (0.24, -0.24, 0.6), "neon_lilac", rot=(-0.16, 0.12, 0), major=18, minor=6, parent=root)
    torus("lanbox_coil_peach", 0.21, 0.055, (0.02, 0.12, 0.6), "neon_peach", rot=(0.22, 0.2, 0), major=14, minor=6, parent=root)
    # The lilac coil runs out over the right rim (past the grip) and down to its plug, clear of the beanbag.
    spill = [(0.24, -0.4, 0.62), (0.45, -0.38, 0.78), (0.66, -0.36, 0.93), (0.74, -0.35, 0.8), (0.76, -0.34, 0.45),
             (0.77, -0.3, 0.12), (0.85, -0.18, 0.045), (1.0, 0.05, 0.045), (1.1, 0.22, 0.045)]
    sweep("lanbox_cable", spill, 0.04, "neon_lilac", sides=6, parent=root)
    plug = frame("lanbox_plug", (1.17, 0.33, 0.06), 1.0, root)
    box("lanbox_plug_body", (0.2, 0.12, 0.1), (0, 0, 0), "ink", bevel=0.025, parent=plug)
    box("lanbox_plug_tip", (0.08, 0.08, 0.07), (0.13, 0, 0), "chrome", bevel=0.0, parent=plug)
    # The switch stands at the back, leaning on the wall, its ports and lights toward the room.
    switch = frame("lanbox_switch", (0.0, 0.5, 0.56), rot=(1.0, 0, 0), parent=root)
    soft("lanbox_switch_body", (0.86, 0.46, 0.11), (0, 0, 0), "ink", shape=(0.22, 0.18), cuts=3, parent=switch)
    merged("lanbox_switch_leds", [("box", (0.035, 0.035, 0.03), placed((-0.3 + i * 0.12, -0.17, 0.055))) for i in range(6)], "neon_mint", parent=switch)
    return root


def build_backpack():
    """A school-style backpack leaning on the wall: rounded top, front pocket, padded straps."""
    pack = frame("pack", (-7.05, -4.35, 0), 0.5)

    def taper(p, half):
        p.x *= 1 - 0.13 * max(0.0, p.z) ** 2
        p.y *= 1 - 0.18 * max(0.0, p.z) ** 2
        return p

    soft("pack_body", (0.95, 0.62, 1.12), (0, 0, 0.58), "green", shape=(0.55, 0.55), puff=(0, 0.14, 0.04), warp=taper, parent=pack)
    soft("pack_pocket", (0.66, 0.24, 0.48), (0, -0.33, 0.36), "gold", shape=(0.45, 0.5), puff=(0, 0.3, 0), cuts=4, parent=pack)
    soft("pack_base", (0.9, 0.56, 0.1), (0, 0.02, 0.06), "ink", shape=(0.5, 0.5), cuts=3, parent=pack)
    sweep("pack_handle", [(-0.13, 0.08, 1.1), (-0.09, 0.08, 1.24), (0.09, 0.08, 1.24), (0.13, 0.08, 1.1)], 0.035, "ink", sides=6, parent=pack)
    for sign in (-1, 1):
        strap = [(sign * 0.2, 0.2, 1.0), (sign * 0.24, 0.34, 0.96), (sign * 0.28, 0.39, 0.72), (sign * 0.3, 0.37, 0.4), (sign * 0.3, 0.3, 0.12)]
        sweep(f"pack_strap_{'lr'[sign > 0]}", strap, 0.05, "ink", sides=6, parent=pack)
    # One zip pull hangs off the pocket's top corner.
    merged("pack_pull", [("box", (0.035, 0.022, 0.12), placed((0.3, -0.42, 0.56), (0.3, 0.5, 0)))], "ink", parent=pack)


def build_leftovers():
    """What is left of the LAN: the crate, a backpack, pizza and cans."""
    FRAMES.clear()
    GUIDES.clear()
    build_crate()
    build_backpack()
    pizza_boxes()
    drink("corner_can_rose", (-1.3, -5.55, 0.095), "neon_rose", rot=(math.pi / 2, 0, 0.9))
    drink("corner_can_mint", (0.5, -5.45, 0.095), "neon_mint", rot=(math.pi / 2, 0, -0.5))
    side_table()


# ---------------------------------------------------------------------------------------------------
# Pizza

BOX = {"side": 1.1, "high": 0.13, "wall": 0.03, "lid": 0.025}


def pizza_box(name, loc, turn, opened, parent=None):
    """A folded cardboard pizza box: a tray with walls `wall` thick and a lid hinged at the back. An
    open lid shows its front tuck flap and the two side flaps; `opened` is its angle."""
    side, high, wall, lid = BOX["side"], BOX["high"], BOX["wall"], BOX["lid"]
    root = frame(name, loc, turn, parent)
    tub(name + "_tray", (side, side, high), wall, (0, 0, high / 2), "card", parent=root)
    hinge = frame(name + "_lid", (0, side / 2, high), parent=root, rot=(-opened, 0, 0))
    box(name + "_top", (side, side, lid), (0, -side / 2, lid / 2), "card", bevel=0.0, parent=hinge)
    if opened:
        flap = high - 0.03
        box(name + "_tuck", (side - 2 * wall - 0.03, 0.02, flap), (0, -side + wall + 0.012, -flap / 2), "card", bevel=0.0, parent=hinge)
        for sign in (-1, 1):
            outline = [(-side + 0.1, 0), (-0.06, 0), (-0.16, -flap * 0.85), (-side + 0.2, -flap * 0.85)]
            prism(f"{name}_ear_{'lr'[sign > 0]}", outline, 0.02, (sign * (side / 2 - wall - 0.014), 0, 0), "card", parent=hinge)
    return root


def pizza(root, floor):
    """The last pizza, one slice gone (toward the front): cheese, a toasted rim and pepperoni."""
    gone = (-1.98, -0.98)
    arc = [gone[1] + (math.tau - (gone[1] - gone[0])) * i / 26 for i in range(27)]
    cheese = [(0, 0)] + [(0.45 * math.cos(a), 0.45 * math.sin(a)) for a in arc]
    slab("pizza_cheese", cheese, 0.035, (0, 0, floor), "gold", bevel=0.012, parent=root)
    sweep("pizza_rim", [(0.43 * math.cos(a), 0.43 * math.sin(a), floor + 0.045) for a in arc], 0.052, "crust", sides=6, parent=root)
    spots = ((1.75, 0.29), (2.55, 0.15), (3.3, 0.31), (4.1, 0.25), (0.2, 0.3), (1.0, 0.2), (5.45, 0.27), (2.95, 0.05))
    pieces = [("disc", (0.058, 0.016), placed((r * math.cos(a), r * math.sin(a), floor + 0.04))) for a, r in spots]
    merged("pizza_pepperoni", pieces, "rose", parent=root)


def pizza_boxes():
    """Two closed boxes stacked askew, their printed lids up, and the open one beside them on the
    floor, clear of the couch."""
    stack = frame("pizzastack", (1.5, -5.1, 0), 0.32)
    pizza_box("pizzabox_low", (0, 0, 0), -0.12, 0, stack)
    pizza_box("pizzabox_top", (0.04, -0.03, BOX["high"] + BOX["lid"]), 0.1, 0, stack)
    pizza_box("pizzabox_open", (2.88, -5.05, 0), -0.1, 1.86)
    pizza(FRAMES["pizzabox_open"], BOX["wall"])


# ---------------------------------------------------------------------------------------------------
# Side table


def side_table():
    """A little round table by the couch with a bowl of nachos and a can."""
    root = frame("sidetable", (5.2, -5.2, 0))
    top = [(0, 0.72), (0.58, 0.72), (0.635, 0.745), (0.655, 0.785), (0.64, 0.83), (0.6, 0.845), (0, 0.845)]
    lathe("sidetable_top", top, (0, 0, 0), "crust", segments=28, parent=root)
    lathe("sidetable_leg", [(0, 0), (0.32, 0), (0.33, 0.03), (0.3, 0.06), (0.1, 0.12), (0.065, 0.3), (0.06, 0.72), (0, 0.72)], (0, 0, 0), "wood_dark", segments=16, parent=root)
    bowl = [(0, 0), (0.15, 0), (0.17, 0.02), (0.29, 0.13), (0.345, 0.2), (0.34, 0.225), (0.31, 0.215), (0.26, 0.15), (0.14, 0.065), (0, 0.06)]
    lathe("sidetable_bowl", bowl, (-0.1, 0.08, 0.845), "lilac", segments=20, parent=root)
    chips = []
    for index in range(11):
        angle = index * 2.4
        reach = 0.04 + 0.17 * ((index * 5) % 7) / 6
        lift = 0.13 + 0.06 * (1 - reach / 0.21) + 0.02 * (index % 2)
        at = (-0.1 + reach * math.cos(angle), 0.08 + reach * math.sin(angle), 0.845 + lift)
        chips.append(("chip", (0.17, 0.012), placed(at, (0.5 * math.sin(index * 1.3), 0.45 * math.cos(index * 1.7), index * 1.1))))
    merged("sidetable_nachos", chips, "gold", parent=root)
    drink("corner_can_table", (0.3, -0.25, 0.845), "neon_mint", parent=root)


# ---------------------------------------------------------------------------------------------------
# The plant: a monstera

# Down the midrib (0 at the stem, 1 at the tip): position, width share, whether a cut follows.
ROWS = ((0.0, 1.0, 0), (0.1, 1.0, 0), (0.2, 1.03, 0), (0.28, 0.9, 1), (0.325, 0.9, 0), (0.4, 1.04, 0),
        (0.475, 0.9, 1), (0.52, 0.9, 0), (0.59, 1.02, 0), (0.655, 0.88, 1), (0.7, 0.88, 0), (0.8, 1.0, 0),
        (0.9, 0.9, 0), (1.0, 0.25, 0))
# Across, from the midrib to the edge; the cuts run in from the edge to the second.
COLUMNS = (0.0, 0.45, 0.75, 1.0)

# Leaves around the pot: turn (0 toward the right wall), how far the stem reaches out, its height,
# leaf length and half width, how steep the leaf starts, how far its tip droops.
LEAVES = (
    (2.25, 0.34, 1.72, 0.95, 0.46, 0.18, 0.42),
    (2.95, 0.4, 1.3, 0.9, 0.44, 0.06, 0.46),
    (3.72, 0.34, 1.02, 0.8, 0.39, 0.14, 0.5),
    (1.5, 0.28, 1.5, 0.88, 0.43, 0.22, 0.42),
    (4.62, 0.2, 1.1, 0.62, 0.31, 0.45, 0.5),
    (0.4, 0.12, 1.98, 0.7, 0.34, 0.8, 0.55),
    (5.55, 0.2, 1.38, 0.62, 0.31, 0.55, 0.5),
)
POT = {"at": (7.0, -4.95), "soil": 0.7}


def leaf_point(s, t, size, droop, share=1.0):
    """A point of a leaf in its own frame: midrib along +y from the stem, the halves folded up a little,
    the base drawn back into a heart, the tip drooping."""
    length, half = size
    width = half * share * math.sin(math.pi * (0.16 + 0.82 * t)) ** 0.55 * (1 - 0.15 * t)
    x = s * width
    y = length * (t + abs(s) * (0.1 * t - 0.2 * (1 - t) ** 3))
    z = 0.22 * abs(x) - droop * length * (y / length) ** 2 + 0.025 * abs(s) * math.sin(9 * t)
    return Vector((x, y, z))


def monstera_leaf(name, size, droop, parent):
    """A split monstera leaf: a sheet down the midrib with cuts running in from the edge."""
    bm = bmesh.new()
    sides = [-c for c in reversed(COLUMNS[1:])] + list(COLUMNS)
    grid = [[bm.verts.new(leaf_point(s, t, size, droop, share)) for s in sides] for t, share, _ in ROWS]
    cut = COLUMNS[1]
    for (t, share, gap), low, high in zip(ROWS, grid, grid[1:]):
        for i in range(len(sides) - 1):
            if gap and min(abs(sides[i]), abs(sides[i + 1])) >= cut - 1e-6:
                continue
            bm.faces.new((low[i], low[i + 1], high[i + 1], high[i]))
    bm.normal_update()
    if sum(face.normal.z for face in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    mesh = add(name, bm, "leaf", parent=parent, solid=0.022)
    # Without the rim the two faces stay two islands; the slits would cut the rim into dozens.
    mesh.modifiers["Solidify"].use_rim = False
    # Midrib and one vein through every lobe, a little above the upper face.
    lift = Vector((0, 0, 0.03))
    GUIDES.append((name + "_midrib", mesh, parent, [leaf_point(0, t, size, droop) + lift for t in (0.02, 0.2, 0.4, 0.6, 0.8, 0.95)]))
    lobes = [(a[0] + b[0]) / 2 for a, b in zip(ROWS, ROWS[1:]) if not a[2] and not b[2] and a[0] > 0.05 and b[0] < 0.95]
    for index, t in enumerate(lobes):
        for sign in (-1, 1):
            GUIDES.append((f"{name}_vein_{index}{'lr'[sign > 0]}", mesh, parent, [leaf_point(sign * s, t, size, droop) + lift for s in (0.06, 0.4, 0.7, 0.9)]))
    return mesh


def build_plant():
    """A big monstera in the front right corner: split leaves on arching stems from a glazed pot on a
    saucer, the crown kept inside the walls and off the middle."""
    root = frame("monstera", (*POT["at"], 0))
    soil = POT["soil"]
    lathe("monstera_saucer", [(0, 0), (0.5, 0), (0.6, 0.015), (0.63, 0.065), (0.59, 0.075), (0.52, 0.045), (0, 0.045)], (0, 0, 0), "white", segments=24, parent=root)
    pot = [(0, 0.045), (0.36, 0.045), (0.4, 0.08), (0.45, 0.28), (0.49, 0.52), (0.5, 0.6), (0.535, 0.625), (0.565, 0.665),
           (0.565, 0.725), (0.54, 0.755), (0.49, 0.755), (0.47, 0.7), (0, 0.69)]
    lathe("monstera_pot", pot, (0, 0, 0), "white", segments=22, parent=root)
    lathe("monstera_soil", [(0, soil - 0.03), (0.475, soil - 0.03), (0.47, soil), (0.3, soil + 0.03), (0, soil + 0.04)], (0, 0, 0), "wood_dark", segments=18, parent=root)
    for index, (turn, reach, height, length, half, steep, droop) in enumerate(LEAVES):
        out = Vector((math.cos(turn), math.sin(turn), 0))
        start = out * 0.07 + Vector((0, 0, soil))
        tip = out * reach + Vector((0, 0, soil + height))
        bend = out * 0.03 + Vector((0, 0, soil + height * 0.92))
        stem = [start * (1 - u) ** 2 + bend * 2 * u * (1 - u) + tip * u * u for u in (0, 0.25, 0.5, 0.75, 1)]
        sweep(f"monstera_stem_{index}", stem, 0.028, "green", sides=5, parent=root)
        holder = frame(f"monstera_frame_{index}", tip, parent=root, rot=(steep, 0.12 * math.sin(index * 2.1), turn - math.pi / 2))
        monstera_leaf(f"monstera_leaf_{index}", (length, half), droop, holder)
