"""The gaming nook: desk, monitors, tower, posters and the chair."""
import math

import bmesh
from mathutils import Vector

from .kit import *  # noqa: F403


DESK = {"length": 4.4, "depth": 1.7, "top": 1.3, "at": (-7.1, 1.2)}


def build_desk():
    """The desk along the left wall, in its own frame: length along x, the room at -y."""
    length, depth, top = DESK["length"], DESK["depth"], DESK["top"]
    root = group("desk", (*DESK["at"], 0), math.pi / 2)
    box("desk_top", (length, depth, 0.14), (0, 0, top), "wood", bevel=0.06, parent=root)
    for x in (-length / 2 + 0.35, length / 2 - 0.35):
        soft("desk_leg", (0.2, 0.2, top - 0.1), (x, 0.25, (top - 0.1) / 2 + 0.05), "ink", shape=(0.3, 0.4), cuts=4, parent=root)
        soft("desk_foot", (0.24, depth - 0.2, 0.12), (x, 0, 0.06), "ink", shape=(0.4, 0.4), cuts=4, parent=root)
    soft("desk_beam", (length - 0.7, 0.14, 0.18), (0, 0.6, top - 0.17), "ink", shape=(0.4, 0.4), cuts=4, parent=root)
    sweep("desk_led", [(-length / 2 + 0.1, -depth / 2 - 0.01, top - 0.09), (length / 2 - 0.1, -depth / 2 - 0.01, top - 0.09)], 0.035, "led", parent=root)
    # A desk mat with round corners: its stitched rim and logo are painted.
    outline = [(x, z) for x, _, z in rounded_rect(3.0, 1.0, 0.14, steps=4)]
    slab("mousepad", outline, 0.022, (0.0, -0.3, top + 0.07), "ink", bevel=0.008, parent=root)
    for x, turn in ((-0.95, -0.22), (0.95, 0.22)):
        monitor((x, 0.38, top + 0.07), turn, root)
    keyboard = group("keyboard", (-0.25, -0.4, top + 0.1), -0.06, root)
    box("keyboard_light", (1.36, 0.5, 0.03), (0, 0, 0.0), "neon_mint", bevel=0.012, parent=keyboard)
    soft("keyboard", (1.3, 0.45, 0.08), (0, 0, 0.045), "white", shape=(0.2, 0.15), cuts=5, parent=keyboard)
    # One flat deck for the keys: the keycaps are painted on it in rows.
    box("keyboard_keys", (1.18, 0.36, 0.03), (0, 0.0, 0.085), "chrome", bevel=0.012, parent=keyboard)
    soft("mouse", (0.2, 0.3, 0.12), (0.85, -0.42, top + 0.122), "white", shape=(0.7, 0.85), cuts=5, warp=mouse_shape, parent=root)
    headset((1.9, 0.2, top + 0.07), root)
    desk_can((-1.95, -0.35, top + 0.07), "white", root)
    desk_can((-1.75, -0.05, top + 0.07), "white", root)
    pc_tower(root)
    build_posters()


def mouse_shape(p, half):
    """A mouse rather than an egg: flat underneath, its back toward the hand higher, the nose narrower."""
    if p.z < 0:
        p.z *= 0.5
    else:
        p.z *= 1 - 0.3 * p.y
    p.x *= 1 - 0.18 * max(0.0, p.y)
    return p


def desk_can(at, mat, parent):
    """An energy drink in plain colours, so its label can be painted: body, label band and metal lid."""
    root = group("desk_can", at, parent=parent)
    lathe("desk_can", [(0, 0), (0.07, 0), (0.095, 0.03), (0.095, 0.26), (0.075, 0.3), (0, 0.3)], (0, 0, 0), mat, segments=14, parent=root)
    lathe("desk_can_label", [(0.098, 0.075), (0.098, 0.215)], (0, 0, 0), "white", segments=14, parent=root)
    lathe("desk_can_lid", [(0.074, 0.295), (0.074, 0.31), (0, 0.31)], (0, 0, 0), "chrome", segments=14, parent=root)
    return root


def monitor(at, turn, parent):
    root = group("monitor", at, turn, parent)
    lathe("monitor_foot", [(0, 0), (0.32, 0), (0.32, 0.03), (0.26, 0.06), (0, 0.06)], (0, 0, 0), "ink", segments=20, parent=root)
    soft("monitor_neck", (0.12, 0.1, 0.6), (0, 0.06, 0.34), "ink", shape=(0.4, 0.5), cuts=4, parent=root)
    soft("monitor_back", (1.0, 0.22, 0.6), (0, 0.1, 0.95), "ink", shape=(0.5, 0.5), cuts=4, parent=root)
    soft("monitor_case", (1.78, 0.12, 1.05), (0, 0.0, 0.95), "ink", shape=(0.15, 0.15), parent=root)
    panel("monitor_screen", 1.62, 0.91, (0, -0.065, 0.97), "screen_monitor", parent=root)


def headset(at, parent):
    root = group("headset", at, 0.0, parent)
    lathe("headset_foot", [(0, 0), (0.2, 0), (0.18, 0.05), (0, 0.06)], (0, 0, 0), "chrome", segments=16, parent=root)
    sweep("headset_stand", [(0, 0, 0.05), (0, 0, 0.62)], 0.035, "chrome", parent=root)
    band = [(0, 0.24 * math.cos(a), 0.52 + 0.26 * math.sin(a)) for a in (math.pi * i / 10 for i in range(11))]
    sweep("headset_band", band, 0.045, "ink", parent=root)
    for sign in (-1, 1):
        soft("headset_cup", (0.2, 0.15, 0.28), (0, sign * 0.27, 0.5), "lilac", shape=(0.6, 0.7), cuts=5, parent=root)
        # The ear cushion on the inside of each cup.
        soft("headset_cushion", (0.17, 0.07, 0.24), (0, sign * 0.18, 0.5), "ink", shape=(0.6, 0.7), cuts=4, parent=root)


def fan_blades(name, radius, loc, mat, parent, count=5, thick=0.018):
    """The blades of a case fan, flat toward -y and swept like a pinwheel."""
    bm = bmesh.new()
    hub = radius * 0.32
    for k in range(count):
        a = math.tau * k / count
        outline = [(hub, a), (radius, a + 0.3), (radius, a + 0.62), (radius, a + 0.94), (hub, a + 0.55)]
        face = bm.faces.new([bm.verts.new((r * math.cos(t), 0, r * math.sin(t))) for r, t in outline])
        moved = bmesh.ops.extrude_face_region(bm, geom=[face])["geom"]
        bmesh.ops.translate(bm, verts=[v for v in moved if isinstance(v, bmesh.types.BMVert)], vec=(0, thick, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(name, bm, mat, loc, parent=parent)


def pc_tower(parent):
    """The tower beside the desk, its glass side with the fans toward the room, its front toward -x."""
    root = group("pc", (DESK["length"] / 2 + 0.75, 0.0, 0), 0.0, parent)
    soft("pc", (1.3, 0.75, 1.55), (0, 0, 0.8), "ink", shape=(0.2, 0.2), parent=root)
    panel("pc_window", 1.06, 1.3, (0, -0.385, 0.82), "screen", parent=root)
    # Behind the glass: three intake fans along the front, the graphics card and the CPU cooler.
    for z, mat in ((1.22, "neon_mint"), (0.82, "neon_lilac"), (0.42, "neon_rose")):
        torus("pc_fan", 0.155, 0.03, (-0.28, -0.395, z), mat, rot=(math.pi / 2, 0, 0), major=16, minor=6, parent=root)
        fan_blades("pc_fan_blades", 0.13, (-0.28, -0.398, z), mat, root)
        ball("pc_fan_hub", (0.07, 0.03, 0.07), (-0.28, -0.405, z), mat, segments=8, parent=root)
    box("pc_gpu", (0.56, 0.05, 0.17), (0.21, -0.405, 0.62), "ink", bevel=0.02, parent=root)
    box("pc_gpu_light", (0.44, 0.015, 0.025), (0.24, -0.433, 0.675), "neon_peach", bevel=0.007, parent=root)
    box("pc_cooler", (0.3, 0.06, 0.3), (0.26, -0.41, 1.12), "chrome", bevel=0.03, parent=root)
    lathe("pc_button", [(0, 0), (0.06, 0), (0.06, 0.018), (0, 0.024)], (-0.47, -0.12, 1.566), "neon_mint", segments=12, parent=root)
    for x in (-0.5, 0.5):
        soft("pc_foot", (0.18, 0.6, 0.05), (x, 0, 0.025), "chrome", shape=(0.4, 0.4), cuts=3, parent=root)


POSTER = {"art": (1.2, 1.6), "frame": 0.13, "z": 3.3, "ys": (0.45, 2.15)}


def build_posters():
    """Two framed posters (3:4) on the left wall above the desk."""
    width, height = POSTER["art"]
    frame = POSTER["frame"]
    for y, mat in zip(POSTER["ys"], ("poster_a", "poster_b")):
        root = group("poster", (-ROOM["width"] / 2, y, POSTER["z"]), math.pi / 2)
        box("poster_frame", (width + 2 * frame, 0.08, height + 2 * frame), (0, -0.04, 0), "trim", bevel=0.035, parent=root)
        panel(mat, width, height, (0, -0.085, 0), mat, parent=root)


CHAIR = {"at": (-5.05, 1.15), "turn": -math.pi / 2 + 0.35}


def back_shape(p, half):
    """The back of a racing seat: broad at the shoulders, drawn in toward the seat."""
    rise = (p.z + 1) / 2
    p.x *= 0.86 + 0.14 * rise * rise * (3 - 2 * rise)
    return p


def build_chair():
    """The gaming chair, facing the desk: bucket seat, winged back, a pillow for the head."""
    root = group("chair", (*CHAIR["at"], 0), CHAIR["turn"])
    for index in range(5):
        angle = index * math.tau / 5 + math.pi / 2
        out = Vector((math.cos(angle), math.sin(angle), 0))
        sweep("chair_leg", [out * 0.05 + Vector((0, 0, 0.32)), out * 0.4 + Vector((0, 0, 0.25)), out * 0.66 + Vector((0, 0, 0.2))], 0.055, "ink", sides=8, parent=root)
        ball("chair_wheel", (0.18, 0.18, 0.18), out * 0.68 + Vector((0, 0, 0.09)), "chrome", segments=10, parent=root)
    lathe("chair_post", [(0, 0.25), (0.1, 0.25), (0.08, 0.4), (0.06, 0.42), (0.06, 0.85), (0, 0.85)], (0, 0, 0), "chrome", segments=14, parent=root)
    soft("chair_seat", (1.3, 1.25, 0.28), (0, 0, 0.98), "blue", shape=(0.35, 0.35), puff=(0, 0, 0.3), parent=root)
    for sign in (-1, 1):
        soft("chair_bolster", (0.26, 1.1, 0.26), (sign * 0.56, -0.02, 1.14), "blue", shape=(0.7, 0.4), parent=root)
        soft("chair_wing", (0.26, 0.34, 1.25), (sign * 0.55, 0.6, 1.95), "blue", shape=(0.6, 0.5), rot=(-0.14, 0, -sign * 0.12), parent=root)
        sweep("chair_arm_post", [(sign * 0.72, 0.05, 0.9), (sign * 0.74, 0.05, 1.38)], 0.045, "chrome", parent=root)
        soft("chair_arm", (0.22, 0.72, 0.1), (sign * 0.74, -0.02, 1.42), "ink", shape=(0.5, 0.5), cuts=4, parent=root)
    soft("chair_back", (1.18, 0.32, 2.0), (0, 0.66, 2.0), "blue", shape=(0.4, 0.35), puff=(0, 0.25, 0), warp=back_shape, rot=(-0.14, 0, 0), parent=root)
    soft("chair_stripe", (0.32, 0.1, 1.55), (0, 0.5, 1.92), "neon_mint", shape=(0.4, 0.4), cuts=5, rot=(-0.14, 0, 0), parent=root)
    soft("chair_pillow", (0.72, 0.24, 0.36), (0, 0.44, 2.66), "fabric", shape=(0.6, 0.6), warp=pinch(1, 0.5), rot=(-0.14, 0, 0), parent=root)
