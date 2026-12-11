"""The TV wall, the shelves, the floor lamp and the arcade cabinet."""
import math

import bmesh
from mathutils import Matrix, Vector

from .kit import *  # noqa: F403


TV = {"width": 4.56, "height": 2.66, "screen": (4.32, 2.43), "z": 3.0, "led": (4.86, 2.96, 0.32)}


def open_box(name, size, loc, mat, drop=((0, 1, 0), (0, 0, -1)), bevel=0.06, **more):
    """A box without the faces that look along `drop` (against the wall, on the floor): they would
    only take room in the atlas."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((*size, 1)))
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[face for face in bm.faces if any(face.normal.dot(Vector(d)) > 0.9 for d in drop)], context="FACES_ONLY")
    return add(name, bm, mat, loc, bevel=min(bevel, min(size) * 0.45), **more)


def open_prism(name, outline, thick, loc, mat, skip=(), **more):
    """The walls of a flat shape in the y-z plane, `thick` along x, without its two caps and without
    the outline segments `skip` (segment i runs from point i to point i + 1)."""
    bm = bmesh.new()
    left = [bm.verts.new((-thick / 2, y, z)) for y, z in outline]
    right = [bm.verts.new((thick / 2, y, z)) for y, z in outline]
    count = len(outline)
    for i in range(count):
        if i not in skip:
            j = (i + 1) % count
            bm.faces.new((left[i], left[j], right[j], right[i]))
    bm.normal_update()
    middle = sum((Vector((0, y, z)) for y, z in outline), Vector()) / count
    for face in bm.faces:
        if face.normal.dot(face.calc_center_median() - middle) < 0:
            face.normal_flip()
    return add(name, bm, mat, loc, **more)


def build_tv_wall():
    back = ROOM["depth"] / 2
    root = group("tv_wall", (0, back, 0))
    build_sideboard(root)
    build_tv(root)
    for sign in (-1, 1):
        speaker(sign * 3.55, root)
    console = group("console", (-1.55, -0.62, 1.12), 0.12, root)
    soft("console", (1.2, 0.72, 0.26), (0, 0, 0.13), "white", shape=(0.25, 0.2), cuts=4, parent=console)
    box("console_light", (0.9, 0.03, 0.05), (0, -0.37, 0.14), "neon_mint", bevel=0.02, parent=console)
    for index, mat in enumerate(("peach", "blue", "green", "rose")):
        size = (0.62, 0.86, 0.075)
        open_box(f"game_case_{index}", size, (1.55, -0.62, 1.16 + index * 0.08), mat, drop=((0, 0, -1),), bevel=0.03, rot=(0, 0, index * 0.22 - 0.35), parent=root)
    build_sign(root)


def build_sign(root):
    """The neon "GG" with its line on a dark board, so the glow has something to stand out from."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new(point) for point in rounded_rect(2.12, 1.56, 0.28, steps=3)])
    bmesh.ops.translate(bm, verts=bmesh.ops.extrude_face_region(bm, geom=[face])["geom"][:16], vec=(0, 0.06, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.delete(bm, geom=[face for face in bm.faces if face.normal.y > 0.9], context="FACES_ONLY")
    add("sign_board", bm, "ink", (5.5, -0.065, 3.64), bevel=0.025, parent=root)
    sign = text("neon_sign", "GG", 1.3, (5.5, -0.15, 3.35), "neon_lilac", parent=root)
    sign.data.resolution_u, sign.data.bevel_resolution = 5, 0
    sweep("neon_sign_line", [(4.75, -0.1, 3.08), (6.25, -0.1, 3.08)], 0.04, "neon_peach", parent=root)


def build_sideboard(root):
    """A long low sideboard with three candy doors on tapered feet."""
    box("sideboard", (6.0, 1.05, 0.8), (0, -0.6, 0.62), "wood", bevel=0.12, parent=root)
    box("sideboard_top", (6.2, 1.2, 0.12), (0, -0.62, 1.06), "wood", bevel=0.06, parent=root)
    for x in (-2.7, 2.7):
        for y in (-0.95, -0.25):
            lathe("sideboard_foot", [(0, 0), (0.05, 0), (0.08, 0.22), (0, 0.22)], (x, y, 0), "wood_dark", segments=10, parent=root)
    for index, mat in enumerate(("lilac", "peach", "blue")):
        x = (index - 1) * 1.92
        soft(f"sideboard_door_{index}", (1.8, 0.1, 0.62), (x, -1.13, 0.62), mat, shape=(0.25, 0.2), puff=(0, 0.25, 0), cuts=4, parent=root)
        ball("sideboard_knob", (0.13, 0.1, 0.13), (x + 0.68 * (1 if index < 2 else -1), -1.2, 0.62), "gold", segments=10, parent=root)


def build_tv(root):
    """The TV on the wall, its LED strip peeking out all around. Only its frame is a mesh: the screen
    covers the front and the wall the back."""
    z = TV["z"]
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((TV["width"], 0.14, TV["height"], 1)))
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[face for face in bm.faces if face.normal.y > 0.9], context="FACES_ONLY")
    front = next(face for face in bm.faces if face.normal.y < -0.9)
    bmesh.ops.inset_individual(bm, faces=[front], thickness=0.16)
    bmesh.ops.delete(bm, geom=[front], context="FACES_ONLY")
    add("tv", bm, "ink", (0, -0.17, z), bevel=0.06, parent=root)
    panel("tv_screen", *TV["screen"], (0, -0.245, z), "screen_tv", parent=root)
    width, height, radius = TV["led"]
    points = [(x, -0.09, z + pz) for x, _, pz in rounded_rect(width, height, radius)]
    sweep("tv_led", points, 0.055, "led", closed=True, parent=root)


def speaker(x, root):
    """A soft speaker tower with two glowing cones."""
    name = "speaker_left" if x < 0 else "speaker_right"
    soft(name, (0.82, 0.72, 1.8), (x, -0.5, 0.9), "ink", shape=(0.25, 0.3), puff=(0, 0.06, 0), cuts=4, parent=root)
    for z, radius in ((1.33, 0.19), (0.68, 0.28)):
        cone = [(radius * 1.05, -0.02), (radius * 1.05, 0.0), (radius * 0.7, 0.02), (radius * 0.25, -0.02), (radius * 0.2, 0.03), (0, 0.05)]
        lathe("speaker_cone", cone, (x, -0.86, z), "lilac", segments=20, rot=(math.pi / 2, 0, 0), parent=root)
        torus("speaker_ring", radius * 1.06, 0.045, (x, -0.865, z), "neon_lilac", rot=(math.pi / 2, 0, 0), major=20, minor=6, parent=root)


def bracket(name, x, z, root):
    """A wall bracket under a shelf board: a quarter cut out of its underside."""
    arc = [(-0.4 + 0.28 * math.sin(a), -0.38 + 0.28 * math.cos(a)) for a in (math.pi / 2 * i / 4 for i in range(5))]
    outline = [(0, -0.05), (-0.4, -0.05), *arc, (0, -0.38)]
    prism(name, outline, 0.07, (x, 0, z), "wood_dark", bevel=0.02, parent=root)


def build_shelves():
    back = ROOM["depth"] / 2
    root = group("shelves", (-5.6, back, 0))
    for z in (2.5, 3.7):
        box("shelf", (2.8, 0.55, 0.1), (0, -0.28, z), "wood", bevel=0.04, parent=root)
        for x in (-1.1, 1.1):
            bracket("shelf_bracket", x, z, root)
    build_books(root)
    build_trophy(root)
    plush((-0.8, -0.3, 3.75), 0.42, "peach", 0.2, root)
    plush((-0.15, -0.3, 3.75), 0.32, "green", -0.3, root)
    build_shelf_plant(root, (0.85, -0.3, 3.75))


BOOKS = ("blue", "peach", "lilac", "green", "rose", "gold", "white", "blue")


def build_books(root):
    """A row of books, their spines to the room, and one leaning against them."""
    x = -1.2
    for index, mat in enumerate(BOOKS):
        tall = 0.62 + 0.12 * ((index * 7) % 3)
        thick = 0.14 + 0.03 * ((index * 5) % 2)
        deep = 0.38 + 0.04 * ((index * 3) % 3)
        open_box(f"book_{index}", (thick, deep, tall), (x, -0.08 - deep / 2, 2.55 + tall / 2), mat, drop=((0, 0, -1),), bevel=0.025, parent=root)
        x += thick + 0.012
    open_box("book_leaning", (0.14, 0.4, 0.7), (x + 0.12, -0.28, 2.88), "rose", drop=((0, 0, -1),), bevel=0.025, rot=(0, 0.35, 0), parent=root)


THESIS = 0.17  # how thick the bound thesis lies under the trophy


def build_trophy(root):
    """A gold cup on a dark plinth that carries its plaque. It stands on a thick bound thesis, lying
    flat with its spine to the room: the small secret of the shelf."""
    open_box("book_thesis", (0.62, 0.44, THESIS), (0.85, -0.3, 2.55 + THESIS / 2), "ink", drop=((0, 0, -1),), bevel=0.025, parent=root)
    open_box("trophy_plinth", (0.36, 0.3, 0.12), (0.85, -0.3, 2.61 + THESIS), "wood_dark", drop=((0, 0, -1),), bevel=0.03, parent=root)
    cup = [(0, 0), (0.14, 0), (0.14, 0.04), (0.06, 0.09), (0.045, 0.22), (0.07, 0.25), (0.13, 0.29), (0.2, 0.42), (0.22, 0.52), (0.2, 0.53), (0, 0.38)]
    lathe("trophy", cup, (0.85, -0.3, 2.67 + THESIS), "gold", segments=18, parent=root)
    for sign in (-1, 1):
        torus("trophy_handle", 0.085, 0.025, (0.85 + sign * 0.22, -0.3, 3.06 + THESIS), "gold", rot=(math.pi / 2, 0, 0), major=12, minor=6, parent=root)


def leaf(name, base, direction, up, length, width, mat, droop=0.25, cup=0.3, parent=None):
    """A heart-shaped leaf from its stalk at `base` toward `direction`, its face toward `up`: two round
    lobes beside the stalk, a soft point at the tip. It cups along the midrib and droops to the tip."""
    # Rows from the lobes to the tip: (half width, where the middle sits, where the rim sits).
    rows = [(0.6, 0.1, -0.05), (0.98, 0.2, 0.12), (0.95, 0.42, 0.4), (0.72, 0.64, 0.64), (0.4, 0.84, 0.84)]
    half = width / 2

    def point(x, t):
        return Vector((x * half, t * length, cup * half * x * x - droop * length * t * t))

    bm = bmesh.new()
    grid = []
    for spread, mid, rim in rows:
        grid.append([bm.verts.new(point(spread * s, mid + (rim - mid) * abs(s))) for s in (-1, -0.5, 0, 0.5, 1)])
    tip = bm.verts.new(point(0, 1.0))
    for low, high in zip(grid, grid[1:]):
        for i in range(4):
            bm.faces.new((low[i], low[i + 1], high[i + 1], high[i]))
    for i in range(4):
        bm.faces.new((grid[-1][i], grid[-1][i + 1], tip))
    along = Vector(direction).normalized()
    normal = (Vector(up) - along * Vector(up).dot(along)).normalized()
    across = along.cross(normal)
    bmesh.ops.transform(bm, matrix=Matrix((across, along, normal)).transposed().to_4x4(), verts=bm.verts)
    bm.normal_update()
    if sum(face.normal.dot(normal) for face in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    return add(name, bm, mat, base, solid=0.014, parent=parent)


def smooth_path(points, rounds=2):
    """Rounds the corners of a polyline (Chaikin), keeping both ends."""
    points = [Vector(p) for p in points]
    for _ in range(rounds):
        cut = [points[0]]
        for a, b in zip(points, points[1:]):
            cut += [a.lerp(b, 0.25), a.lerp(b, 0.75)]
        points = cut[:1] + cut[2:-1] + [points[-1]]
    return points


def build_shelf_plant(root, at):
    """A small pothos in a pot with a rolled lip: a mound of heart leaves and two vines that run down
    the pot and over the edge of the shelf."""
    x, y, z = at
    pot = [(0, 0), (0.12, 0), (0.135, 0.015), (0.16, 0.19), (0.19, 0.2), (0.195, 0.235), (0.19, 0.27), (0.17, 0.275), (0.162, 0.25), (0, 0.25)]
    lathe("shelf_pot", pot, at, "rose", segments=16, parent=root)
    lathe("shelf_soil", [(0, 0.24), (0.163, 0.24), (0.15, 0.262), (0, 0.272)], at, "wood_dark", segments=12, parent=root)
    soil = Vector((x, y, z + 0.265))
    # (angle around the pot, height above the soil, how steeply it rises, length)
    # (angle around the pot, how far out and how high its stalk ends, how steeply it rises, length)
    mound = [(-1.5, 0.08, 0.05, 0.15, 0.25), (-0.5, 0.1, 0.06, 0.1, 0.26), (0.5, 0.09, 0.08, 0.2, 0.24), (1.6, 0.07, 0.1, 0.25, 0.24),
             (2.6, 0.1, 0.06, 0.1, 0.26), (3.6, 0.09, 0.05, 0.15, 0.25), (-1.0, 0.02, 0.16, 0.9, 0.22), (1.1, 0.03, 0.18, 1.1, 0.2),
             (2.9, 0.02, 0.15, 0.8, 0.21), (-1.75, 0.0, 0.12, 0.5, 0.21)]
    for index, (angle, out_by, lift, rise, length) in enumerate(mound):
        out = Vector((math.cos(angle), math.sin(angle), 0))
        base = soil + out * out_by + Vector((0, 0, lift))
        leaf(f"shelf_leaf_{index}", base, out + Vector((0, 0, rise)), Vector((0, 0, 1)), length, length * 0.95, "leaf", droop=0.4, parent=root)
    shelf_top, edge = z, y - 0.25
    vines = [
        [(x - 0.06, y - 0.08, z + 0.27), (x - 0.15, y - 0.15, z + 0.29), (x - 0.21, y - 0.19, z + 0.12), (x - 0.27, y - 0.23, z + 0.015),
         (x - 0.33, edge - 0.01, z + 0.012), (x - 0.36, edge - 0.03, z - 0.12), (x - 0.38, edge - 0.03, z - 0.32), (x - 0.35, edge - 0.02, z - 0.48)],
        [(x + 0.07, y - 0.05, z + 0.27), (x + 0.16, y - 0.09, z + 0.29), (x + 0.22, y - 0.12, z + 0.12), (x + 0.3, y - 0.16, z + 0.015),
         (x + 0.45, y - 0.2, z + 0.012), (x + 0.555, y - 0.2, z + 0.005), (x + 0.575, y - 0.21, z - 0.14), (x + 0.565, y - 0.22, z - 0.3)],
    ]
    # (share of the vine, side): leaves start where the vine leaves the pot.
    sprouts = [((0.42, 1), (0.6, -1), (0.78, 1), (0.95, -1)), ((0.42, -1), (0.62, 1), (0.8, -1), (0.96, 1))]
    for vine_index, (points, along) in enumerate(zip(vines, sprouts)):
        path = smooth_path(points)
        sweep(f"shelf_vine_{vine_index}", path, 0.016, "green", sides=5, parent=root)
        for leaf_index, (t, side) in enumerate(along):
            point = along_path(path, t)
            ahead = along_path(path, min(1.0, t + 0.04)) - along_path(path, max(0.0, t - 0.04))
            lying = point.z > shelf_top - 0.02
            up = Vector((0, 0, 1)) if lying else Vector((0, -1, 0.35))
            sideways = ahead.normalized().cross(up).normalized() * side
            direction = sideways + ahead.normalized() * 0.6 + (Vector((0, 0, 0.15)) if lying else Vector((0, 0, -0.2)))
            size = 0.19 - 0.02 * leaf_index
            leaf(f"shelf_leaf_vine_{vine_index}_{leaf_index}", point + up.normalized() * 0.015, direction, up, size, size * 0.85, "leaf", droop=0.12, parent=root)


def along_path(points, t):
    """The point at share `t` of the length of a polyline."""
    points = [Vector(p) for p in points]
    lengths = [(b - a).length for a, b in zip(points, points[1:])]
    left = t * sum(lengths)
    for a, b, length in zip(points, points[1:], lengths):
        if left <= length:
            return a.lerp(b, left / length)
        left -= length
    return points[-1]


def build_lamp():
    """A floor lamp in the corner with a glowing drum shade."""
    left, back = -ROOM["width"] / 2, ROOM["depth"] / 2
    root = group("lamp", (left + 0.55, back - 0.55, 0))
    lathe("lamp_foot", [(0, 0), (0.36, 0), (0.36, 0.04), (0.3, 0.09), (0.06, 0.12), (0, 0.12)], (0, 0, 0), "ink", segments=20, parent=root)
    sweep("lamp_pole", [(0, 0, 0.1), (0, 0, 3.4)], 0.035, "chrome", parent=root)
    shade = [(0, 0), (0.48, 0), (0.5, 0.03), (0.36, 0.66), (0.33, 0.7), (0, 0.7)]
    lathe("lamp_shade", shade, (0, 0, 3.25), "neon_peach", segments=24, parent=root)


# The side outline (y, z) of the cabinet, front at -y: marquee, screen leaning back, control deck,
# coin door. Its box is 1.45 deep and 2.9 high, the 1:2 of the side picture.
ARCADE_SIDE = [
    (0.6, 0.0), (0.6, 2.78), (0.48, 2.9), (-0.48, 2.9), (-0.55, 2.42), (-0.28, 2.32), (-0.44, 1.3),
    (-0.85, 1.12), (-0.85, 0.96), (-0.48, 0.84), (-0.48, 0.0),
]


ARCADE = {"at": (6.55, 4.75), "turn": -0.55, "width": 1.4, "panel": 0.1}


def build_arcade():
    """The arcade cabinet in the corner, turned to the room: painted sides, glowing marquee and edge."""
    width, side = ARCADE["width"], ARCADE["panel"]
    root = group("arcade", (*ARCADE["at"], 0), ARCADE["turn"])
    # Its sides hide under the picture panels, its back and bottom against wall and floor.
    open_prism("arcade_body", ARCADE_SIDE, width - 2 * side, (0, 0, 0), "lilac", skip=(0, len(ARCADE_SIDE) - 1), bevel=0.05, parent=root)
    ys = [y for y, _ in ARCADE_SIDE]
    low, deep, high = min(ys), max(ys) - min(ys), max(z for _, z in ARCADE_SIDE)
    for sign in (-1, 1):
        # Seen from outside, u runs to the viewer's right: toward the front on the left side.
        place = (lambda co, s=sign: ((co.y - low) / deep if s > 0 else 1 - (co.y - low) / deep, co.z / high))
        prism("arcade_side", ARCADE_SIDE, side, (sign * (width - side) / 2, 0, 0), "arcade_side", bevel=0.03, uv=place, parent=root)
        outline = [(sign * (width / 2 + 0.005), y, z) for y, z in ARCADE_SIDE]
        sweep("arcade_edge", outline, 0.03, "neon_mint", closed=True, parent=root)
    tilt = math.atan2(-0.28 + 0.44, 2.32 - 1.3)
    middle = Vector((0, (-0.28 - 0.44) / 2, (2.32 + 1.3) / 2))
    out = Vector((0, -math.cos(tilt), math.sin(tilt)))
    box("arcade_bezel", (width - 2 * side - 0.04, 0.05, 0.98), middle + out * 0.02, "ink", bevel=0.02, rot=(-tilt, 0, 0), parent=root)
    panel("arcade_screen", 0.98, 0.76, middle + out * 0.05, "screen_arcade", rot=(-tilt, 0, 0), parent=root)
    box("arcade_marquee", (width - 2 * side, 0.1, 0.42), (0, -0.53, 2.64), "neon_peach", bevel=0.04, rot=(0.14, 0, 0), parent=root)
    deck = math.atan2(1.3 - 1.12, -0.44 + 0.85)
    box("arcade_panel", (width - 2 * side, 0.4, 0.06), (0, -0.66, 1.235), "ink", bevel=0.02, rot=(deck, 0, 0), parent=root)
    sweep("arcade_stick", [(-0.3, -0.7, 1.24), (-0.3, -0.7, 1.42)], 0.025, "chrome", parent=root)
    ball("arcade_knob", (0.15, 0.15, 0.15), (-0.3, -0.7, 1.44), "neon_rose", segments=12, parent=root)
    for index, mat in enumerate(("neon_mint", "neon_peach", "neon_lilac")):
        lathe("arcade_button", [(0, 0), (0.07, 0), (0.07, 0.03), (0.05, 0.05), (0, 0.05)], (0.0 + index * 0.18, -0.66 - 0.02 * index, 1.255 + 0.01 * index), mat, segments=12, rot=(deck, 0, 0), parent=root)
    soft("arcade_door", (0.6, 0.05, 0.55), (0, -0.5, 0.48), "ink", shape=(0.2, 0.2), cuts=4, parent=root)
    for x in (-0.12, 0.12):
        box("arcade_slot", (0.06, 0.03, 0.18), (x, -0.53, 0.52), "neon_peach", bevel=0.01, parent=root)
